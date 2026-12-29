import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import {
  closeReportInput,
  findStoryInput,
  noteInput,
  noticeInput,
  openStoryInput,
  readStory,
  storyAssets,
} from "@allegedly/contracts";
import { z } from "zod";
import { AdminGuard, isAdmin, Subject, WorkOSGuard } from "./auth.js";
import { Database } from "./database.js";
import { evidence } from "./evidence.js";
import { openLink } from "./guests.js";
import { LiveHub, room } from "./live.js";
import { ReceiptService } from "./receipts.js";
import { hashToken } from "./secrets.js";

const pageSize = 30;
const day = 24 * 60 * 60 * 1000;
/** How long the files of an opened story keep loading. */
const viewing = 60 * 60 * 1000;
const shownStories = 100;
const shownComments = 300;

const paging = z.coerce.number().int().min(1).max(10000).catch(1);
const slice = (page: unknown) => {
  const number = paging.parse(page ?? 1);
  return { page: number, skip: (number - 1) * pageSize, take: pageSize + 1 };
};
/** One row more than a page is fetched, to know whether another follows. */
const paged = <T>(page: number, rows: T[]) => ({
  page,
  more: rows.length > pageSize,
  items: rows.slice(0, pageSize),
});
const parse = <T>(schema: z.ZodType<T>, body: unknown) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new BadRequestException("Check the form.");
  return parsed.data;
};

const person = { id: true, username: true, displayName: true } as const;
// Titles and content stay out of every list. They come only from open().
const storyFields = () =>
  ({
    id: true,
    slideCount: true,
    updatedAt: true,
    removedAt: true,
    removedReason: true,
    published: { select: { number: true, createdAt: true } },
    owner: { select: { ...person, suspendedAt: true } },
    invitations: { select: { _count: { select: { sessions: true } } } },
    _count: {
      select: {
        invitations: { where: openLink() },
        comments: true,
        versions: true,
        reports: { where: { closedAt: null } },
      },
    },
  }) satisfies Prisma.GistSelect;
type StoryRow = Prisma.GistGetPayload<{
  select: ReturnType<typeof storyFields>;
}>;
const story = ({ invitations, _count, published, ...gist }: StoryRow) => ({
  id: gist.id,
  slides: gist.slideCount,
  updatedAt: gist.updatedAt,
  owner: {
    id: gist.owner.id,
    username: gist.owner.username,
    displayName: gist.owner.displayName,
    suspended: gist.owner.suspendedAt !== null,
  },
  publishedAt: published?.createdAt ?? null,
  version: published?.number ?? null,
  /** Anything ever published can be opened. Drafts never can. */
  openable: _count.versions > 0,
  removedAt: gist.removedAt,
  removedReason: gist.removedReason,
  workingLinks: _count.invitations,
  guests: invitations.reduce((sum, link) => sum + link._count.sessions, 0),
  comments: _count.comments,
  openReports: _count.reports,
});

const reportFields = {
  id: true,
  gistId: true,
  version: true,
  reason: true,
  aboutMe: true,
  urgent: true,
  email: true,
  outcome: true,
  closedAt: true,
  createdAt: true,
  gist: {
    select: { removedAt: true, owner: { select: { suspendedAt: true } } },
  },
} satisfies Prisma.ReportSelect;
type ReportRow = Prisma.ReportGetPayload<{ select: typeof reportFields }>;
const report = ({ gist, gistId, email, ...row }: ReportRow) => ({
  ...row,
  story: gistId,
  wantsReply: email !== null,
  takenDown: Boolean(gist?.removedAt),
  suspended: Boolean(gist?.owner.suspendedAt),
});

/**
 * What the people named in ADMIN_SUBJECTS can do. Everything that opens or
 * changes something is written to AdminAction in the same transaction.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly db: Database,
    private readonly receipts: ReceiptService,
    private readonly live: LiveHub = new LiveHub(),
  ) {}

  async me(subject: string) {
    const user = await this.db.user.findUnique({
      where: { subject },
      select: { displayName: true, username: true },
    });
    const openReports = await this.db.report.count({
      where: { closedAt: null },
    });
    return { name: user?.displayName ?? user?.username ?? null, openReports };
  }

  /** Counts only. Nothing here is recorded about anyone beyond their rows. */
  async overview() {
    const since = new Date(Date.now() - 7 * day);
    const recent = { createdAt: { gt: since } };
    const { db } = this;
    const [
      accounts,
      newAccounts,
      suspended,
      stories,
      published,
      newVersions,
      takenDown,
      workingLinks,
      guests,
      newGuests,
      comments,
      cases,
      openReports,
      newReports,
      storage,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { agreedAt: { gt: since } } }),
      db.user.count({ where: { suspendedAt: { not: null } } }),
      db.gist.count(),
      db.gist.count({ where: { publishedId: { not: null }, removedAt: null } }),
      db.storyVersion.count({ where: recent }),
      db.gist.count({ where: { removedAt: { not: null } } }),
      db.invitation.count({ where: openLink() }),
      db.guestSession.count(),
      db.guestSession.count({ where: recent }),
      db.comment.count(),
      db.caseFile.count(),
      db.report.count({ where: { closedAt: null } }),
      db.report.count({ where: recent }),
      db.asset.aggregate({
        where: { readyKey: { not: null } },
        _sum: { bytes: true },
        _count: true,
      }),
    ]);
    return {
      accounts,
      newAccounts,
      suspended,
      stories,
      published,
      newVersions,
      takenDown,
      workingLinks,
      guests,
      newGuests,
      comments,
      cases,
      openReports,
      newReports,
      files: storage._count,
      bytes: storage._sum.bytes ?? 0,
    };
  }

  async accounts(query: { q?: unknown; status?: unknown; page?: unknown }) {
    const { page, skip, take } = slice(query.page);
    const q = z.string().trim().max(100).catch("").parse(query.q);
    const like = { contains: q, mode: "insensitive" as const };
    const rows = await this.db.user.findMany({
      where: {
        ...(query.status === "suspended" && { suspendedAt: { not: null } }),
        ...(q &&
          (z.uuid().safeParse(q).success
            ? { id: q }
            : {
                OR: [{ username: like }, { displayName: like }, { subject: q }],
              })),
      },
      orderBy: [{ agreedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
      skip,
      take,
      select: {
        ...person,
        agreedAt: true,
        suspendedAt: true,
        _count: { select: { drafts: true } },
      },
    });
    return paged(
      page,
      rows.map(({ _count, ...user }) => ({ ...user, stories: _count.drafts })),
    );
  }

  async account(id: string) {
    const user = await this.db.user.findUnique({
      where: { id },
      select: {
        ...person,
        subject: true,
        aesthetic: true,
        agreedAt: true,
        suspendedAt: true,
        suspendedReason: true,
        drafts: {
          orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
          take: shownStories,
          select: storyFields(),
        },
        _count: { select: { drafts: true, cases: true } },
      },
    });
    if (!user) throw new NotFoundException();
    const storage = await this.db.asset.aggregate({
      where: { ownerId: id, readyKey: { not: null } },
      _sum: { bytes: true },
      _count: true,
    });
    const { drafts, _count, ...rest } = user;
    return {
      ...rest,
      admin: isAdmin(user.subject),
      cases: _count.cases,
      files: storage._count,
      bytes: storage._sum.bytes ?? 0,
      storyCount: _count.drafts,
      stories: drafts.map(story),
      actions: await this.history({ userId: id }),
    };
  }

  /** From a private link someone emailed, or an ID. The link may be off. */
  async find(body: unknown) {
    const { story: named } = parse(findStoryInput, body);
    const found = z.uuid().safeParse(named).success
      ? await this.db.gist.findUnique({
          where: { id: named },
          select: { id: true },
        })
      : await this.db.invitation
          .findUnique({
            where: { tokenHash: hashToken(named) },
            select: { gistId: true },
          })
          .then((link) => link && { id: link.gistId });
    if (!found) throw new NotFoundException();
    return found;
  }

  async story(id: string) {
    const gist = await this.db.gist.findUnique({
      where: { id },
      select: storyFields(),
    });
    if (!gist) throw new NotFoundException();
    const reports = await this.db.report.findMany({
      where: { gistId: id },
      orderBy: { createdAt: "desc" },
      take: pageSize,
      select: reportFields,
    });
    return {
      ...story(gist),
      reports: reports.map(report),
      actions: await this.history({ gistId: id }),
    };
  }

  /** A report named with an action must be about the same story or person. */
  private async about(
    tx: Prisma.TransactionClient,
    reportId: string | null,
    about: Prisma.ReportWhereInput,
  ) {
    if (!reportId) return null;
    const found = await tx.report.findFirst({
      where: { AND: [{ id: reportId }, about] },
      select: { version: true },
    });
    if (!found) throw new BadRequestException("That report is about another.");
    return found;
  }

  /**
   * Read what a story says. Only ever a published version, never a draft: the
   * one that was reported, else the current one, else the last. The reason is
   * saved before anything is sent.
   */
  async open(admin: string, id: string, body: unknown) {
    const input = parse(openStoryInput, body);
    const version = await this.db.$transaction(async (tx) => {
      const gist = await tx.gist.findUnique({
        where: { id },
        select: { ownerId: true, publishedId: true },
      });
      if (!gist) throw new NotFoundException();
      const reported = await this.about(tx, input.report, { gistId: id });
      const found = await tx.storyVersion.findFirst({
        where: {
          gistId: id,
          ...(reported
            ? { number: reported.version }
            : gist.publishedId && { id: gist.publishedId }),
        },
        orderBy: { number: "desc" },
      });
      if (!found) throw new ConflictException("It was never published.");
      await tx.adminAction.create({
        data: {
          admin,
          kind: "open",
          gistId: id,
          userId: gist.ownerId,
          reportId: input.report,
          versionId: found.id,
          why: input.why,
          note: input.note,
        },
      });
      return found;
    });
    const comments = await this.db.comment.findMany({
      where: { gistId: id },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: shownComments,
      select: {
        id: true,
        name: true,
        text: true,
        createdAt: true,
        sessionId: true,
      },
    });
    return {
      version: version.number,
      publishedAt: version.createdAt,
      ...evidence(readStory(version.document)),
      comments: comments.map(({ sessionId, ...comment }) => ({
        ...comment,
        creator: sessionId === null,
      })),
    };
  }

  /** Files load only for an admin who opened that story in the last hour. */
  async media(admin: string, id: string, assetId: string) {
    const opened = await this.db.adminAction.findMany({
      where: {
        admin,
        kind: "open",
        gistId: id,
        createdAt: { gt: new Date(Date.now() - viewing) },
      },
      select: { versionId: true },
    });
    const versions = await this.db.storyVersion.findMany({
      where: {
        gistId: id,
        id: { in: opened.flatMap((o) => o.versionId ?? []) },
      },
      select: { document: true },
    });
    if (
      !versions.some((v) =>
        storyAssets(readStory(v.document)).includes(assetId),
      )
    )
      throw new NotFoundException();
    return this.receipts.open(assetId);
  }

  private async holdGist(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM "allegedly"."Gist" WHERE id = ${id}::uuid FOR UPDATE`;
    const gist = await tx.gist.findUnique({
      where: { id },
      select: { ownerId: true, removedAt: true },
    });
    if (!gist) throw new NotFoundException();
    return gist;
  }

  /** Links stop at once. Nothing is deleted, so it can be put back. */
  async takeDown(admin: string, id: string, body: unknown) {
    const { message, report: reportId } = parse(noticeInput, body);
    const ownerId = await this.db.$transaction(async (tx) => {
      const gist = await this.holdGist(tx, id);
      if (gist.removedAt) throw new ConflictException("Already taken down.");
      await this.about(tx, reportId, { gistId: id });
      await tx.gist.update({
        where: { id },
        data: { removedAt: new Date(), removedReason: message },
      });
      await tx.adminAction.create({
        data: {
          admin,
          kind: "take-down",
          gistId: id,
          userId: gist.ownerId,
          reportId,
          note: message,
        },
      });
      return gist.ownerId;
    });
    await this.hangUp(id);
    this.live.ping(room.owner(ownerId));
  }

  async putBack(admin: string, id: string, body: unknown) {
    const { note } = parse(noteInput, body);
    const ownerId = await this.db.$transaction(async (tx) => {
      const gist = await this.holdGist(tx, id);
      if (!gist.removedAt) throw new ConflictException("Not taken down.");
      await tx.gist.update({
        where: { id },
        data: { removedAt: null, removedReason: null },
      });
      await tx.adminAction.create({
        data: {
          admin,
          kind: "put-back",
          gistId: id,
          userId: gist.ownerId,
          note,
        },
      });
      return gist.ownerId;
    });
    this.live.ping(room.owner(ownerId));
  }

  /** Close every open page of a story, waiting guests included. */
  private async hangUp(...gistIds: string[]) {
    const links = await this.db.invitation.findMany({
      where: { gistId: { in: gistIds } },
      select: { id: true },
    });
    for (const id of gistIds) this.live.end(room.gist(id));
    for (const { id } of links) this.live.end(room.door(id));
  }

  private async holdUser(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({
      where: { id },
      select: { subject: true, suspendedAt: true },
    });
    if (!user) throw new NotFoundException();
    return user;
  }

  /** Signed-in routes and their links stop at once. Nothing is deleted. */
  async suspend(admin: string, id: string, body: unknown) {
    const { message, report: reportId } = parse(noticeInput, body);
    await this.db.$transaction(async (tx) => {
      const user = await this.holdUser(tx, id);
      if (isAdmin(user.subject))
        throw new ConflictException("Admins cannot be suspended.");
      if (user.suspendedAt) throw new ConflictException("Already suspended.");
      await this.about(tx, reportId, {
        // Whoever made the story, or whoever a leaked copy belonged to.
        OR: [{ gist: { ownerId: id } }, { guest: { userId: id } }],
      });
      await tx.user.update({
        where: { id },
        data: { suspendedAt: new Date(), suspendedReason: message },
      });
      await tx.adminAction.create({
        data: { admin, kind: "suspend", userId: id, reportId, note: message },
      });
    });
    const [gists, places, boards] = await Promise.all([
      this.db.gist.findMany({ where: { ownerId: id }, select: { id: true } }),
      this.db.caseMember.findMany({
        where: { userId: id },
        select: { id: true },
      }),
      this.db.caseFile.findMany({
        where: { ownerId: id },
        select: { id: true },
      }),
    ]);
    for (const board of boards) this.live.end(room.viewers(board.id));
    await this.hangUp(...gists.map((gist) => gist.id));
    for (const place of places) this.live.end(room.detective(place.id));
    this.live.end(room.owner(id));
  }

  async reinstate(admin: string, id: string, body: unknown) {
    const { note } = parse(noteInput, body);
    await this.db.$transaction(async (tx) => {
      const user = await this.holdUser(tx, id);
      if (!user.suspendedAt) throw new ConflictException("Not suspended.");
      await tx.user.update({
        where: { id },
        data: { suspendedAt: null, suspendedReason: null },
      });
      await tx.adminAction.create({
        data: { admin, kind: "reinstate", userId: id, note },
      });
    });
  }

  async reports(query: { status?: unknown; page?: unknown }) {
    const { page, skip, take } = slice(query.page);
    const closed = query.status === "closed";
    const rows = await this.db.report.findMany({
      where: { closedAt: closed ? { not: null } : null },
      // Urgent ones first, then whoever has waited longest.
      orderBy: closed
        ? [{ closedAt: "desc" }, { id: "asc" }]
        : [{ urgent: "desc" }, { createdAt: "asc" }, { id: "asc" }],
      skip,
      take,
      select: reportFields,
    });
    return paged(page, rows.map(report));
  }

  async report(id: string) {
    const found = await this.db.report.findUnique({
      where: { id },
      select: {
        ...reportFields,
        details: true,
        place: true,
        code: true,
        guest: {
          select: {
            name: true,
            removedAt: true,
            user: { select: { ...person, suspendedAt: true } },
          },
        },
      },
    });
    if (!found) throw new NotFoundException();
    const gist =
      found.gistId &&
      (await this.db.gist.findUnique({
        where: { id: found.gistId },
        select: storyFields(),
      }));
    const { details, place, code, guest, ...row } = found;
    return {
      ...report(row),
      details,
      place,
      code,
      /** Known by an account only if they kept the story on their Desk. */
      guest: guest && {
        name: guest.name,
        removed: guest.removedAt !== null,
        account: guest.user && {
          id: guest.user.id,
          username: guest.user.username,
          displayName: guest.user.displayName,
          suspended: guest.user.suspendedAt !== null,
        },
      },
      email: found.email,
      about: gist ? story(gist) : null,
      actions: await this.history({ reportId: id }),
    };
  }

  /** Finish with a report. The reporter's email address goes with it. */
  async closeReport(admin: string, id: string, body: unknown) {
    const { outcome, note } = parse(closeReportInput, body);
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.report.updateMany({
        where: { id, closedAt: null },
        data: { closedAt: new Date(), outcome, email: null },
      });
      if (!count) {
        if (await tx.report.findUnique({ where: { id } }))
          throw new ConflictException("Already closed.");
        throw new NotFoundException();
      }
      const about = await tx.report.findUniqueOrThrow({
        where: { id },
        select: { gistId: true, gist: { select: { ownerId: true } } },
      });
      await tx.adminAction.create({
        data: {
          admin,
          kind: "close-report",
          gistId: about.gistId,
          userId: about.gist?.ownerId ?? null,
          reportId: id,
          why: outcome,
          note,
        },
      });
    });
  }

  async log(query: { page?: unknown }) {
    const { page, skip, take } = slice(query.page);
    return paged(page, await this.history({}, skip, take));
  }

  private async history(
    where: Prisma.AdminActionWhereInput,
    skip = 0,
    take = pageSize,
  ) {
    const rows = await this.db.adminAction.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip,
      take,
    });
    const admins = await this.db.user.findMany({
      where: { subject: { in: [...new Set(rows.map((row) => row.admin))] } },
      select: { subject: true, displayName: true, username: true },
    });
    const names = new Map(
      admins.map((a) => [a.subject, a.displayName ?? a.username]),
    );
    return rows.map((row) => ({
      id: row.id,
      by: names.get(row.admin) ?? row.admin,
      kind: row.kind,
      why: row.why,
      note: row.note,
      story: row.gistId,
      account: row.userId,
      report: row.reportId,
      at: row.createdAt,
    }));
  }
}

const Private = () => Header("Cache-Control", "no-store");
const Id = () => Param("id", ParseUUIDPipe);

@ApiBearerAuth()
@UseGuards(WorkOSGuard, AdminGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Get("me") @Private() me(@Subject() subject: string) {
    return this.admin.me(subject);
  }
  @Get("overview") @Private() overview() {
    return this.admin.overview();
  }
  @Get("accounts") @Private() accounts(
    @Query("q") q: unknown,
    @Query("status") status: unknown,
    @Query("page") page: unknown,
  ) {
    return this.admin.accounts({ q, status, page });
  }
  @Get("accounts/:id") @Private() account(@Id() id: string) {
    return this.admin.account(id);
  }
  @Post("accounts/:id/suspend") @HttpCode(204) suspend(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.suspend(subject, id, body);
  }
  @Post("accounts/:id/reinstate") @HttpCode(204) reinstate(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.reinstate(subject, id, body);
  }
  // The link token goes in the body, because paths end up in access logs.
  @Post("stories/find") @HttpCode(200) @Private() find(@Body() body: unknown) {
    return this.admin.find(body);
  }
  @Get("stories/:id") @Private() story(@Id() id: string) {
    return this.admin.story(id);
  }
  @Post("stories/:id/open") @HttpCode(200) @Private() open(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.open(subject, id, body);
  }
  @Get("stories/:id/media/:asset") @Private() async media(
    @Subject() subject: string,
    @Id() id: string,
    @Param("asset", ParseUUIDPipe) asset: string,
  ) {
    const { body, bytes, type } = await this.admin.media(subject, id, asset);
    return new StreamableFile(body, { type, length: bytes });
  }
  @Post("stories/:id/take-down") @HttpCode(204) takeDown(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.takeDown(subject, id, body);
  }
  @Post("stories/:id/put-back") @HttpCode(204) putBack(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.putBack(subject, id, body);
  }
  @Get("reports") @Private() reports(
    @Query("status") status: unknown,
    @Query("page") page: unknown,
  ) {
    return this.admin.reports({ status, page });
  }
  @Get("reports/:id") @Private() report(@Id() id: string) {
    return this.admin.report(id);
  }
  @Post("reports/:id/close") @HttpCode(204) closeReport(
    @Subject() subject: string,
    @Id() id: string,
    @Body() body: unknown,
  ) {
    return this.admin.closeReport(subject, id, body);
  }
  @Get("log") @Private() log(@Query("page") page: unknown) {
    return this.admin.log({ page });
  }
}
