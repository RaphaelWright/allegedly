import { isDeepStrictEqual } from "node:util";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  guestInput,
  leakInput,
  leakReason,
  linkInput,
  linkSettings,
  publishInput,
  readStory,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { tooFast } from "./limits.js";
import { LiveHub, room } from "./live.js";
import { hashPin, hashToken, newToken } from "./secrets.js";
import { keepReceipts } from "./stories.js";
import { Database, lockGist } from "./workspace.js";

const day = 24 * 60 * 60 * 1000;
const maxLinks = 20;
const shownGuests = 100;
/** Per story. */
const leaksPerDay = 5;
const takenDown = () => new ForbiddenException("This story was taken down.");

/** What a creator does to publish a gist and hand out links to it. */
@Injectable()
export class SharingService {
  constructor(
    private readonly db: Database,
    private readonly live: LiveHub = new LiveHub(),
  ) {}

  async detail(subject: string, id: string) {
    const gist = await this.db.gist.findFirst({
      where: { id, owner: { subject } },
      include: {
        published: true,
        invitations: {
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            _count: { select: { sessions: true } },
            sessions: {
              // Whoever is waiting comes first.
              orderBy: [{ waiting: "desc" }, { createdAt: "desc" }],
              take: shownGuests,
              include: { _count: { select: { comments: true } } },
            },
          },
        },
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
      takenDown: gist.removedAt && { message: gist.removedReason ?? "" },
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
        approval: link.approval,
        reactions: link.reactions,
        comments: link.comments,
        watermark: link.watermark,
        guestCount: link._count.sessions,
        guests: link.sessions.map((guest) => ({
          id: guest.id,
          name: guest.name,
          status: guest.removedAt
            ? "removed"
            : guest.waiting
              ? "waiting"
              : "in",
          comments: guest._count.comments,
          joinedAt: guest.createdAt,
        })),
      })),
    };
  }

  async publish(subject: string, id: string, body: unknown) {
    const parsed = publishInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("A draft revision is required.");
    await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      if (gist.removedAt) throw takenDown();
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
    this.live.ping(room.gist(id));
  }

  async unpublish(subject: string, id: string) {
    await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      await tx.gist.update({ where: { id }, data: { publishedId: null } });
      await keepReceipts(tx, { ...gist, publishedId: null });
    });
    this.live.end(room.gist(id));
  }

  async createLink(subject: string, id: string, body: unknown) {
    const parsed = linkInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        "Name the link and use a PIN of 4 to 8 digits.",
      );
    const { label, pin, days, ...settings } = parsed.data;
    const pinHash = pin === null ? null : await hashPin(pin);
    const token = newToken();
    const link = await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      if (gist.removedAt) throw takenDown();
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
          ...settings,
          pinHash,
          tokenHash: hashToken(token),
          expiresAt: days && new Date(now.getTime() + days * day),
        },
      });
    });
    // The only time the token leaves the server.
    return { id: link.id, token };
  }

  async changeLink(subject: string, id: string, linkId: string, body: unknown) {
    const parsed = linkSettings.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Check the link settings.");
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.invitation.updateMany({
        where: { id: linkId, gist: { id, owner: { subject } } },
        data: parsed.data,
      });
      if (!count) throw new NotFoundException();
      // Nobody is left waiting for an approval that no longer exists.
      if (parsed.data.approval === false)
        await tx.guestSession.updateMany({
          where: { invitationId: linkId },
          data: { waiting: false },
        });
    });
    this.live.ping(room.door(linkId));
  }

  /**
   * Let a guest in, or remove them with everything they left. Their session
   * stays, so the same browser is refused if it opens the link again.
   */
  async changeGuest(
    subject: string,
    id: string,
    guestId: string,
    body: unknown,
  ) {
    const parsed = guestInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Pick what to do.");
    const removing = parsed.data.status === "removed";
    await this.db.$transaction(async (tx) => {
      // This update holds the row, so answers in flight finish or fail first.
      const { count } = await tx.guestSession.updateMany({
        where: {
          id: guestId,
          invitation: { gist: { id, owner: { subject } } },
        },
        data: { removedAt: removing ? new Date() : null, waiting: false },
      });
      if (!count) throw new NotFoundException();
      if (!removing) return;
      const theirs = { where: { sessionId: guestId } };
      await tx.pollVote.deleteMany(theirs);
      await tx.reaction.deleteMany(theirs);
      await tx.comment.deleteMany(theirs);
    });
    // Hanging up makes them ask again, now with the right rooms.
    this.live.end(room.guest(guestId));
    this.live.ping(room.gist(id));
  }

  /**
   * Tell the admins that a copy of this story got out. It also works once the
   * story is unpublished or its links are off, which is what a creator does
   * first. The guest is never told.
   */
  async reportLeak(subject: string, id: string, body: unknown) {
    const parsed = leakInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Check the report.");
    const { code } = parsed.data;
    return this.db.$transaction(async (tx) => {
      // Reports on one story take turns, so the limit cannot be outrun.
      const gist = await lockGist(tx, subject, id);
      const version = await tx.storyVersion.findFirst({
        where: gist.publishedId ? { id: gist.publishedId } : { gistId: id },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      if (!version) throw new ConflictException("It was never published.");
      const recent = await tx.report.count({
        where: {
          gistId: id,
          reason: leakReason,
          createdAt: { gt: new Date(Date.now() - day) },
        },
      });
      if (recent >= leaksPerDay) throw tooFast();
      const start = code?.toLowerCase();
      // Only this story's guests, so a code says nothing about anyone else's.
      const matches = start
        ? await tx.guestSession.findMany({
            where: {
              invitation: { gistId: id },
              id: {
                gte: start + "-0000-0000-0000-000000000000",
                lte: start + "-ffff-ffff-ffff-ffffffffffff",
              },
            },
            take: 2,
            select: { id: true, name: true },
          })
        : [];
      // Two guests sharing a code would mean blaming one of them by chance.
      const guest = matches.length === 1 ? matches[0] : null;
      const { id: filed } = await tx.report.create({
        data: {
          ...parsed.data,
          reason: leakReason,
          aboutMe: false,
          gistId: id,
          guestId: guest?.id ?? null,
          version: version.number,
        },
        select: { id: true },
      });
      return { id: filed, guest: guest && { name: guest.name } };
    });
  }

  /**
   * Turning a link off is permanent. Its guests' sessions stay because votes
   * and comments belong to them, but every guest request checks the link.
   */
  async revokeLink(subject: string, id: string, linkId: string) {
    const { count } = await this.db.invitation.updateMany({
      where: { id: linkId, gist: { id, owner: { subject } } },
      data: { revokedAt: new Date() },
    });
    if (!count) throw new NotFoundException();
    this.live.end(room.door(linkId));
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
  @Patch("links/:linkId") changeLink(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("linkId", ParseUUIDPipe) linkId: string,
    @Body() body: unknown,
  ) {
    return this.sharing.changeLink(subject, id, linkId, body);
  }
  @Put("guests/:guestId") changeGuest(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("guestId", ParseUUIDPipe) guestId: string,
    @Body() body: unknown,
  ) {
    return this.sharing.changeGuest(subject, id, guestId, body);
  }
  @Post("leaks") reportLeak(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.sharing.reportLeak(subject, id, body);
  }
  @Delete("links/:linkId") revokeLink(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("linkId", ParseUUIDPipe) linkId: string,
  ) {
    return this.sharing.revokeLink(subject, id, linkId);
  }
}
