import {
  BadRequestException,
  type BeforeApplicationShutdown,
  Body,
  Controller,
  Get,
  GoneException,
  HttpCode,
  Injectable,
  NotFoundException,
  type OnApplicationBootstrap,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { closeAccountInput } from "@allegedly/contracts";
import { AllowSuspended, Subject, WorkOSGuard } from "./auth.js";
import { LiveHub, room } from "./live.js";
import { ReceiptService } from "./receipts.js";
import { hashToken } from "./secrets.js";
import { Database } from "./workspace.js";

type Row = { id: string };
type File = Row & { readyKey: string | null; staleKey: string | null };
/** Longer than an upload address works, so a late upload is caught too. */
const lateUpload = 5 * 60_000;
const retry = 10 * 60_000;
const daily = 24 * 60 * 60_000;

@Injectable()
export class AccountService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private timer?: NodeJS.Timeout;
  private round?: NodeJS.Timeout;
  constructor(
    private readonly db: Database,
    private readonly receipts: ReceiptService,
    private readonly live: LiveHub = new LiveHub(),
  ) {}

  onApplicationBootstrap() {
    void this.sweep();
    // Once a day is seldom enough to let Neon sleep.
    this.round = setInterval(() => void this.sweep(), daily);
    this.round.unref();
  }
  beforeApplicationShutdown() {
    clearInterval(this.round);
    clearTimeout(this.timer);
  }

  /**
   * Delete an account and everything it owns. Answers left on other people's
   * stories stay, without the account.
   */
  async close(subject: string, body: unknown) {
    const parsed = closeAccountInput.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Type your username.");
    const { over, changed } = await this.db.$transaction(
      async (tx) => {
        const [user] = await tx.$queryRaw<
          (Row & { username: string | null; avatarKey: string | null })[]
        >`
          SELECT id, username, "avatarKey" FROM "allegedly"."User" WHERE subject = ${subject} FOR UPDATE`;
        const subjectHash = hashToken(subject);
        if (!user) {
          if (await tx.closedAccount.findUnique({ where: { subjectHash } }))
            throw new GoneException("This account was deleted.");
          throw new NotFoundException();
        }
        if ((user.username ?? "") !== parsed.data.username)
          throw new BadRequestException("That is not your username.");
        // The same order as publishing: gists, then files.
        const gists = await tx.$queryRaw<Row[]>`
          SELECT id FROM "allegedly"."Gist" WHERE "ownerId" = ${user.id}::uuid ORDER BY id FOR UPDATE`;
        const files = await tx.$queryRaw<File[]>`
          SELECT id, "readyKey", "staleKey" FROM "allegedly"."Asset" WHERE "ownerId" = ${user.id}::uuid ORDER BY id FOR UPDATE`;
        const links = await tx.invitation.findMany({
          where: { gist: { ownerId: user.id } },
          select: { id: true },
        });
        const cases = await tx.caseMember.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            caseId: true,
            case: { select: { ownerId: true } },
          },
        });
        // Remembered before the rows go, or storage would keep them for ever.
        const now = Date.now();
        await tx.leftover.createMany({
          data: [
            ...(user.avatarKey
              ? [{ key: user.avatarKey, after: new Date(now) }]
              : []),
            ...files.flatMap(({ id, readyKey, staleKey }) => [
              ...[readyKey, staleKey].flatMap((key) =>
                key ? [{ key, after: new Date(now) }] : [],
              ),
              {
                key: "incoming/" + id,
                after: new Date(readyKey ? now : now + lateUpload),
              },
            ]),
          ],
          skipDuplicates: true,
        });
        await tx.closedAccount.create({ data: { subjectHash } });
        await tx.user.delete({ where: { id: user.id } });
        return {
          over: [
            ...gists.map(({ id }) => room.gist(id)),
            ...links.map(({ id }) => room.door(id)),
            ...cases.flatMap(({ id, caseId, case: file }) =>
              file.ownerId === user.id
                ? [room.case(caseId), room.viewers(caseId)]
                : [room.detective(id)],
            ),
            room.owner(user.id),
          ],
          // Boards of others, which just lost this person's clues.
          changed: cases.flatMap(({ caseId }) => [
            room.case(caseId),
            room.viewers(caseId),
          ]),
        };
      },
      { timeout: 20000 },
    );
    for (const name of over) this.live.end(name);
    this.live.ping(...changed);
    void this.tidy();
  }

  async standing(subject: string) {
    const user = await this.db.user.findUnique({
      where: { subject },
      select: { suspendedAt: true, suspendedReason: true, username: true },
    });
    const suspended = Boolean(user?.suspendedAt);
    return {
      suspended,
      message: suspended ? user!.suspendedReason : null,
      username: user?.username ?? null,
    };
  }

  /** Clear out unfinished uploads, also of people who never came back. */
  async sweep() {
    try {
      await this.receipts.abandon();
    } catch {
      console.error("Unfinished uploads could not be checked");
    }
    return this.tidy();
  }

  /** Delete files of closed accounts. Returns how many still wait. */
  async tidy() {
    clearTimeout(this.timer);
    let left = 1;
    try {
      const files = await this.db.leftover.findMany({
        orderBy: { after: "asc" },
      });
      left = 0;
      for (const { key, after } of files) {
        const gone = await this.receipts.erase(key).then(
          () => true,
          () => false,
        );
        if (gone && after.getTime() <= Date.now())
          await this.db.leftover.deleteMany({ where: { key } });
        else left++;
      }
    } catch {
      console.error("Files of closed accounts could not be checked");
    }
    // Only while something waits. A steady timer would keep Neon awake.
    if (left) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => void this.tidy(), retry);
      this.timer.unref();
    }
    return left;
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("me")
export class AccountController {
  constructor(private readonly accounts: AccountService) {}
  /** Suspended people can still see why, and still delete their account. */
  @AllowSuspended() @Get("standing") standing(@Subject() subject: string) {
    return this.accounts.standing(subject);
  }
  @AllowSuspended() @Post("close") @HttpCode(204) close(
    @Subject() subject: string,
    @Body() body: unknown,
  ) {
    return this.accounts.close(subject, body);
  }
}
