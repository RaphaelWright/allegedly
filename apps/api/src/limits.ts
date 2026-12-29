import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import {
  type CallHandler,
  createParamDecorator,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  type NestInterceptor,
  ServiceUnavailableException,
} from "@nestjs/common";

const minute = 60_000;
const maxCounters = 100_000;

/** Told apart from a locked PIN, which is a 429 without a reason. */
export const tooFast = () =>
  new HttpException(
    { statusCode: HttpStatus.TOO_MANY_REQUESTS, reason: "slow" },
    HttpStatus.TOO_MANY_REQUESTS,
  );

/**
 * Counts what one account, visitor or link did lately. Held in memory and
 * never written down, so it covers one API process, like LiveHub.
 */
@Injectable()
export class Limiter {
  private readonly counters = new Map<string, { used: number; until: number }>();

  /** Count one more. False once the most allowed in this window is used up. */
  take(key: string, most: number, window: number) {
    const now = Date.now();
    const found = this.counters.get(key);
    if (found && found.until > now) {
      if (found.used >= most) return false;
      found.used++;
      return true;
    }
    this.counters.delete(key);
    if (this.counters.size >= maxCounters) this.makeRoom(now);
    this.counters.set(key, { used: 1, until: now + window });
    return true;
  }

  private makeRoom(now: number) {
    for (const [key, { until }] of this.counters)
      if (until <= now) this.counters.delete(key);
    // Still full of live ones, so forget the oldest tenth.
    let extra = this.counters.size - maxCounters * 0.9;
    for (const key of this.counters.keys()) {
      if (extra-- <= 0) break;
      this.counters.delete(key);
    }
  }
}

type Incoming = {
  headers: Record<string, string | string[] | undefined>;
  subject?: string;
};
const digest = (text: string) => createHash("sha256").update(text).digest();

/** One home gets a whole /64 of IPv6 addresses, so count those as one. */
function network(address: string) {
  if (isIP(address) !== 6) return address;
  // An IPv4 address in IPv6 clothing.
  const four = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (four) return four[1];
  const [head, tail = ""] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = address.includes("::") ? 8 - left.length - right.length : 0;
  return [...left, ...Array<string>(Math.max(0, zeros)).fill("0"), ...right]
    .slice(0, 4)
    .map((part) => parseInt(part, 16).toString(16))
    .join(":");
}

/**
 * Where a request comes from. Most arrive through the web app, which proves
 * itself with WEB_KEY and passes the visitor's address on. Anyone else is
 * calling the API directly, and Railway says where from.
 *
 * Null without WEB_KEY: every visitor would then look like the web app, and
 * share one limit.
 */
export function visitorOf({ headers }: Incoming) {
  const key = process.env.WEB_KEY;
  if (!key) return null;
  const given = headers["x-web-key"];
  const web =
    typeof given === "string" && timingSafeEqual(digest(given), digest(key));
  const address = headers[web ? "x-visitor" : "x-real-ip"];
  return typeof address === "string" && isIP(address) ? network(address) : null;
}
export const Visitor = createParamDecorator((_: unknown, ctx: ExecutionContext) =>
  visitorOf(ctx.switchToHttp().getRequest<Incoming>()),
);

/** Generous, because a full case board loads a hundred pictures at once. */
const perAccount = 600;
/** Higher still, because phone networks put many people behind one address. */
const perVisitor = 1200;

/** Runs after the guards, so an account is only named once it is proven. */
@Injectable()
export class RequestLimit implements NestInterceptor {
  constructor(private readonly limiter: Limiter) {}
  intercept(ctx: ExecutionContext, next: CallHandler) {
    if (ctx.getType() === "http") {
      const request = ctx.switchToHttp().getRequest<Incoming>();
      const visitor = request.subject ? null : visitorOf(request);
      if (
        request.subject
          ? !this.limiter.take("account " + request.subject, perAccount, minute)
          : visitor &&
            !this.limiter.take("visitor " + visitor, perVisitor, minute)
      )
        throw tooFast();
    }
    return next.handle();
  }
}

/** Lets a few heavy jobs run at once and makes the rest wait their turn. */
export class Line {
  private running = 0;
  private readonly waiting: (() => void)[] = [];
  constructor(
    private readonly atOnce: number,
    private readonly longest: number,
  ) {}
  async run<T>(job: () => Promise<T>) {
    if (this.running < this.atOnce) this.running++;
    else {
      if (this.waiting.length >= this.longest)
        throw new ServiceUnavailableException("Too busy. Try again soon.");
      // Whoever finishes hands over their place, so the count stays right.
      await new Promise<void>((turn) => this.waiting.push(turn));
    }
    try {
      return await job();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}

/** Finished small files, newest use last. Keys must name one exact file. */
export class Shelf {
  private readonly files = new Map<string, Buffer>();
  private bytes = 0;
  constructor(private readonly most: number) {}
  get(key: string) {
    const file = this.files.get(key);
    if (file) {
      this.files.delete(key);
      this.files.set(key, file);
    }
    return file;
  }
  put(key: string, file: Buffer) {
    if (file.length > this.most || this.files.has(key)) return;
    this.files.set(key, file);
    this.bytes += file.length;
    for (const [old, { length }] of this.files) {
      if (this.bytes <= this.most) break;
      this.files.delete(old);
      this.bytes -= length;
    }
  }
}
