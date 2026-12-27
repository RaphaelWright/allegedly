import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { Database } from "./database.js";

export type AuthRequest = {
  headers: { authorization?: string };
  subject?: string;
};
export const Subject = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().subject,
);

const allowSuspended = "allow-suspended";
/** For the few routes a suspended person may still use. */
export const AllowSuspended = () => SetMetadata(allowSuspended, true);

/** WorkOS user IDs that may use /v1/admin, from ADMIN_SUBJECTS. */
export const isAdmin = (subject: string) =>
  (process.env.ADMIN_SUBJECTS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .includes(subject);

@Injectable()
export class WorkOSGuard implements CanActivate {
  private readonly client = process.env.WORKOS_CLIENT_ID;
  private readonly keys = createRemoteJWKSet(
    new URL("https://api.workos.com/sso/jwks/" + this.client),
  );

  constructor(
    private readonly db: Database,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    await this.identify(ctx);
    if (
      this.reflector.getAllAndOverride(allowSuspended, [
        ctx.getHandler(),
        ctx.getClass(),
      ])
    )
      return true;
    const { subject } = ctx.switchToHttp().getRequest<AuthRequest>();
    const user = await this.db.user.findUnique({
      where: { subject },
      select: { suspendedAt: true },
    });
    if (user?.suspendedAt)
      throw new ForbiddenException({ statusCode: 403, reason: "suspended" });
    return true;
  }

  private async identify(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer ([^ ]+)$/.exec(request.headers.authorization ?? "");
    if (!match || !this.client) throw new UnauthorizedException();
    try {
      const { payload } = await jwtVerify(match[1], this.keys, {
        algorithms: ["RS256"],
        issuer:
          process.env.WORKOS_ISSUER ||
          "https://api.workos.com/user_management/" + this.client,
        requiredClaims: ["sub", "exp", "sid", "client_id"],
      });
      if (
        !payload.sub?.startsWith("user_") ||
        payload.client_id !== this.client
      )
        throw new UnauthorizedException();
      request.subject = payload.sub;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

/** Use after WorkOSGuard. Nobody is an admin until ADMIN_SUBJECTS names them. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const { subject } = ctx.switchToHttp().getRequest<AuthRequest>();
    if (!subject || !isAdmin(subject))
      throw new ForbiddenException({ statusCode: 403, reason: "not-admin" });
    return true;
  }
}
