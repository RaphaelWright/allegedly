import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  createParamDecorator,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Headers,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import {
  guestCode,
  guestEntry,
  guestRefusal,
  leakReason,
  readStory,
  reportInput,
  secretToken,
  storyAssets,
  urgentReasons,
} from "@allegedly/contracts";
import { z } from "zod";
import { Limiter, tooFast, Visitor } from "./limits.js";
import { LiveHub, room } from "./live.js";
import { notes, PushService } from "./push.js";
import { ReceiptService } from "./receipts.js";
import { checkPin, hashToken, newToken } from "./secrets.js";
import { type AuthRequest, Subject, WorkOSGuard } from "./auth.js";
import { SocialService, stepOf, type Visit } from "./social.js";
import { Database, enrol } from "./workspace.js";

// Links without an expiry remember a browser for 400 days, the longest a
// browser keeps a cookie. Other links remember it until they expire.
const sessionLife = 400 * 24 * 60 * 60 * 1000;
const maxSessions = 500;
const minute = 60 * 1000;
const day = 24 * 60 * minute;
/**
 * New guests on one link. Friends can share an address, at a party or on a
 * phone network, but one address must not fill the link.
 */
const arrivals = { visitor: 20, visitorDay: 60, link: 100, window: 10 * minute };
/** Per story. By then an admin has plenty to read. */
const reportsPerDay = 20;
/** Per story, from one account or address. */
const reportsPerVisitor = 5;
/** Tells a known guest why they are kept out. */
const refuse = (reason: z.infer<typeof guestRefusal>["reason"]) =>
  new ForbiddenException({ statusCode: HttpStatus.FORBIDDEN, reason });
/**
 * Links that open right now: on, unexpired and leading to a story that is
 * published and not taken down, by someone who is not suspended.
 */
export const openLink = () => ({
  revokedAt: null,
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  gist: {
    publishedId: { not: null },
    removedAt: null,
    owner: { suspendedAt: null },
  },
});
const creator = { gist: { select: { ownerId: true } } } as const;
/** A story on someone's Desk, named by its session and their account. */
export class Kept {
  constructor(
    readonly id: string,
    readonly subject: string,
  ) {}
}
const busy = () =>
  new HttpException("Too many attempts.", HttpStatus.TOO_MANY_REQUESTS);

/**
 * What a person holding a link can do. Every call checks again that the link
 * is on, unexpired and leads to a published story, so turning any of those off
 * takes effect on the next request.
 */
@Injectable()
export class GuestService {
  constructor(
    private readonly db: Database,
    private readonly receipts: ReceiptService,
    private readonly social: SocialService,
    private readonly live: LiveHub = new LiveHub(),
    private readonly push: PushService = new PushService(db),
    private readonly limiter: Limiter = new Limiter(),
  ) {}

  /** A kept story opens with the account that kept it, not the link. */
  private async keptBy({ id, subject }: Kept) {
    const found = await this.db.guestSession.findFirst({
      where: {
        id,
        user: { subject },
        expiresAt: { gt: new Date() },
        invitation: openLink(),
      },
      include: { invitation: { include: creator } },
    });
    if (!found) throw new NotFoundException();
    const { invitation, ...guest } = found;
    return { invitation, guest };
  }

  /** The same answer for unknown, expired, turned-off and unpublished links. */
  private async invitation(token: unknown) {
    const parsed = secretToken.safeParse(token);
    if (!parsed.success) throw new NotFoundException();
    const found = await this.db.invitation.findFirst({
      where: {
        tokenHash: hashToken(parsed.data),
        ...openLink(),
      },
      include: creator,
    });
    if (!found) throw new NotFoundException();
    return found;
  }

  private async session(invitationId: string, token: unknown) {
    const parsed = secretToken.safeParse(token);
    if (!parsed.success) return null;
    // Matching the invitation keeps one story's session out of another.
    return this.db.guestSession.findFirst({
      where: {
        tokenHash: hashToken(parsed.data),
        invitationId,
        expiresAt: { gt: new Date() },
      },
    });
  }

  private async byLink(token: unknown, session: unknown) {
    const invitation = await this.invitation(token);
    const guest = await this.session(invitation.id, session);
    if (!guest) throw new UnauthorizedException();
    return { invitation, guest };
  }

  /** A guest who has not been removed, though they may still be waiting. */
  private async known(token: unknown, session: unknown) {
    const found =
      token instanceof Kept
        ? await this.keptBy(token)
        : await this.byLink(token, session);
    if (found.guest.removedAt) throw refuse("removed");
    return found;
  }

  /** Admit a guest and load the version they are allowed to see. */
  private async enter(token: unknown, session: unknown): Promise<Visit> {
    const { invitation, guest } = await this.known(token, session);
    const { gistId, reactions, comments, watermark } = invitation;
    if (guest.waiting) throw refuse("waiting");
    const version = await this.db.storyVersion.findFirst({
      where: { publishedFor: { id: gistId } },
    });
    if (!version) throw new NotFoundException();
    return {
      guest,
      gistId,
      ownerId: invitation.gist.ownerId,
      can: { react: reactions, comment: comments },
      watermark: watermark
        ? { name: guest.name, code: guestCode(guest.id) }
        : null,
      version: version.number,
      story: readStory(version.document),
    };
  }

  async arrive(token: unknown, session: unknown) {
    const { id, pinHash, approval, watermark } = await this.invitation(token);
    const guest = await this.session(id, session);
    return {
      needsPin: pinHash !== null && !guest,
      needsName: approval && !guest,
      watermark,
      state: !guest
        ? "new"
        : guest.removedAt
          ? "removed"
          : guest.waiting
            ? "waiting"
            : "in",
    };
  }

  async open(
    token: unknown,
    session: unknown,
    body: unknown,
    visitor: string | null = null,
  ) {
    const invitation = await this.invitation(token);
    const known = await this.session(invitation.id, session);
    if (known?.removedAt) throw refuse("removed");
    if (known?.waiting) throw refuse("waiting");
    const parsed = guestEntry.safeParse(body ?? { pin: null });
    const badPin =
      !parsed.success && parsed.error.issues.some((i) => i.path[0] === "pin");
    if (invitation.pinHash && (badPin || (parsed.success && !parsed.data.pin)))
      throw new UnauthorizedException();
    if (!parsed.success)
      throw new BadRequestException("Check the PIN and name.");
    const { pin, name } = parsed.data;
    // Asked for before the PIN, so a missing name never costs an attempt.
    if (invitation.approval && !name)
      throw new BadRequestException("Say who you are first.");
    if (invitation.pinHash && pin)
      await this.verifyPin(invitation.id, invitation.pinHash, pin);
    this.welcome(invitation.id, visitor);
    await this.makeRoom(invitation.id);
    const ticket = newToken();
    const expiresAt =
      invitation.expiresAt ?? new Date(Date.now() + sessionLife);
    await this.db.guestSession.create({
      data: {
        invitationId: invitation.id,
        tokenHash: hashToken(ticket),
        name,
        waiting: invitation.approval,
        expiresAt,
      },
    });
    this.live.ping(room.owner(invitation.gist.ownerId));
    if (invitation.approval)
      this.push.tell(
        [invitation.gist.ownerId],
        notes.waiting(invitation.gistId),
      );
    return { session: ticket, expiresAt };
  }

  /** Slow down anyone filling a link with made-up guests. */
  private welcome(link: string, visitor: string | null) {
    const { limiter } = this;
    const from = "arrive " + link + " " + visitor;
    // The visitor first, so one who is refused uses up nobody else's room.
    if (
      (visitor &&
        !(
          limiter.take(from, arrivals.visitor, arrivals.window) &&
          limiter.take(from + " day", arrivals.visitorDay, day)
        )) ||
      !limiter.take("arrive " + link, arrivals.link, arrivals.window)
    )
      throw tooFast();
  }

  /** At the limit, forget the oldest guest who never left anything behind. */
  private async makeRoom(invitationId: string) {
    const count = await this.db.guestSession.count({ where: { invitationId } });
    if (count < maxSessions) return;
    const idle = await this.db.guestSession.findFirst({
      where: {
        invitationId,
        // Forgetting a removed guest would let them back in.
        removedAt: null,
        userId: null,
        votes: { none: {} },
        reactions: { none: {} },
        comments: { none: {} },
      },
      orderBy: [{ waiting: "desc" }, { createdAt: "asc" }],
    });
    if (!idle) throw busy();
    await this.db.guestSession.deleteMany({ where: { id: idle.id } });
  }

  /**
   * Count the attempt before checking it, so parallel guesses cannot slip past
   * the limit. Every fifth miss locks the link: 15 minutes, then double each
   * time up to a day. The right PIN clears the count.
   */
  private async verifyPin(id: string, pinHash: string, attempt: string) {
    const claimed = await this.db.$executeRaw`
      UPDATE "allegedly"."Invitation" SET
        "failedPins" = "failedPins" + 1,
        "lockedUntil" = CASE WHEN ("failedPins" + 1) % 5 = 0
          THEN (now() AT TIME ZONE 'UTC') + LEAST(
            interval '15 minutes' * power(2, LEAST(("failedPins" + 1) / 5 - 1, 10)),
            interval '1 day')
          END
      WHERE id = ${id}::uuid
        AND ("lockedUntil" IS NULL OR "lockedUntil" <= (now() AT TIME ZONE 'UTC'))`;
    if (!claimed) throw busy();
    if (!(await checkPin(attempt, pinHash))) throw new UnauthorizedException();
    await this.db.invitation.update({
      where: { id },
      data: { failedPins: 0, lockedUntil: null },
    });
  }

  async story(token: unknown, session: unknown) {
    const visit = await this.enter(token, session);
    return {
      version: visit.version,
      document: visit.story,
      social: await this.social.view(visit),
      watermark: visit.watermark,
      resume:
        visit.story.slides[(stepOf(visit.story, visit.guest.slideKey) ?? 0) - 1]
          ?.id ?? null,
      kept: token instanceof Kept,
    };
  }

  /** The parts of a story that change while it is open. */
  async current(token: unknown, session: unknown) {
    const visit = await this.enter(token, session);
    return {
      version: visit.version,
      social: await this.social.view(visit),
      watermark: visit.watermark,
    };
  }

  /** Waiting guests only hear about their own place at the door. */
  async listen(token: unknown, session: unknown) {
    const { guest, invitation } = await this.known(token, session);
    return this.live.issue([
      room.guest(guest.id),
      room.door(invitation.id),
      ...(guest.waiting
        ? []
        : [room.link(invitation.id), room.gist(invitation.gistId)]),
    ]);
  }

  /** Put this story on the Desk of the person signed in. */
  async keep(token: unknown, session: unknown, subject: string) {
    const { guest, gistId } = await this.enter(token, session);
    await this.db.$transaction(async (tx) => {
      const user = await enrol(tx, subject);
      // One entry per story, even when two links lead to it.
      await tx.guestSession.updateMany({
        where: { userId: user.id, invitation: { gistId } },
        data: { userId: null, keptAt: null },
      });
      await tx.guestSession.update({
        where: { id: guest.id },
        data: { userId: user.id, keptAt: new Date() },
      });
    });
  }
  async progress(token: unknown, session: unknown, body: unknown) {
    return this.social.progress(await this.enter(token, session), body);
  }

  async media(token: unknown, session: unknown, assetId: string) {
    const { story } = await this.enter(token, session);
    if (!storyAssets(story).includes(assetId)) throw new NotFoundException();
    return this.receipts.open(assetId);
  }

  /**
   * Whoever holds the link can report, including a guest who was removed or
   * has no PIN. The creator is never told.
   *
   * Urgent reports are always filed, whatever others sent. Past the daily
   * number they stop sending an email each.
   */
  async report(token: unknown, body: unknown, visitor: string | null = null) {
    const parsed = reportInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Check the report.");
    const { gistId } =
      token instanceof Kept
        ? (await this.keptBy(token)).invitation
        : await this.invitation(token);
    const from = token instanceof Kept ? token.subject : visitor;
    if (
      from &&
      !this.limiter.take(
        "report " + gistId + " " + from,
        reportsPerVisitor,
        day,
      )
    )
      throw tooFast();
    const urgent = urgentReasons.includes(parsed.data.reason);
    return this.db.$transaction(async (tx) => {
      // Reports on one story take turns, so the limit cannot be outrun.
      await tx.$queryRaw`SELECT id FROM "allegedly"."Gist" WHERE id = ${gistId}::uuid FOR UPDATE`;
      const version = await tx.storyVersion.findFirst({
        where: { publishedFor: { id: gistId } },
        select: { number: true },
      });
      if (!version) throw new NotFoundException();
      const recent = await tx.report.count({
        where: {
          gistId,
          // Counted apart, so a pile of one never hides the other.
          urgent,
          // Creators file these, and must not use up the room for others.
          reason: { not: leakReason },
          createdAt: { gt: new Date(Date.now() - day) },
        },
      });
      const plenty = recent >= reportsPerDay;
      if (plenty && !urgent) throw busy();
      const { id } = await tx.report.create({
        data: {
          ...parsed.data,
          urgent,
          gistId,
          version: version.number,
        },
        select: { id: true },
      });
      return { id, email: !plenty };
    });
  }

  async vote(token: unknown, session: unknown, body: unknown) {
    return this.social.vote(await this.enter(token, session), body);
  }
  async react(token: unknown, session: unknown, body: unknown) {
    return this.social.react(await this.enter(token, session), body);
  }
  async comment(token: unknown, session: unknown, body: unknown) {
    return this.social.comment(await this.enter(token, session), body);
  }
  async removeComment(token: unknown, session: unknown, id: string) {
    return this.social.removeOwn(await this.enter(token, session), id);
  }
}

// Tokens arrive in headers because request paths end up in access logs.
const link = "x-invitation";
const guest = "x-guest-session";

/** A kept story names its ID instead of a link, and needs an account. */
@Injectable()
export class GuestGuard implements CanActivate {
  constructor(private readonly account: WorkOSGuard) {}
  async canActivate(ctx: ExecutionContext) {
    const { headers } = ctx.switchToHttp().getRequest<Request>();
    return uuid.safeParse(headers[link]).success
      ? this.account.canActivate(ctx)
      : true;
  }
}
const uuid = z.uuid();
type Request = AuthRequest & { headers: Record<string, string | undefined> };
/** The link token, or the kept story the guard has checked the account for. */
const Link = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const { headers, subject } = ctx.switchToHttp().getRequest<Request>();
  const named = headers[link];
  return subject && named && uuid.safeParse(named).success
    ? new Kept(named, subject)
    : named;
});

@UseGuards(GuestGuard)
@Controller("guest")
export class GuestController {
  constructor(private readonly guests: GuestService) {}
  @Get("invitation")
  @Header("Cache-Control", "no-store")
  arrive(@Link() token: unknown, @Headers(guest) session?: string) {
    return this.guests.arrive(token, session);
  }
  @Post("session")
  @Header("Cache-Control", "no-store")
  open(
    @Body() body: unknown,
    @Link() token: unknown,
    @Headers(guest) session: string | undefined,
    @Visitor() visitor: string | null,
  ) {
    return this.guests.open(token, session, body, visitor);
  }
  @Get("story")
  @Header("Cache-Control", "no-store")
  story(@Link() token: unknown, @Headers(guest) session?: string) {
    return this.guests.story(token, session);
  }
  // A stream, not a signed URL. A signed URL would keep working after the link
  // is turned off.
  @Get("media/:id")
  @Header("Cache-Control", "no-store")
  async media(
    @Param("id", ParseUUIDPipe) id: string,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    const { body, bytes, type } = await this.guests.media(token, session, id);
    return new StreamableFile(body, { type, length: bytes });
  }
  @Get("social")
  @Header("Cache-Control", "no-store")
  current(@Link() token: unknown, @Headers(guest) session?: string) {
    return this.guests.current(token, session);
  }
  @Post("live")
  @Header("Cache-Control", "no-store")
  listen(@Link() token: unknown, @Headers(guest) session?: string) {
    return this.guests.listen(token, session);
  }
  @Put("progress")
  progress(
    @Body() body: unknown,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.progress(token, session, body);
  }
  @UseGuards(WorkOSGuard)
  @Post("keep")
  keep(
    @Subject() subject: string,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.keep(token, session, subject);
  }
  @Post("report")
  @Header("Cache-Control", "no-store")
  report(
    @Body() body: unknown,
    @Link() token: unknown,
    @Visitor() visitor: string | null,
  ) {
    return this.guests.report(token, body, visitor);
  }
  @Put("vote")
  vote(
    @Body() body: unknown,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.vote(token, session, body);
  }
  @Put("reaction")
  react(
    @Body() body: unknown,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.react(token, session, body);
  }
  @Post("comments")
  comment(
    @Body() body: unknown,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.comment(token, session, body);
  }
  @Delete("comments/:id")
  removeComment(
    @Param("id", ParseUUIDPipe) id: string,
    @Link() token: unknown,
    @Headers(guest) session?: string,
  ) {
    return this.guests.removeComment(token, session, id);
  }
}
