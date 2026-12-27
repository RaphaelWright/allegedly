import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import type { GuestSession } from "@prisma/client";
import {
  commentInput,
  reactionInput,
  readStory,
  stickers,
  voteInput,
  type Social,
  type StoryDocument,
  type StorySlide,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { Database } from "./workspace.js";

/** A guest who has been let in, and the published story they may see. */
export type Visit = {
  guest: GuestSession;
  gistId: string;
  version: number;
  story: StoryDocument;
};

const commentsPerGuest = 50;
const commentsPerMinute = 5;
const shownComments = 200;

const heading = (slide: StorySlide) =>
  slide.elements.flatMap((e) => (e.type === "text" ? [e.text] : []));
/** What a slide says, ignoring how it looks. */
const content = (slide: StorySlide) => [
  slide.type,
  ...slide.elements.flatMap((e) => {
    switch (e.type) {
      case "text":
      case "reveal":
        return [e.text];
      case "image":
        return [e.assetId];
      case "character":
        return [e.name, e.role];
      case "poll":
        return e.options.map((option) => option.id + option.label);
      default:
        return [];
    }
  }),
];

/** Stable keys for a story's slides and polls. Repeats are numbered. */
function keys(story: StoryDocument) {
  const seen = new Map<string, number>();
  const key = (value: unknown) => {
    const hash = createHash("sha256")
      .update(JSON.stringify(value))
      .digest("hex")
      .slice(0, 32);
    const count = seen.get(hash) ?? 0;
    seen.set(hash, count + 1);
    return hash + "-" + count;
  };
  return {
    slides: story.slides.map((slide) => ({ slide, key: key(content(slide)) })),
    polls: story.slides.flatMap((slide) =>
      slide.elements.flatMap((e) =>
        e.type === "poll"
          ? [{ poll: e, slide, key: key(["poll", heading(slide), e.options]) }]
          : [],
      ),
    ),
  };
}

@Injectable()
export class SocialService {
  constructor(private readonly db: Database) {}

  private async tallies(gistId: string) {
    const [votes, reactions] = await Promise.all([
      this.db.pollVote.groupBy({
        by: ["pollKey", "optionId"],
        where: { gistId },
        _count: true,
      }),
      this.db.reaction.groupBy({
        by: ["slideKey", "sticker"],
        where: { gistId },
        _count: true,
      }),
    ]);
    return {
      votes: (key: string) =>
        Object.fromEntries(
          votes
            .filter((row) => row.pollKey === key)
            .map((row) => [row.optionId, row._count]),
        ),
      reactions: (key: string) =>
        Object.fromEntries(
          reactions
            .filter((row) => row.slideKey === key)
            .map((row) => [row.sticker, row._count]),
        ),
    };
  }

  /** Everything one guest may see: totals, their own answers, their link's chat. */
  async view({ guest, gistId, story }: Visit): Promise<Social> {
    const [counts, mine, comments] = await Promise.all([
      this.tallies(gistId),
      this.db.guestSession.findUniqueOrThrow({
        where: { id: guest.id },
        select: { name: true, votes: true, reactions: true },
      }),
      this.db.comment.findMany({
        where: { session: { invitationId: guest.invitationId } },
        orderBy: { createdAt: "desc" },
        take: shownComments,
      }),
    ]);
    const { slides, polls } = keys(story);
    return {
      name: mine.name,
      polls: Object.fromEntries(
        polls.flatMap(({ poll, key }) => {
          const vote = mine.votes.find((row) => row.pollKey === key);
          return vote
            ? [[poll.id, { choice: vote.optionId, counts: counts.votes(key) }]]
            : [];
        }),
      ),
      reactions: Object.fromEntries(
        slides.map(({ slide, key }) => [
          slide.id,
          {
            mine: stickers.filter((name) =>
              mine.reactions.some(
                (row) => row.slideKey === key && row.sticker === name,
              ),
            ),
            counts: counts.reactions(key),
          },
        ]),
      ),
      comments: comments.reverse().map(({ id, name, text, sessionId }) => ({
        id,
        name,
        text,
        mine: sessionId === guest.id,
      })),
    };
  }

  private current(visit: Visit, version: number) {
    if (visit.version !== version)
      throw new ConflictException("This story was updated.");
  }

  async vote(visit: Visit, body: unknown) {
    const parsed = voteInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Pick an option.");
    this.current(visit, parsed.data.version);
    const found = keys(visit.story).polls.find(
      ({ poll }) => poll.id === parsed.data.poll,
    );
    const optionId = parsed.data.option;
    if (!found?.poll.options.some((option) => option.id === optionId))
      throw new BadRequestException("Pick an option.");
    const id = { sessionId: visit.guest.id, pollKey: found.key };
    await this.db.pollVote.upsert({
      where: { sessionId_pollKey: id },
      create: { ...id, gistId: visit.gistId, optionId },
      update: { optionId },
    });
    return this.view(visit);
  }

  async react(visit: Visit, body: unknown) {
    const parsed = reactionInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Pick a sticker.");
    const { version, slide, sticker, on } = parsed.data;
    this.current(visit, version);
    const found = keys(visit.story).slides.find((s) => s.slide.id === slide);
    if (!found) throw new BadRequestException("Pick a slide.");
    const row = { sessionId: visit.guest.id, slideKey: found.key, sticker };
    if (on)
      await this.db.reaction.createMany({
        data: { ...row, gistId: visit.gistId },
        skipDuplicates: true,
      });
    else await this.db.reaction.deleteMany({ where: row });
    return this.view(visit);
  }

  async comment(visit: Visit, body: unknown) {
    const parsed = commentInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Add a name and a comment.");
    const { name, text } = parsed.data;
    const sessionId = visit.guest.id;
    await this.db.$transaction(async (tx) => {
      // The row lock makes simultaneous posts count one another.
      await tx.$queryRaw`SELECT id FROM "allegedly"."GuestSession" WHERE id = ${sessionId}::uuid FOR UPDATE`;
      const total = await tx.comment.count({ where: { sessionId } });
      const recent = await tx.comment.count({
        where: { sessionId, createdAt: { gt: new Date(Date.now() - 60000) } },
      });
      if (total >= commentsPerGuest || recent >= commentsPerMinute)
        throw new HttpException(
          "Too many comments.",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      await tx.guestSession.update({
        where: { id: sessionId },
        data: { name },
      });
      await tx.comment.create({
        data: { sessionId, gistId: visit.gistId, name, text },
      });
    });
    return this.view(visit);
  }

  async removeOwn(visit: Visit, id: string) {
    const { count } = await this.db.comment.deleteMany({
      where: { id, sessionId: visit.guest.id },
    });
    if (!count) throw new NotFoundException();
    return this.view(visit);
  }

  /** What the creator sees. Votes and reactions are totals without names. */
  async responses(subject: string, id: string) {
    const gist = await this.db.gist.findFirst({
      where: { id, owner: { subject } },
      include: {
        published: true,
        versions: { orderBy: { number: "desc" }, take: 1 },
      },
    });
    if (!gist) throw new NotFoundException();
    // After unpublishing, answers to the last version stay readable.
    const version = gist.published ?? gist.versions.at(0);
    const [counts, comments] = await Promise.all([
      this.tallies(id),
      this.db.comment.findMany({
        where: { gistId: id },
        orderBy: { createdAt: "desc" },
        take: shownComments,
        include: {
          session: { select: { invitation: { select: { label: true } } } },
        },
      }),
    ]);
    const { slides, polls } = version
      ? keys(readStory(version.document))
      : { slides: [], polls: [] };
    return {
      title: gist.title,
      published: gist.published !== null,
      polls: polls.map(({ poll, slide, key }) => {
        const votes = counts.votes(key);
        return {
          question: heading(slide).at(-1) ?? "Poll",
          options: poll.options.map((option) => ({
            label: option.label,
            votes: votes[option.id] ?? 0,
          })),
        };
      }),
      reactions: slides
        .map(({ key }, i) => ({ slide: i + 1, counts: counts.reactions(key) }))
        .filter((row) => Object.keys(row.counts).length),
      comments: comments.map(({ id, name, text, createdAt, session }) => ({
        id,
        name,
        text,
        createdAt,
        link: session.invitation.label,
      })),
    };
  }

  async removeAny(subject: string, id: string, commentId: string) {
    const { count } = await this.db.comment.deleteMany({
      where: { id: commentId, gist: { id, owner: { subject } } },
    });
    if (!count) throw new NotFoundException();
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("drafts/:id")
export class ResponseController {
  constructor(private readonly social: SocialService) {}
  @Get("responses") responses(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.social.responses(subject, id);
  }
  @Delete("comments/:commentId") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("commentId", ParseUUIDPipe) commentId: string,
  ) {
    return this.social.removeAny(subject, id, commentId);
  }
}
