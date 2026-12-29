import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  GoneException,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import {
  blankStory,
  templateBoard,
  draftInput,
  newDraftInput,
  profileInput,
  readStory,
  retitleStory,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { Database } from "./database.js";
import { hashToken } from "./secrets.js";

export { Database };

const fields = { displayName: true, username: true, aesthetic: true };
const known = { id: true, ...fields };

/** Names the exact picture without saying where it is stored. */
export const avatarVersion = (key: string) =>
  key.replace(/^avatars\//, "").replace(/\.\w+$/, "");

/**
 * The account behind a sign-in, created on first use. A deleted one stays
 * deleted, even for a device that is still signed in.
 */
export async function enrol(
  tx: Prisma.TransactionClient,
  subject: string,
  data: Partial<Record<keyof typeof fields, string>> = {},
) {
  const user = await tx.user.upsert({
    where: { subject },
    create: { subject, ...data },
    update: data,
    select: known,
  });
  // Checked after the write, which may have waited for the deletion.
  const subjectHash = hashToken(subject);
  if (await tx.closedAccount.findUnique({ where: { subjectHash } }))
    throw new GoneException("This account was deleted.");
  return user;
}
const draftFields = {
  id: true,
  title: true,
  slideCount: true,
  updatedAt: true,
  publishedId: true,
  removedAt: true,
};
type DraftRow = Prisma.GistGetPayload<{ select: typeof draftFields }>;
const listed = ({ publishedId, removedAt, ...draft }: DraftRow) => ({
  ...draft,
  published: publishedId !== null,
  takenDown: removedAt !== null,
});

/** Hold an owned draft for the rest of the transaction. */
export async function lockGist(
  tx: Prisma.TransactionClient,
  subject: string,
  id: string,
) {
  await tx.$queryRaw`SELECT g.id FROM "allegedly"."Gist" g JOIN "allegedly"."User" u ON u.id = g."ownerId" WHERE g.id = ${id}::uuid AND u.subject = ${subject} FOR UPDATE OF g`;
  const gist = await tx.gist.findFirst({ where: { id, owner: { subject } } });
  if (!gist) throw new NotFoundException();
  return gist;
}

const maxDrafts = 500;
/** Hold the account and check it has room, so parallel requests cannot slip by. */
export async function roomForGist(
  tx: Prisma.TransactionClient,
  ownerId: string,
) {
  await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${ownerId}::uuid FOR UPDATE`;
  if ((await tx.gist.count({ where: { ownerId } })) >= maxDrafts)
    throw new ConflictException("Delete an old gist first.");
}

@Injectable()
export class WorkspaceService {
  constructor(private readonly db: Database) {}
  async user(subject: string) {
    return (
      (await this.db.user.findUnique({
        where: { subject },
        select: known,
      })) ?? (await this.db.$transaction((tx) => enrol(tx, subject)))
    );
  }
  async me(subject: string) {
    const user = await this.user(subject);
    const { avatarKey } = await this.db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { avatarKey: true },
    });
    return { ...user, avatar: avatarKey && avatarVersion(avatarKey) };
  }
  async profile(subject: string, body: unknown) {
    const parsed = profileInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Check the profile fields.");
    try {
      const { agreed: _agreed, ...data } = parsed.data;
      return await this.db.$transaction(async (tx) => {
        const { id, ...saved } = await enrol(tx, subject, data);
        // Later edits keep the first date.
        await tx.user.updateMany({
          where: { id, agreedAt: null },
          data: { agreedAt: new Date() },
        });
        return saved;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      )
        throw new ConflictException("Username already taken.");
      throw err;
    }
  }
  async list(subject: string) {
    const gists = await this.db.gist.findMany({
      where: { owner: { subject } },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      select: {
        ...draftFields,
        invitations: {
          where: {
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          select: {
            _count: {
              select: { sessions: { where: { waiting: true } } },
            },
          },
        },
      },
    });
    return gists.map(({ invitations, ...gist }) => ({
      ...listed(gist),
      waiting: invitations.reduce((sum, link) => sum + link._count.sessions, 0),
    }));
  }
  private async create(subject: string, body: unknown) {
    const parsed = newDraftInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Check the title and look.");
    const { title, template, outline } = parsed.data;
    const owner = await this.user(subject);
    const id = randomUUID();
    const document = template && blankStory({ id, title, template });
    const made = await this.db.$transaction(async (tx) => {
      await roomForGist(tx, owner.id);
      return tx.gist.create({
        data: {
          id,
          ownerId: owner.id,
          title,
          ...(outline && { brief: templateBoard(outline) }),
          // Counts as edited, so the gistboard asks before replacing it.
          ...(document && {
            document,
            edited: true,
            slideCount: document.slides.length,
          }),
        },
        select: draftFields,
      });
    });
    return listed(made);
  }
  async save(subject: string, body: unknown, id?: string) {
    if (!id) return this.create(subject, body);
    const parsed = draftInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("A title of 1–120 characters is required.");
    const { title } = parsed.data;
    return this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      return listed(
        await tx.gist.update({
          where: { id },
          data: {
            title,
            revision: { increment: 1 },
            ...(gist.document !== null && {
              document: retitleStory(readStory(gist.document), title),
            }),
          },
          select: draftFields,
        }),
      );
    });
  }
  async remove(subject: string, id: string) {
    const result = await this.db.gist.deleteMany({
      where: { id, owner: { subject } },
    });
    if (!result.count) throw new NotFoundException();
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller()
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}
  @Get("me") me(@Subject() subject: string) {
    return this.workspace.me(subject);
  }
  @Patch("me") profile(@Subject() subject: string, @Body() body: unknown) {
    return this.workspace.profile(subject, body);
  }
  @Get("drafts") list(@Subject() subject: string) {
    return this.workspace.list(subject);
  }
  @Post("drafts") create(@Subject() subject: string, @Body() body: unknown) {
    return this.workspace.save(subject, body);
  }
  @Patch("drafts/:id") rename(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.workspace.save(subject, body, id);
  }
  @Delete("drafts/:id") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.workspace.remove(subject, id);
  }
}
