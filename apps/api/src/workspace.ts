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
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  blankStory,
  draftInput,
  newDraftInput,
  profileInput,
  readStory,
  retitleStory,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";

@Injectable()
export class Database extends PrismaClient {
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
const fields = { displayName: true, username: true, aesthetic: true };
const draftFields = {
  id: true,
  title: true,
  slideCount: true,
  updatedAt: true,
  publishedId: true,
};
type DraftRow = Prisma.GistGetPayload<{ select: typeof draftFields }>;
const listed = ({ publishedId, ...draft }: DraftRow) => ({
  ...draft,
  published: publishedId !== null,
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

@Injectable()
export class WorkspaceService {
  constructor(private readonly db: Database) {}
  user(subject: string) {
    return this.db.user.upsert({
      where: { subject },
      create: { subject },
      update: {},
      select: { id: true, ...fields },
    });
  }
  async profile(subject: string, body: unknown) {
    const parsed = profileInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Check the profile fields.");
    try {
      return await this.db.user.upsert({
        where: { subject },
        create: { subject, ...parsed.data },
        update: parsed.data,
        select: fields,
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
    const { title, template } = parsed.data;
    const owner = await this.user(subject);
    const id = randomUUID();
    const document = template && blankStory({ id, title, template });
    return listed(
      await this.db.gist.create({
        data: {
          id,
          ownerId: owner.id,
          title,
          // Counts as edited, so the gistboard asks before replacing it.
          ...(document && {
            document,
            edited: true,
            slideCount: document.slides.length,
          }),
        },
        select: draftFields,
      }),
    );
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
    return this.workspace.user(subject);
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
