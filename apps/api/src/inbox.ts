import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Injectable,
  Put,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { Prisma } from "@prisma/client";
import { seenInput, type Inbox } from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { Database } from "./workspace.js";

type Row = Omit<Inbox["items"][number], "latest" | "at"> & {
  name: string | null;
  text: string | null;
  at: Date;
};

const shown = 50;
// Columns hold UTC without a zone, so convert before comparing.
const utc = (date: Date) =>
  Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;

/**
 * What is new on a creator's gists. Counted from the answers themselves, so a
 * deleted comment or a removed guest never leaves a stale notification.
 */
@Injectable()
export class InboxService {
  constructor(private readonly db: Database) {}

  async list(subject: string) {
    // Taken first. Anything that lands during the query stays unread.
    const asOf = new Date();
    // The creator's own replies have no session and are not news to them.
    const answers = (table: "Comment" | "PollVote" | "Reaction") => Prisma.sql`
      SELECT count(*) FILTER (WHERE a."createdAt" > g."seenAt")::int AS fresh,
        max(a."createdAt") AS last
      FROM "allegedly".${Prisma.raw('"' + table + '"')} a
      WHERE a."gistId" = g.id AND a."sessionId" IS NOT NULL`;
    const rows = await this.db.$queryRaw<Row[]>`
      SELECT g.id AS gist, g.title, c.fresh AS comments, v.fresh AS votes,
        r.fresh AS reactions, w.total AS waiting, n.name, n.text,
        GREATEST(c.last, v.last, r.last, w.last) AS at
      FROM "allegedly"."Gist" g
      JOIN "allegedly"."User" u ON u.id = g."ownerId"
      CROSS JOIN LATERAL (${answers("Comment")}) c
      CROSS JOIN LATERAL (${answers("PollVote")}) v
      CROSS JOIN LATERAL (${answers("Reaction")}) r
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS total, max(s."createdAt") AS last
        FROM "allegedly"."GuestSession" s
        JOIN "allegedly"."Invitation" i ON i.id = s."invitationId"
        WHERE i."gistId" = g.id AND s.waiting AND g."publishedId" IS NOT NULL
          AND g."removedAt" IS NULL
          AND i."revokedAt" IS NULL
          AND (i."expiresAt" IS NULL OR i."expiresAt" > ${utc(asOf)})
      ) w
      LEFT JOIN LATERAL (
        SELECT name, text FROM "allegedly"."Comment"
        WHERE "gistId" = g.id AND "sessionId" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 1
      ) n ON true
      WHERE u.subject = ${subject}
        AND GREATEST(c.last, v.last, r.last, w.last) IS NOT NULL
      ORDER BY (c.fresh + v.fresh + r.fresh + w.total > 0) DESC, at DESC, g.id
      LIMIT ${shown}`;
    return {
      asOf,
      items: rows.map(({ name, text, ...row }) => ({
        ...row,
        latest: name !== null && text !== null ? { name, text } : null,
      })),
    };
  }

  /** Mark one gist, or all of them, as read up to a moment. */
  async seen(subject: string, body: unknown) {
    const parsed = seenInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Check what was read.");
    const { gist, asOf } = parsed.data;
    const until = new Date(Math.min(Date.parse(asOf), Date.now()));
    // Raw, because Prisma would also bump updatedAt and reorder the Desk.
    await this.db.$executeRaw`
      UPDATE "allegedly"."Gist" g SET "seenAt" = ${utc(until)}
      FROM "allegedly"."User" u
      WHERE u.id = g."ownerId" AND u.subject = ${subject}
        AND g."seenAt" < ${utc(until)}
        ${gist ? Prisma.sql`AND g.id = ${gist}::uuid` : Prisma.empty}`;
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("inbox")
export class InboxController {
  constructor(private readonly inbox: InboxService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  list(@Subject() subject: string) {
    return this.inbox.list(subject);
  }
  @Put("seen") seen(@Subject() subject: string, @Body() body: unknown) {
    return this.inbox.seen(subject, body);
  }
}
