import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpException,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import {
  caseInput,
  caseLimits,
  caseMoments,
  caseStoryInput,
  clue as clueSchema,
  clueContent,
  clueEdit,
  clueInput,
  messageInput,
  placeInput,
  secretToken,
  stringInput,
  tooLongForGist,
  type Clue,
  viewedBoard,
} from "@allegedly/contracts";
import { z } from "zod";
import { Subject, WorkOSGuard } from "./auth.js";
import { LiveHub, room } from "./live.js";
import { type Note, notes, PushService } from "./push.js";
import { ReceiptService, versionOf } from "./receipts.js";
import { hashToken, newToken } from "./secrets.js";
import { keepReceipts } from "./stories.js";
import { Database, roomForGist, WorkspaceService } from "./workspace.js";

type Tx = Prisma.TransactionClient;
type Member = { memberId: string; userId: string; lead: boolean };
const perMinute = 20;
const nobody = "Someone";
const unavailable = "A selected receipt is unavailable.";

function parse<T>(schema: z.ZodType<T>, body: unknown, message: string) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}
const clueFields = {
  id: true,
  kind: true,
  name: true,
  text: true,
  assetId: true,
  sure: true,
  happened: true,
  x: true,
  y: true,
  authorId: true,
  author: { select: { displayName: true } },
  asset: { select: { readyKey: true } },
} satisfies Prisma.ClueSelect;
const readClue = (
  {
    author,
    authorId,
    asset,
    ...row
  }: Prisma.ClueGetPayload<{ select: typeof clueFields }>,
  userId: string,
): Clue =>
  clueSchema.parse({
    ...row,
    file: asset?.readyKey ? versionOf(asset.readyKey) : null,
    by: author.displayName ?? nobody,
    mine: authorId === userId,
  });
const readString = (s: {
  id: string;
  fromId: string;
  toId: string;
  label: string;
}) => ({ id: s.id, from: s.fromId, to: s.toId, label: s.label });

/**
 * Detective boards. Everything on one was put there by a member: nothing here
 * looks people up, follows them or collects anything by itself.
 */
@Injectable()
export class CaseService {
  constructor(
    private readonly db: Database,
    private readonly users: WorkspaceService,
    private readonly receipts: ReceiptService,
    private readonly live: LiveHub = new LiveHub(),
    private readonly push: PushService = new PushService(db),
  ) {}

  /** The caller's place on a case. Everyone else gets the same 404. */
  private async member(
    tx: Tx,
    subject: string,
    caseId: string,
  ): Promise<Member> {
    const found = await tx.caseMember.findFirst({
      where: { caseId, user: { subject } },
      select: {
        id: true,
        userId: true,
        case: { select: { ownerId: true } },
      },
    });
    if (!found) throw new NotFoundException();
    return {
      memberId: found.id,
      userId: found.userId,
      lead: found.case.ownerId === found.userId,
    };
  }
  private async lead(tx: Tx, subject: string, caseId: string) {
    const member = await this.member(tx, subject, caseId);
    if (!member.lead) throw new NotFoundException();
    return member;
  }

  /**
   * Change a case one person at a time, so limits hold and nobody writes
   * while they are being removed. The account is locked first, the same order
   * as closing an account, so the two cannot block each other.
   */
  private async change<T>(
    subject: string,
    caseId: string,
    work: (tx: Tx, member: Member) => Promise<T>,
    chat = false,
  ) {
    try {
      const result = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE subject = ${subject} FOR KEY SHARE`;
        await tx.$queryRaw`SELECT id FROM "allegedly"."CaseFile" WHERE id = ${caseId}::uuid FOR UPDATE`;
        const member = await this.member(tx, subject, caseId);
        const done = await work(tx, member);
        await tx.caseFile.updateMany({
          where: { id: caseId },
          data: { updatedAt: new Date() },
        });
        return done;
      });
      this.live.ping(room.case(caseId));
      // Viewers have no chat, so it is no news to them.
      if (!chat) this.live.ping(room.viewers(caseId));
      return result;
    } catch (error) {
      // A file was deleted between the check and the write.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      )
        throw new BadRequestException(unavailable);
      throw error;
    }
  }

  /** Notify the rest of the squad. */
  private async alert(subject: string, caseId: string, note: Note) {
    try {
      const others = await this.db.caseMember.findMany({
        where: { caseId, user: { subject: { not: subject } } },
        select: { userId: true },
      });
      this.push.tell(
        others.map(({ userId }) => userId),
        note,
      );
    } catch {
      // What they wrote is saved, which is the part that matters.
      console.error("A squad could not be notified");
    }
  }

  async list(subject: string) {
    const mine = await this.db.caseMember.findMany({
      where: { user: { subject } },
      orderBy: [{ case: { updatedAt: "desc" } }, { id: "asc" }],
      select: {
        userId: true,
        seenAt: true,
        case: {
          select: {
            id: true,
            title: true,
            ownerId: true,
            _count: { select: { members: true, clues: true } },
          },
        },
      },
    });
    return Promise.all(
      mine.map(async ({ userId, seenAt, case: file }) => {
        const where = {
          caseId: file.id,
          authorId: { not: userId },
          createdAt: { gt: seenAt },
        };
        const [clues, messages] = await Promise.all([
          this.db.clue.count({ where }),
          this.db.caseMessage.count({ where }),
        ]);
        return {
          id: file.id,
          title: file.title,
          lead: file.ownerId === userId,
          members: file._count.members,
          clues: file._count.clues,
          news: clues + messages,
        };
      }),
    );
  }

  async open(subject: string, body: unknown) {
    const { title } = parse(caseInput, body, "Give the case a name.");
    const owner = await this.users.user(subject);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${owner.id}::uuid FOR UPDATE`;
      if (
        (await tx.caseFile.count({ where: { ownerId: owner.id } })) >=
        caseLimits.cases
      )
        throw new ConflictException("Close an old case first.");
      return tx.caseFile.create({
        data: {
          title,
          ownerId: owner.id,
          members: { create: { userId: owner.id } },
        },
        select: { id: true },
      });
    });
  }

  /** The whole board. Loading it counts as having seen it. */
  async detail(subject: string, id: string) {
    const { memberId, userId, lead } = await this.member(this.db, subject, id);
    const seenAt = new Date();
    const file = await this.db.caseFile.findUnique({
      where: { id },
      select: {
        title: true,
        ownerId: true,
        inviteUntil: true,
        viewHash: true,
        viewCount: true,
        members: {
          orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
          select: {
            id: true,
            userId: true,
            user: { select: { displayName: true } },
          },
        },
        clues: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: clueFields,
        },
        strings: { orderBy: { id: "asc" } },
        messages: {
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: caseLimits.messages,
          include: { author: { select: { displayName: true } } },
        },
      },
    });
    if (!file) throw new NotFoundException();
    await this.db.caseMember.updateMany({
      where: { id: memberId },
      data: { seenAt },
    });
    return {
      id,
      title: file.title,
      lead,
      inviteUntil:
        lead && file.inviteUntil && file.inviteUntil > seenAt
          ? file.inviteUntil
          : null,
      viewing: file.viewHash !== null,
      views: lead && file.viewHash !== null ? file.viewCount : null,
      members: file.members.map((m) => ({
        id: m.id,
        name: m.user.displayName ?? nobody,
        lead: m.userId === file.ownerId,
        me: m.userId === userId,
      })),
      clues: file.clues.map((row) => readClue(row, userId)),
      strings: file.strings.map(readString),
      messages: file.messages.reverse().map((m) => ({
        id: m.id,
        by: m.author.displayName ?? nobody,
        mine: m.authorId === userId,
        text: m.text,
        at: m.createdAt,
      })),
    };
  }

  async rename(subject: string, id: string, body: unknown) {
    const { title } = parse(caseInput, body, "Give the case a name.");
    await this.change(subject, id, async (tx, { lead }) => {
      if (!lead) throw new NotFoundException();
      await tx.caseFile.update({ where: { id }, data: { title } });
    });
  }
  async remove(subject: string, id: string) {
    const { count } = await this.db.caseFile.deleteMany({
      where: { id, owner: { subject } },
    });
    if (!count) throw new NotFoundException();
    this.live.end(room.case(id));
    this.live.end(room.viewers(id));
  }

  /** The only time the token is readable. Any earlier invite stops working. */
  async invite(subject: string, id: string) {
    const token = newToken();
    const inviteUntil = new Date(
      Date.now() + caseLimits.inviteDays * 24 * 3600_000,
    );
    await this.change(subject, id, async (tx, { lead }) => {
      if (!lead) throw new NotFoundException();
      await tx.caseFile.update({
        where: { id },
        data: { inviteHash: hashToken(token), inviteUntil },
      });
    });
    return { token };
  }
  async stopInvite(subject: string, id: string) {
    await this.change(subject, id, async (tx, { lead }) => {
      if (!lead) throw new NotFoundException();
      await tx.caseFile.update({
        where: { id },
        data: { inviteHash: null, inviteUntil: null },
      });
    });
  }

  /**
   * A link for looking, without an account or a place on the squad. The only
   * time its token is readable. Any earlier one stops working.
   */
  async share(subject: string, id: string) {
    const token = newToken();
    await this.setView(subject, id, hashToken(token));
    return { token };
  }
  async unshare(subject: string, id: string) {
    await this.setView(subject, id, null);
  }
  private async setView(subject: string, id: string, viewHash: string | null) {
    await this.change(subject, id, async (tx, { lead }) => {
      if (!lead) throw new NotFoundException();
      await tx.caseFile.update({
        where: { id },
        data: { viewHash, viewCount: 0 },
      });
    });
    this.live.end(room.viewers(id));
  }
  /** The case a view-only link opens. Checked again on every request. */
  private async viewed(token: unknown) {
    const parsed = secretToken.safeParse(token);
    const file =
      parsed.success &&
      (await this.db.caseFile.findFirst({
        where: {
          viewHash: hashToken(parsed.data),
          owner: { suspendedAt: null },
        },
        select: { id: true },
      }));
    if (!file) throw new NotFoundException();
    return file.id;
  }
  /** What a viewer gets. The chat and everyone's names stay with the squad. */
  async view(token: unknown) {
    const file = await this.db.caseFile.findUnique({
      where: { id: await this.viewed(token) },
      select: {
        title: true,
        clues: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: clueFields,
        },
        strings: { orderBy: { id: "asc" } },
      },
    });
    if (!file) throw new NotFoundException();
    // Parsing drops who pinned what.
    return viewedBoard.parse({
      title: file.title,
      clues: file.clues.map((row) => readClue(row, "")),
      strings: file.strings.map(readString),
    });
  }
  /**
   * Count one opening, and nothing about who it was. Raw, because Prisma would
   * also move updatedAt, and a look is not a change to the case.
   */
  async opened(token: unknown) {
    const id = await this.viewed(token);
    await this.db
      .$executeRaw`UPDATE "allegedly"."CaseFile" SET "viewCount" = "viewCount" + 1 WHERE id = ${id}::uuid AND "viewHash" = ${hashToken(String(token))}`;
    const lead = await this.db.caseMember.findFirst({
      where: { caseId: id, user: { openedCases: { some: { id } } } },
      select: { id: true },
    });
    if (lead) this.live.ping(room.detective(lead.id));
  }
  async viewMedia(token: unknown, assetId: string, small: boolean) {
    return this.pinnedFile(await this.viewed(token), assetId, small);
  }
  async watch(token: unknown) {
    return this.live.issue([room.viewers(await this.viewed(token))]);
  }

  private async invited(tx: Tx, body: unknown) {
    const parsed = z.strictObject({ token: secretToken }).safeParse(body);
    const file =
      parsed.success &&
      (await tx.caseFile.findFirst({
        where: {
          inviteHash: hashToken(parsed.data.token),
          inviteUntil: { gt: new Date() },
        },
        select: {
          id: true,
          title: true,
          owner: { select: { displayName: true } },
        },
      }));
    if (!file) throw new NotFoundException();
    return file;
  }
  async peek(subject: string, body: unknown) {
    const file = await this.invited(this.db, body);
    return {
      id: file.id,
      title: file.title,
      lead: file.owner.displayName ?? nobody,
      joined: Boolean(
        await this.db.caseMember.findFirst({
          where: { caseId: file.id, user: { subject } },
          select: { id: true },
        }),
      ),
    };
  }
  async join(subject: string, body: unknown) {
    const { id: userId } = await this.users.user(subject);
    const { id } = await this.invited(this.db, body);
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${userId}::uuid FOR KEY SHARE`;
      await tx.$queryRaw`SELECT id FROM "allegedly"."CaseFile" WHERE id = ${id}::uuid FOR UPDATE`;
      // Again, now that a removal or a new invite cannot slip in between.
      await this.invited(tx, body);
      if (
        await tx.caseMember.findUnique({
          where: { caseId_userId: { caseId: id, userId } },
        })
      )
        return;
      if (
        (await tx.caseMember.count({ where: { caseId: id } })) >=
        caseLimits.members
      )
        throw new ConflictException("This squad is full.");
      await tx.caseMember.create({ data: { caseId: id, userId } });
    });
    this.live.ping(room.case(id));
    return { id };
  }
  /**
   * The lead removes anyone else, and anyone else can leave. What they pinned
   * stays. The invite stops too, or a removed person could walk back in.
   */
  async dismiss(subject: string, id: string, memberId: string) {
    await this.change(subject, id, async (tx, me) => {
      const them = await tx.caseMember.findFirst({
        where: { id: memberId, caseId: id },
      });
      const leaving = memberId === me.memberId;
      if (!them || (!leaving && !me.lead)) throw new NotFoundException();
      if (leaving && me.lead)
        throw new BadRequestException("The lead can delete the case instead.");
      await tx.caseMember.delete({ where: { id: memberId } });
      if (!leaving)
        await tx.caseFile.update({
          where: { id },
          data: { inviteHash: null, inviteUntil: null },
        });
    });
    this.live.end(room.detective(memberId));
  }

  async pin(subject: string, id: string, body: unknown) {
    const { clue, x, y } = parse(clueInput, body, "Check the clue.");
    const pinned = await this.change(subject, id, async (tx, { userId }) => {
      if ((await tx.clue.count({ where: { caseId: id } })) >= caseLimits.clues)
        throw new ConflictException("This board is full.");
      if ("assetId" in clue) {
        const asset = await tx.asset.findFirst({
          where: {
            id: clue.assetId,
            ownerId: userId,
            readyKey: { not: null },
            mime: clue.kind === "voice" ? "audio/wav" : { not: "audio/wav" },
          },
          select: { id: true },
        });
        if (!asset) throw new BadRequestException(unavailable);
      }
      return tx.clue.create({
        data: { ...clue, x, y, caseId: id, authorId: userId },
        select: { id: true },
      });
    });
    void this.alert(subject, id, notes.clue(id));
    return pinned;
  }
  /** A clue on this board that the caller may change: their own, or any for the lead. */
  private async ownClue(tx: Tx, caseId: string, id: string, me: Member) {
    const clue = await tx.clue.findFirst({ where: { id, caseId } });
    if (!clue || (clue.authorId !== me.userId && !me.lead))
      throw new NotFoundException();
    return clue;
  }
  async edit(subject: string, id: string, clueId: string, body: unknown) {
    const input = parse(clueEdit, body, "Check the clue.");
    await this.change(subject, id, async (tx, me) => {
      const old = await this.ownClue(tx, id, clueId, me);
      // Words belong to whoever wrote them. The lead can only take them down.
      if (old.authorId !== me.userId) throw new NotFoundException();
      const { kind, name, text, assetId, sure, happened } = {
        ...old,
        ...input,
      };
      const next = parse(
        clueContent,
        {
          kind,
          text,
          sure,
          happened,
          ...(kind === "person" && { name }),
          ...(assetId && { assetId }),
        },
        "Check the clue.",
      );
      await tx.clue.update({ where: { id: clueId }, data: next });
    });
  }
  /** Anyone in the squad can move things around. */
  async place(subject: string, id: string, clueId: string, body: unknown) {
    const place = parse(placeInput, body, "Keep it on the board.");
    await this.change(subject, id, async (tx) => {
      const { count } = await tx.clue.updateMany({
        where: { id: clueId, caseId: id },
        data: place,
      });
      if (!count) throw new NotFoundException();
    });
  }
  async unpin(subject: string, id: string, clueId: string) {
    await this.change(subject, id, async (tx, me) => {
      await this.ownClue(tx, id, clueId, me);
      await tx.clue.delete({ where: { id: clueId } });
    });
  }

  /** Tie two clues together, or change what the string between them says. */
  async tie(subject: string, id: string, body: unknown) {
    const { from, to, label } = parse(stringInput, body, "Pick two clues.");
    const [fromId, toId] = [from, to].sort();
    return this.change(subject, id, async (tx) => {
      const ends = await tx.clue.count({
        where: { caseId: id, id: { in: [fromId, toId] } },
      });
      if (ends !== 2) throw new NotFoundException();
      const pair = { fromId_toId: { fromId, toId } };
      if (
        !(await tx.clueString.findUnique({ where: pair })) &&
        (await tx.clueString.count({ where: { caseId: id } })) >=
          caseLimits.strings
      )
        throw new ConflictException("This board is out of string.");
      return tx.clueString.upsert({
        where: pair,
        create: { caseId: id, fromId, toId, label },
        update: { label },
        select: { id: true },
      });
    });
  }
  async cut(subject: string, id: string, stringId: string) {
    await this.change(subject, id, async (tx) => {
      const { count } = await tx.clueString.deleteMany({
        where: { id: stringId, caseId: id },
      });
      if (!count) throw new NotFoundException();
    });
  }

  async say(subject: string, id: string, body: unknown) {
    const { text } = parse(messageInput, body, "Write something first.");
    await this.change(
      subject,
      id,
      async (tx, { userId }) => {
        const recent = await tx.caseMessage.count({
          where: {
            caseId: id,
            authorId: userId,
            createdAt: { gt: new Date(Date.now() - 60_000) },
          },
        });
        if (recent >= perMinute) throw new HttpException("Slow down.", 429);
        await tx.caseMessage.create({
          data: { caseId: id, authorId: userId, text },
        });
        const old = await tx.caseMessage.findMany({
          where: { caseId: id },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: caseLimits.messages,
          select: { id: true },
        });
        if (old.length)
          await tx.caseMessage.deleteMany({
            where: { id: { in: old.map((m) => m.id) } },
          });
      },
      true,
    );
    void this.alert(subject, id, notes.message(id));
  }
  async unsay(subject: string, id: string, messageId: string) {
    await this.change(
      subject,
      id,
      async (tx, { userId, lead }) => {
        const { count } = await tx.caseMessage.deleteMany({
          where: {
            id: messageId,
            caseId: id,
            ...(!lead && { authorId: userId }),
          },
        });
        if (!count) throw new NotFoundException();
      },
      true,
    );
  }

  async media(subject: string, id: string, assetId: string, small: boolean) {
    await this.member(this.db, subject, id);
    return this.pinnedFile(id, assetId, small);
  }
  private async pinnedFile(id: string, assetId: string, small: boolean) {
    const pinned = await this.db.clue.findFirst({
      where: { caseId: id, assetId },
      select: { id: true },
    });
    if (!pinned) throw new NotFoundException();
    return small
      ? this.receipts.thumbnail(assetId)
      : this.receipts.open(assetId);
  }
  async listen(subject: string, id: string) {
    const { memberId } = await this.member(this.db, subject, id);
    return this.live.issue([room.case(id), room.detective(memberId)]);
  }

  /**
   * Start a gist from chosen clues. Friends' files are copied into the lead's
   * vault first, because a gist only uses files its creator owns.
   */
  async story(subject: string, id: string, body: unknown) {
    const { template, clues: chosen } = parse(
      caseStoryInput,
      body,
      "Pick at least one clue.",
    );
    const { userId } = await this.lead(this.db, subject, id);
    const file = await this.db.caseFile.findUnique({
      where: { id },
      select: {
        title: true,
        clues: {
          where: { id: { in: chosen } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: {
            ...clueFields,
            asset: { select: { readyKey: true, ownerId: true } },
          },
        },
        strings: { orderBy: { id: "asc" } },
      },
    });
    if (file?.clues.length !== chosen.length)
      throw new ConflictException("The board changed. Pick the clues again.");
    const clues = file.clues.map((row) => readClue(row, userId));
    const moments = caseMoments(clues, file.strings.map(readString));
    if (tooLongForGist(moments))
      throw new BadRequestException("That is too long for one gist.");
    const theirs = new Set(
      file.clues.flatMap(({ asset, assetId }) =>
        asset && assetId && asset.ownerId !== userId ? [assetId] : [],
      ),
    );
    const copies = new Map<string, string>();
    try {
      for (const assetId of theirs)
        copies.set(assetId, await this.receipts.copy(userId, assetId));
      const brief = {
        template,
        moments: moments.map((m) =>
          "assetId" in m
            ? { ...m, assetId: copies.get(m.assetId) ?? m.assetId }
            : m,
        ),
      };
      return await this.db.$transaction(async (tx) => {
        await roomForGist(tx, userId);
        const gist = await tx.gist.create({
          data: { ownerId: userId, title: file.title, brief },
        });
        await keepReceipts(tx, gist);
        return { id: gist.id };
      });
    } catch (error) {
      for (const copy of copies.values())
        await this.receipts.remove(subject, copy).catch(() => {});
      throw error;
    }
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("cases")
export class CaseController {
  constructor(private readonly cases: CaseService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  list(@Subject() subject: string) {
    return this.cases.list(subject);
  }
  @Post() open(@Subject() subject: string, @Body() body: unknown) {
    return this.cases.open(subject, body);
  }
  // Invite tokens travel in the body, because paths end up in access logs.
  @Post("invite/peek") @HttpCode(200) peek(
    @Subject() subject: string,
    @Body() body: unknown,
  ) {
    return this.cases.peek(subject, body);
  }
  @Post("invite/join") @HttpCode(200) join(
    @Subject() subject: string,
    @Body() body: unknown,
  ) {
    return this.cases.join(subject, body);
  }
  @Get(":id")
  @Header("Cache-Control", "no-store")
  detail(@Subject() subject: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.cases.detail(subject, id);
  }
  @Patch(":id") rename(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.rename(subject, id, body);
  }
  @Delete(":id") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.cases.remove(subject, id);
  }
  @Post(":id/invite") invite(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.cases.invite(subject, id);
  }
  @Delete(":id/invite") stopInvite(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.cases.stopInvite(subject, id);
  }
  @Post(":id/view") share(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.cases.share(subject, id);
  }
  @Delete(":id/view") unshare(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.cases.unshare(subject, id);
  }
  @Delete(":id/members/:member") dismiss(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("member", ParseUUIDPipe) member: string,
  ) {
    return this.cases.dismiss(subject, id, member);
  }
  @Post(":id/clues") pin(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.pin(subject, id, body);
  }
  @Patch(":id/clues/:clue") edit(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clue", ParseUUIDPipe) clue: string,
    @Body() body: unknown,
  ) {
    return this.cases.edit(subject, id, clue, body);
  }
  @Put(":id/clues/:clue/place") place(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clue", ParseUUIDPipe) clue: string,
    @Body() body: unknown,
  ) {
    return this.cases.place(subject, id, clue, body);
  }
  @Delete(":id/clues/:clue") unpin(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clue", ParseUUIDPipe) clue: string,
  ) {
    return this.cases.unpin(subject, id, clue);
  }
  @Put(":id/strings") tie(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.tie(subject, id, body);
  }
  @Delete(":id/strings/:string") cut(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("string", ParseUUIDPipe) string: string,
  ) {
    return this.cases.cut(subject, id, string);
  }
  @Post(":id/messages") say(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.say(subject, id, body);
  }
  @Delete(":id/messages/:message") unsay(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("message", ParseUUIDPipe) message: string,
  ) {
    return this.cases.unsay(subject, id, message);
  }
  @Get(":id/media/:asset")
  @Header("Cache-Control", "no-store")
  async media(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("asset", ParseUUIDPipe) asset: string,
    @Query("size") size?: string,
  ) {
    const { body, bytes, type } = await this.cases.media(
      subject,
      id,
      asset,
      size === "small",
    );
    return new StreamableFile(body, { type, length: bytes });
  }
  @Post(":id/live")
  @Header("Cache-Control", "no-store")
  listen(@Subject() subject: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.cases.listen(subject, id);
  }
  @Post(":id/story") story(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.story(subject, id, body);
  }
}

// The token arrives in a header because request paths end up in access logs.
const viewLink = "x-board";

/** Looking at a board through its view-only link. Nothing here can change it. */
@Controller("boards")
export class BoardController {
  constructor(private readonly cases: CaseService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  view(@Headers(viewLink) token?: string) {
    return this.cases.view(token);
  }
  @Post("open") @HttpCode(204) opened(@Headers(viewLink) token?: string) {
    return this.cases.opened(token);
  }
  @Get("media/:asset")
  @Header("Cache-Control", "no-store")
  async media(
    @Param("asset", ParseUUIDPipe) asset: string,
    @Headers(viewLink) token?: string,
    @Query("size") size?: string,
  ) {
    const { body, bytes, type } = await this.cases.viewMedia(
      token,
      asset,
      size === "small",
    );
    return new StreamableFile(body, { type, length: bytes });
  }
  @Post("live")
  @Header("Cache-Control", "no-store")
  watch(@Headers(viewLink) token?: string) {
    return this.cases.watch(token);
  }
}
