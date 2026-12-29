import { createHash } from "node:crypto";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import type { GuestSession, Invitation, Prisma } from "@prisma/client";
import {
  commentInput,
  progressInput,
  reactionInput,
  readStory,
  replyInput,
  stickers,
  voteInput,
  type Social,
  type StoryDocument,
  type StorySlide,
  type Watermark,
} from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { LiveHub, room } from "./live.js";
import { notes, PushService } from "./push.js";
import { Database, lockGist } from "./workspace.js";

/** A guest who has been let in, and the published story they may see. */
export type Visit = {
  guest: GuestSession;
  gistId: string;
  ownerId: string;
  can: { react: boolean; comment: boolean };
  watermark: Watermark;
  version: number;
  story: StoryDocument;
};

const refused = (reason: "removed" | "closed") =>
  new ForbiddenException({ statusCode: HttpStatus.FORBIDDEN, reason });

/** What guests see instead of the creator's name. */
const storyteller = "The storyteller";
const commentsPerGuest = 50;
const repliesPerMinute = 20;
const repliesPerGist = 500;
const shownReplies = 50;
const commentsPerMinute = 5;
const shownComments = 200;

const newestReplies = {
  replies: { orderBy: { createdAt: "desc" }, take: shownReplies },
} satisfies Prisma.CommentInclude;
/** Before the replies are put in reading order, the first is the newest. */
const latest = (comment: { createdAt: Date; replies: { createdAt: Date }[] }) =>
  (comment.replies.at(0) ?? comment).createdAt.getTime();
const takesReplies = (link: Invitation, now: Date) =>
  link.comments && !link.revokedAt && (!link.expiresAt || link.expiresAt > now);

/** Keep a comment from being deleted while a reply to it is written. */
async function holdComment(
  tx: Prisma.TransactionClient,
  id: string,
  invitationId: string,
) {
  const [row] = await tx.$queryRaw<unknown[]>`
    SELECT c.id FROM "allegedly"."Comment" c
    JOIN "allegedly"."GuestSession" s ON s.id = c."sessionId"
    WHERE c.id = ${id}::uuid AND c."parentId" IS NULL
      AND s."invitationId" = ${invitationId}::uuid
    FOR KEY SHARE OF c`;
  if (!row) throw new GoneException("That comment was deleted.");
}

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

/** Where a saved place is now, counted from 1. Null if that slide is gone. */
export const stepOf = (story: StoryDocument, slideKey: string | null) =>
  keys(story).slides.findIndex(({ key }) => key === slideKey) + 1 || null;

@Injectable()
export class SocialService {
  constructor(
    private readonly db: Database,
    private readonly live: LiveHub = new LiveHub(),
    private readonly push: PushService = new PushService(db),
  ) {}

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
  async view({ guest, gistId, story, can }: Visit): Promise<Social> {
    const [counts, mine, comments] = await Promise.all([
      this.tallies(gistId),
      this.db.guestSession.findUniqueOrThrow({
        where: { id: guest.id },
        select: { name: true, votes: true, reactions: true },
      }),
      can.comment
        ? this.db.comment.findMany({
            where: {
              parentId: null,
              session: { invitationId: guest.invitationId },
            },
            orderBy: { createdAt: "desc" },
            take: shownComments,
            include: newestReplies,
          })
        : [],
    ]);
    const { slides, polls } = keys(story);
    return {
      can,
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
        (can.react ? slides : []).map(({ slide, key }) => [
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
      comments: comments.reverse().map((comment) => ({
        id: comment.id,
        name: comment.name,
        text: comment.text,
        mine: comment.sessionId === guest.id,
        replies: comment.replies
          .reverse()
          .map(({ id, name, text, sessionId }) => ({
            id,
            name,
            text,
            mine: sessionId === guest.id,
            creator: sessionId === null,
          })),
      })),
    };
  }

  /**
   * Write one guest's answer. The lock makes simultaneous writes wait for one
   * another, so nothing is added while the creator removes them.
   */
  private act(
    visit: Visit,
    work: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    return this.db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<unknown[]>`
        SELECT id FROM "allegedly"."GuestSession"
        WHERE id = ${visit.guest.id}::uuid AND "removedAt" IS NULL FOR UPDATE`;
      if (!row) throw refused("removed");
      await work(tx);
    });
  }

  /** Votes and stickers are counted across links. Comments stay on one. */
  private tell(
    { guest, gistId, ownerId }: Visit,
    about: "totals" | "comments",
  ) {
    this.live.ping(
      about === "totals" ? room.gist(gistId) : room.link(guest.invitationId),
      room.owner(ownerId),
    );
  }

  private current(visit: Visit, version: number) {
    if (visit.version !== version)
      throw new ConflictException("This story was updated.");
  }

  /** Remember where a guest is, so they can carry on later. */
  async progress(visit: Visit, body: unknown) {
    const parsed = progressInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Pick a slide.");
    const { version, slide } = parsed.data;
    this.current(visit, version);
    const found = keys(visit.story).slides.find((s) => s.slide.id === slide);
    if (slide !== null && !found)
      throw new BadRequestException("Pick a slide.");
    await this.db.guestSession.updateMany({
      where: { id: visit.guest.id },
      data: found
        ? { slideKey: found.key }
        : { slideKey: null, finished: true },
    });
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
    let first = false;
    await this.act(visit, async (tx) => {
      const where = { sessionId_pollKey: id };
      first = !(await tx.pollVote.findUnique({ where }));
      await tx.pollVote.upsert({
        where,
        create: { ...id, gistId: visit.gistId, optionId },
        update: { optionId },
      });
    });
    this.tell(visit, "totals");
    // Changing a vote is not another vote.
    if (first) this.push.tell([visit.ownerId], notes.vote(visit.gistId));
    return this.view(visit);
  }

  async react(visit: Visit, body: unknown) {
    if (!visit.can.react) throw refused("closed");
    const parsed = reactionInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Pick a sticker.");
    const { version, slide, sticker, on } = parsed.data;
    this.current(visit, version);
    const found = keys(visit.story).slides.find((s) => s.slide.id === slide);
    if (!found) throw new BadRequestException("Pick a slide.");
    const row = { sessionId: visit.guest.id, slideKey: found.key, sticker };
    await this.act(visit, (tx) =>
      on
        ? tx.reaction.createMany({
            data: { ...row, gistId: visit.gistId },
            skipDuplicates: true,
          })
        : tx.reaction.deleteMany({ where: row }),
    );
    this.tell(visit, "totals");
    return this.view(visit);
  }

  async comment(visit: Visit, body: unknown) {
    if (!visit.can.comment) throw refused("closed");
    const parsed = commentInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Add a name and a comment.");
    const { name, text, replyTo } = parsed.data;
    const sessionId = visit.guest.id;
    let answered: Pick<GuestSession, "id" | "userId"> | null | undefined;
    await this.act(visit, async (tx) => {
      const total = await tx.comment.count({ where: { sessionId } });
      const recent = await tx.comment.count({
        where: { sessionId, createdAt: { gt: new Date(Date.now() - 60000) } },
      });
      if (total >= commentsPerGuest || recent >= commentsPerMinute)
        throw new HttpException(
          "Too many comments.",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      if (replyTo) {
        await holdComment(tx, replyTo, visit.guest.invitationId);
        const parent = await tx.comment.findUnique({
          where: { id: replyTo },
          select: { session: { select: { id: true, userId: true } } },
        });
        answered = parent?.session;
      }
      await tx.guestSession.update({
        where: { id: sessionId },
        data: { name },
      });
      await tx.comment.create({
        data: {
          sessionId,
          gistId: visit.gistId,
          name,
          text,
          parentId: replyTo ?? null,
        },
      });
    });
    this.tell(visit, "comments");
    this.push.tell([visit.ownerId], notes.comment(visit.gistId));
    if (answered && answered.id !== sessionId) this.answered(answered);
    return this.view(visit);
  }

  /** Only friends who kept the story have an account to notify. */
  private answered({ id, userId }: Pick<GuestSession, "id" | "userId">) {
    if (userId) this.push.tell([userId], notes.reply(id));
  }

  async removeOwn(visit: Visit, id: string) {
    const { count } = await this.db.comment.deleteMany({
      where: { id, sessionId: visit.guest.id },
    });
    if (!count) throw new NotFoundException();
    this.tell(visit, "comments");
    return this.view(visit);
  }

  /** What the creator sees. Votes and reactions are totals without names. */
  async responses(subject: string, id: string) {
    const asOf = new Date();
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
        where: { gistId: id, parentId: null },
        orderBy: { createdAt: "desc" },
        take: shownComments,
        include: {
          session: { select: { invitation: true } },
          ...newestReplies,
        },
      }),
    ]);
    const { slides, polls } = version
      ? keys(readStory(version.document))
      : { slides: [], polls: [] };
    return {
      asOf,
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
      comments: comments
        // A new reply brings its comment back to the top.
        .sort((a, b) => latest(b) - latest(a))
        .flatMap(({ id, name, text, createdAt, ...from }) => {
          if (!from.session || !from.sessionId) return [];
          const link = from.session.invitation;
          return [
            {
              id,
              name,
              text,
              createdAt,
              link: link.label,
              guest: from.sessionId,
              canReply:
                gist.published !== null &&
                gist.removedAt === null &&
                takesReplies(link, asOf),
              replies: from.replies.reverse().map((reply) => ({
                id: reply.id,
                name: reply.name,
                text: reply.text,
                guest: reply.sessionId,
              })),
            },
          ];
        }),
    };
  }

  /** The creator answers a comment. Everyone on that link can read it. */
  async reply(subject: string, id: string, commentId: string, body: unknown) {
    const parsed = replyInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Write a reply.");
    const link = await this.db.$transaction(async (tx) => {
      const gist = await lockGist(tx, subject, id);
      const parent = await tx.comment.findFirst({
        where: { id: commentId, gistId: id, parentId: null },
        include: {
          session: { select: { id: true, userId: true, invitation: true } },
        },
      });
      const guest = parent?.session;
      const invitation = guest?.invitation;
      if (!invitation) throw new GoneException("That comment was deleted.");
      if (
        !gist.publishedId ||
        gist.removedAt ||
        !takesReplies(invitation, new Date())
      )
        throw new ConflictException("Nobody could read a reply there.");
      const mine = { gistId: id, sessionId: null };
      const recent = await tx.comment.count({
        where: { ...mine, createdAt: { gt: new Date(Date.now() - 60000) } },
      });
      if (
        recent >= repliesPerMinute ||
        (await tx.comment.count({ where: mine })) >= repliesPerGist
      )
        throw new HttpException(
          "Too many replies.",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      await holdComment(tx, commentId, invitation.id);
      await tx.comment.create({
        data: {
          ...mine,
          parentId: commentId,
          name: storyteller,
          text: parsed.data.text,
        },
      });
      return { room: room.link(invitation.id), owner: gist.ownerId, guest };
    });
    this.live.ping(link.room, room.owner(link.owner));
    this.answered(link.guest);
  }

  async removeAny(subject: string, id: string, commentId: string) {
    const { count } = await this.db.comment.deleteMany({
      where: { id: commentId, gist: { id, owner: { subject } } },
    });
    if (!count) throw new NotFoundException();
    this.live.ping(room.gist(id));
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
  @Post("comments/:commentId/replies") reply(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("commentId", ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
  ) {
    return this.social.reply(subject, id, commentId, body);
  }
  @Delete("comments/:commentId") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("commentId", ParseUUIDPipe) commentId: string,
  ) {
    return this.social.removeAny(subject, id, commentId);
  }
}
