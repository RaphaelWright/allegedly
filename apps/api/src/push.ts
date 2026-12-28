import {
  BadRequestException,
  type BeforeApplicationShutdown,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import type { PushDevice } from "@prisma/client";
import { pushGone, pushInput } from "@allegedly/contracts";
import { sendNotification, WebPushError } from "web-push";
import { AllowSuspended, Subject, WorkOSGuard } from "./auth.js";
import { Database, enrol } from "./workspace.js";

/**
 * What a notification says. Phones show these on a locked screen, so they
 * never hold a title, a name or anything someone wrote.
 */
export type Note = { title: string; body: string; url: string; tag: string };
export const notes = {
  comment: (gist: string): Note => ({
    title: "Unfortunately, there’s more.",
    body: "Someone commented on your gist.",
    url: "/desk/gists/" + gist + "/responses",
    tag: "gist:" + gist,
  }),
  vote: (gist: string): Note => ({
    title: "The girls have spoken.",
    body: "There’s a new vote on your gist.",
    url: "/desk/gists/" + gist + "/responses",
    tag: "gist:" + gist,
  }),
  waiting: (gist: string): Note => ({
    title: "Someone’s at the door.",
    body: "A friend is waiting to be let in.",
    url: "/desk/gists/" + gist + "/share",
    tag: "door:" + gist,
  }),
  /** Named by the session, which is how a kept story opens. */
  reply: (session: string): Note => ({
    title: "You’ve got an answer.",
    body: "Someone replied to your comment.",
    url: "/desk/shared/" + session,
    tag: "reply:" + session,
  }),
  message: (id: string): Note => ({
    title: "The squad is talking.",
    body: "There’s a new message on your case.",
    url: "/desk/cases/" + id,
    tag: "case:" + id,
  }),
  clue: (id: string): Note => ({
    title: "The plot thickens.",
    body: "There’s a new clue on your case.",
    url: "/desk/cases/" + id,
    tag: "case:" + id,
  }),
};

/**
 * The push services browsers use. We post to whatever address a browser hands
 * over, so any other host would let someone aim our server at it.
 */
const services = [
  "fcm.googleapis.com",
  "jmt17.google.com",
  "push.services.mozilla.com",
  "notify.windows.com",
  "push.apple.com",
];
const trusted = (endpoint: string) => {
  const { hostname, port, username, password } = new URL(endpoint);
  return (
    !port &&
    !username &&
    !password &&
    services.some((host) => hostname === host || hostname.endsWith("." + host))
  );
};
const devicesPerPerson = 10;
const dayInSeconds = 24 * 60 * 60;

@Injectable()
export class PushService implements BeforeApplicationShutdown {
  /** Per person and subject, what to say once the quiet minute is over. */
  private readonly held = new Map<
    string,
    { timer: NodeJS.Timeout; next?: Note }
  >();
  protected quiet = 60_000;
  constructor(private readonly db: Database) {}

  private get vapid() {
    const {
      VAPID_PUBLIC_KEY: publicKey,
      VAPID_PRIVATE_KEY: privateKey,
      VAPID_SUBJECT: subject,
    } = process.env;
    return publicKey && privateKey && subject
      ? { publicKey, privateKey, subject }
      : null;
  }
  key() {
    return { key: this.vapid?.publicKey ?? null };
  }

  /** A browser belongs to whoever used it last. */
  async add(subject: string, body: unknown) {
    const parsed = pushInput.safeParse(body);
    if (!parsed.success || !trusted(parsed.data.endpoint))
      throw new BadRequestException("That browser can’t be notified.");
    const { endpoint, keys } = parsed.data;
    await this.db.$transaction(async (tx) => {
      const { id: userId } = await enrol(tx, subject);
      const device = { ...keys, userId, seenAt: new Date() };
      await tx.pushDevice.upsert({
        where: { endpoint },
        create: { ...device, endpoint },
        update: device,
      });
      const extra = await tx.pushDevice.findMany({
        where: { userId },
        orderBy: [{ seenAt: "desc" }, { id: "asc" }],
        skip: devicesPerPerson,
        select: { id: true },
      });
      if (extra.length)
        await tx.pushDevice.deleteMany({
          where: { id: { in: extra.map(({ id }) => id) } },
        });
    });
    // So a browser can tell that its subscription used an older key.
    return this.key();
  }

  async forget(subject: string, body: unknown) {
    const parsed = pushGone.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Name the browser.");
    await this.db.pushDevice.deleteMany({
      where: { endpoint: parsed.data.endpoint, user: { subject } },
    });
  }

  /**
   * Notify people without making the caller wait. The first note goes at once.
   * More about the same thing within a minute become a single one after it, so
   * a busy story cannot flood a phone.
   *
   * Held in memory like LiveHub, so a second replica would keep its own count.
   */
  tell(people: string[], note: Note) {
    if (!this.vapid) return;
    for (const person of new Set(people)) {
      const key = person + " " + note.tag;
      const held = this.held.get(key);
      if (held) held.next = note;
      else {
        this.hold(key, person);
        void this.send(person, note);
      }
    }
  }
  private hold(key: string, person: string) {
    const timer = setTimeout(() => {
      const next = this.held.get(key)?.next;
      this.held.delete(key);
      if (!next) return;
      this.hold(key, person);
      void this.send(person, next);
    }, this.quiet);
    timer.unref();
    this.held.set(key, { timer });
  }
  beforeApplicationShutdown() {
    for (const { timer } of this.held.values()) clearTimeout(timer);
    this.held.clear();
  }

  private async send(userId: string, note: Note) {
    try {
      const devices = await this.db.pushDevice.findMany({
        where: { userId, user: { suspendedAt: null } },
      });
      await Promise.all(
        devices.map(async (device) => {
          try {
            await this.post(device, JSON.stringify(note));
          } catch (error) {
            const status =
              error instanceof WebPushError ? error.statusCode : null;
            // The browser unsubscribed, or was wiped.
            if (status === 404 || status === 410)
              await this.db.pushDevice.deleteMany({ where: { id: device.id } });
            // The error itself holds the browser's address, so leave it out.
            else console.error("A notification was not accepted", { status });
          }
        }),
      );
    } catch {
      console.error("Notifications could not be sent");
    }
  }

  /** Encrypted for one browser. The push service cannot read it. */
  protected async post(
    { endpoint, p256dh, auth }: PushDevice,
    payload: string,
  ) {
    await sendNotification(
      { endpoint, keys: { p256dh, auth } },
      payload,
      { vapidDetails: this.vapid!, TTL: dayInSeconds, timeout: 10_000 },
    );
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("push")
export class PushController {
  constructor(private readonly push: PushService) {}
  @Get() key() {
    return this.push.key();
  }
  @Post() @HttpCode(200) add(
    @Subject() subject: string,
    @Body() body: unknown,
  ) {
    return this.push.add(subject, body);
  }
  /** Suspended people sign out too. */
  @AllowSuspended() @Delete() @HttpCode(204) forget(
    @Subject() subject: string,
    @Body() body: unknown,
  ) {
    return this.push.forget(subject, body);
  }
}
