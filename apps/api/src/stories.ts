import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import {
  boardAssets,
  boardSlides,
  briefInput,
  documentInput,
  generateInput,
  generateStory,
  maxSlides,
  readBoard,
  readStory,
  storyAssets,
  type StoryDocument,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { Database, lockGist } from "./workspace.js";

/**
 * Record every receipt a gist needs: its board, its draft slides and the
 * published slides. A recorded receipt cannot be deleted from the vault.
 */
export async function keepReceipts(
  tx: Prisma.TransactionClient,
  gist: {
    id: string;
    ownerId: string;
    brief: unknown;
    document: unknown;
    publishedId: string | null;
  },
) {
  const published =
    gist.publishedId &&
    (await tx.storyVersion.findUnique({ where: { id: gist.publishedId } }));
  const ids = [
    ...new Set([
      ...(gist.brief === null ? [] : boardAssets(readBoard(gist.brief))),
      ...[gist.document, published ? published.document : null].flatMap(
        (story) => (story === null ? [] : storyAssets(readStory(story))),
      ),
    ]),
  ];
  const available = await tx.asset.count({
    where: { id: { in: ids }, ownerId: gist.ownerId, readyKey: { not: null } },
  });
  if (available !== ids.length)
    throw new BadRequestException("A selected receipt is unavailable.");
  await tx.assetReference.deleteMany({
    where: { gistId: gist.id, assetId: { notIn: ids } },
  });
  await tx.assetReference.createMany({
    data: ids.map((assetId) => ({ gistId: gist.id, assetId })),
    skipDuplicates: true,
  });
}

@Injectable()
export class StoryService {
  constructor(private readonly db: Database) {}

  async detail(subject: string, id: string) {
    const gist = await this.db.gist.findFirst({
      where: { id, owner: { subject } },
      select: {
        id: true,
        title: true,
        revision: true,
        brief: true,
        edited: true,
        document: true,
      },
    });
    if (!gist) throw new NotFoundException();
    return {
      ...gist,
      brief: gist.brief === null ? null : readBoard(gist.brief),
      document: gist.document === null ? null : readStory(gist.document),
    };
  }

  async saveBrief(subject: string, id: string, body: unknown) {
    const parsed = briefInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Check the gistboard.");
    const { brief, revision } = parsed.data;
    return this.write(subject, id, revision, async (tx, gist) => {
      await keepReceipts(tx, { ...gist, brief });
      return { brief };
    });
  }

  async generate(subject: string, id: string, body: unknown) {
    const parsed = generateInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("A draft revision is required.");
    return this.write(subject, id, parsed.data.revision, async (tx, gist) => {
      const brief = gist.brief === null ? null : readBoard(gist.brief);
      const count = brief ? boardSlides(gist.title, brief).length : 0;
      // A cover and a closing slide are not a gist on their own.
      if (!brief || count < 3)
        throw new BadRequestException("Add something to the gistboard first.");
      if (count > maxSlides)
        throw new BadRequestException("That is too long for one gist.");
      const document = generateStory({ id, title: gist.title, brief });
      await keepReceipts(tx, { ...gist, document });
      return { document, edited: false, slideCount: document.slides.length };
    });
  }

  /** Save slides from the editor. */
  async saveDocument(subject: string, id: string, body: unknown) {
    const parsed = documentInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("A draft revision is required.");
    let document: StoryDocument;
    try {
      document = readStory(parsed.data.document);
    } catch {
      throw new BadRequestException("Check the slides.");
    }
    if (document.id !== id) throw new BadRequestException("Check the slides.");
    return this.write(subject, id, parsed.data.revision, async (tx, gist) => {
      if (gist.document === null)
        throw new BadRequestException("Build the slides first.");
      // The gist's own title wins. Slides can say something else.
      const saved = { ...document, title: gist.title };
      await keepReceipts(tx, { ...gist, document: saved });
      return {
        document: saved,
        edited: true,
        slideCount: saved.slides.length,
      };
    });
  }

  /** Lock an owned draft, check the caller's revision, then save a new one. */
  private async write(
    subject: string,
    id: string,
    revision: number,
    change: (
      tx: Prisma.TransactionClient,
      gist: Prisma.GistGetPayload<object>,
    ) => Promise<Prisma.GistUpdateInput>,
  ) {
    try {
      return await this.db.$transaction(async (tx) => {
        const gist = await lockGist(tx, subject, id);
        if (gist.revision !== revision)
          throw new ConflictException("This draft changed somewhere else.");
        const data = await change(tx, gist);
        return tx.gist.update({
          where: { id },
          data: { ...data, revision: { increment: 1 } },
          select: { revision: true },
        });
      });
    } catch (error) {
      // The receipt was deleted between the ownership check and the reference.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      )
        throw new BadRequestException("A selected receipt is unavailable.");
      throw error;
    }
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("drafts/:id")
export class StoryController {
  constructor(private readonly stories: StoryService) {}
  @Get() detail(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.stories.detail(subject, id);
  }
  @Put("brief") saveBrief(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.stories.saveBrief(subject, id, body);
  }
  @Put("document") saveDocument(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.stories.saveDocument(subject, id, body);
  }
  @Post("generate") generate(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.stories.generate(subject, id, body);
  }
}
