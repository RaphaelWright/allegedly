import { isDeepStrictEqual } from "node:util";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { linkInput, publishInput, readStory } from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { hashPin, hashToken, newToken } from "./secrets.js";
import { keepReceipts } from "./stories.js";
import { Database, lockGist } from "./workspace.js";

const day = 24 * 60 * 60 * 1000;
const maxLinks = 20;

/** What a creator does to publish a gist and hand out links to it. */
@Injectable()
export class SharingService {
  constructor(private readonly db: Database) {}

  async detail(subject: string, id: string) {
    const gist = await this.db.gist.findFirst({
      where: { id, owner: { subject } },
      include: {
        published: true,
        invitations: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });
    if (!gist) throw new NotFoundException();
    const now = new Date();
    return {
      title: gist.title,
      revision: gist.revision,
      built: gist.document !== null,
      publishedAt: gist.published?.createdAt ?? null,
      changed:
        gist.published !== null &&
        !isDeepStrictEqual(
          readStory(gist.document),
          readStory(gist.published.document),
        ),
      links: gist.invitations.map((link) => ({
        id: link.id,
        label: link.label,
        hasPin: link.pinHash !== null,
        status: link.revokedAt
          ? "off"
          : link.expiresAt && link.expiresAt <= now
            ? "expired"
            : "on",
        expiresAt: link.expiresAt,
      })),
    };
  }

  async publish(subject: string, id: string, body: unknown) {
    const parsed = publishInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("A draft revision is required.");
    await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      if (gist.revision !== parsed.data.revision)
        throw new ConflictException("This draft changed somewhere else.");
      if (gist.document === null)
        throw new BadRequestException("Build the slides first.");
      const document = readStory(gist.document);
      const last = await tx.storyVersion.findFirst({
        where: { gistId: id },
        orderBy: { number: "desc" },
      });
      // Pressing publish twice should not file two identical versions.
      if (
        last &&
        last.id === gist.publishedId &&
        isDeepStrictEqual(readStory(last.document), document)
      )
        return;
      const version = await tx.storyVersion.create({
        data: { gistId: id, number: (last?.number ?? 0) + 1, document },
      });
      await tx.gist.update({
        where: { id },
        data: { publishedId: version.id },
      });
      await keepReceipts(tx, { ...gist, publishedId: version.id });
    });
  }

  async unpublish(subject: string, id: string) {
    await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      await tx.gist.update({ where: { id }, data: { publishedId: null } });
      await tx.guestSession.deleteMany({
        where: { invitation: { gistId: id } },
      });
      await keepReceipts(tx, { ...gist, publishedId: null });
    });
  }

  async createLink(subject: string, id: string, body: unknown) {
    const parsed = linkInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        "Name the link and use a PIN of 4 to 8 digits.",
      );
    const { label, pin, days } = parsed.data;
    const pinHash = pin === null ? null : await hashPin(pin);
    const token = newToken();
    const link = await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      if (!gist.publishedId)
        throw new BadRequestException("Publish this gist first.");
      const now = new Date();
      const live = await tx.invitation.count({
        where: {
          gistId: id,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });
      if (live >= maxLinks)
        throw new ConflictException("Turn off a link before adding another.");
      return tx.invitation.create({
        data: {
          gistId: id,
          label,
          pinHash,
          tokenHash: hashToken(token),
          expiresAt: days && new Date(now.getTime() + days * day),
        },
      });
    });
    // The only time the token leaves the server.
    return { id: link.id, token };
  }

  /** Turning a link off is permanent and ends its guests' sessions. */
  async revokeLink(subject: string, id: string, linkId: string) {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.invitation.updateMany({
        where: { id: linkId, gist: { id, owner: { subject } } },
        data: { revokedAt: new Date() },
      });
      if (!count) throw new NotFoundException();
      await tx.guestSession.deleteMany({ where: { invitationId: linkId } });
    });
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("drafts/:id")
export class SharingController {
  constructor(private readonly sharing: SharingService) {}
  @Get("sharing") detail(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.sharing.detail(subject, id);
  }
  @Post("publish") publish(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.sharing.publish(subject, id, body);
  }
  @Delete("publish") unpublish(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.sharing.unpublish(subject, id);
  }
  @Post("links") createLink(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.sharing.createLink(subject, id, body);
  }
  @Delete("links/:linkId") revokeLink(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("linkId", ParseUUIDPipe) linkId: string,
  ) {
    return this.sharing.revokeLink(subject, id, linkId);
  }
}
