import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify } from "jose";

export type AuthRequest = {
  headers: { authorization?: string };
  subject?: string;
};
export const Subject = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().subject,
);

@Injectable()
export class WorkOSGuard implements CanActivate {
  private readonly client = process.env.WORKOS_CLIENT_ID;
  private readonly keys = createRemoteJWKSet(
    new URL("https://api.workos.com/sso/jwks/" + this.client),
  );

  async canActivate(ctx: ExecutionContext) {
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
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
