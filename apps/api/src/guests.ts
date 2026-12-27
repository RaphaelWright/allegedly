import {
  Body,
  Controller,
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
  StreamableFile,
  UnauthorizedException,
} from "@nestjs/common";
import { pin, readStory, secretToken, storyAssets } from "@allegedly/contracts";
import { z } from "zod";
import { ReceiptService } from "./receipts.js";
import { checkPin, hashToken, newToken } from "./secrets.js";
import { Database } from "./workspace.js";

const sessionLife = 12 * 60 * 60 * 1000;
const maxSessions = 500;
const pinInput = z.strictObject({ pin: pin.nullable() });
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
  ) {}

  /** The same answer for unknown, expired, turned-off and unpublished links. */
  private async invitation(token: unknown) {
    const parsed = secretToken.safeParse(token);
    if (!parsed.success) throw new NotFoundException();
    const found = await this.db.invitation.findFirst({
      where: {
        tokenHash: hashToken(parsed.data),
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        gist: { publishedId: { not: null } },
      },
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

  private async published(token: unknown, session: unknown) {
    const { id } = await this.invitation(token);
    if (!(await this.session(id, session))) throw new UnauthorizedException();
    const version = await this.db.storyVersion.findFirst({
      where: { publishedFor: { invitations: { some: { id } } } },
    });
    if (!version) throw new NotFoundException();
    return readStory(version.document);
  }

  async arrive(token: unknown, session: unknown) {
    const { id, pinHash } = await this.invitation(token);
    return {
      needsPin: pinHash !== null && !(await this.session(id, session)),
    };
  }

  async open(token: unknown, body: unknown) {
    const invitation = await this.invitation(token);
    if (invitation.pinHash) {
      const parsed = pinInput.safeParse(body);
      if (!parsed.success || !parsed.data.pin)
        throw new UnauthorizedException();
      await this.verifyPin(invitation.id, invitation.pinHash, parsed.data.pin);
    }
    const now = new Date();
    await this.db.guestSession.deleteMany({
      where: { invitationId: invitation.id, expiresAt: { lte: now } },
    });
    const live = await this.db.guestSession.count({
      where: { invitationId: invitation.id },
    });
    if (live >= maxSessions) throw busy();
    const session = newToken();
    const expiresAt = new Date(
      Math.min(
        now.getTime() + sessionLife,
        invitation.expiresAt?.getTime() ?? Infinity,
      ),
    );
    await this.db.guestSession.create({
      data: {
        invitationId: invitation.id,
        tokenHash: hashToken(session),
        expiresAt,
      },
    });
    return { session, expiresAt };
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

  story(token: unknown, session: unknown) {
    return this.published(token, session);
  }

  async image(token: unknown, session: unknown, assetId: string) {
    const story = await this.published(token, session);
    if (!storyAssets(story).includes(assetId)) throw new NotFoundException();
    return this.receipts.open(assetId);
  }
}

// Tokens arrive in headers because request paths end up in access logs.
const link = "x-invitation";
const guest = "x-guest-session";

@Controller("guest")
export class GuestController {
  constructor(private readonly guests: GuestService) {}
  @Get("invitation")
  @Header("Cache-Control", "no-store")
  arrive(@Headers(link) token?: string, @Headers(guest) session?: string) {
    return this.guests.arrive(token, session);
  }
  @Post("session")
  @Header("Cache-Control", "no-store")
  open(@Body() body: unknown, @Headers(link) token?: string) {
    return this.guests.open(token, body);
  }
  @Get("story")
  @Header("Cache-Control", "no-store")
  story(@Headers(link) token?: string, @Headers(guest) session?: string) {
    return this.guests.story(token, session);
  }
  // A stream, not a signed URL. A signed URL would keep working after the link
  // is turned off.
  @Get("images/:id")
  @Header("Cache-Control", "no-store")
  async image(
    @Param("id", ParseUUIDPipe) id: string,
    @Headers(link) token?: string,
    @Headers(guest) session?: string,
  ) {
    const { body, bytes } = await this.guests.image(token, session, id);
    return new StreamableFile(body, { type: "image/webp", length: bytes });
  }
}
