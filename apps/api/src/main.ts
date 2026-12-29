import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { WsAdapter } from "@nestjs/platform-ws";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AdminController, AdminService } from "./admin.js";
import { AccountController, AccountService } from "./account.js";
import { AvatarController, AvatarService } from "./avatar.js";
import { Limiter, RequestLimit } from "./limits.js";
import { LiveController, LiveGateway, LiveHub } from "./live.js";
import { ReceiptController, ReceiptService } from "./receipts.js";
import { StoryController, StoryService } from "./stories.js";
import { GuestController, GuestGuard, GuestService } from "./guests.js";
import { PushController, PushService } from "./push.js";
import { ResponseController, SocialService } from "./social.js";
import { BoardController, CaseController, CaseService } from "./cases.js";
import { InboxController, InboxService } from "./inbox.js";
import { SharedController, SharedService } from "./shared.js";
import { SharingController, SharingService } from "./sharing.js";
import { AdminGuard, WorkOSGuard } from "./auth.js";
import {
  Database,
  WorkspaceController,
  WorkspaceService,
} from "./workspace.js";

@Controller("health")
class Health {
  @Get() live() {
    return { status: "ok" };
  }
}
@Module({
  controllers: [
    Health,
    WorkspaceController,
    AccountController,
    AvatarController,
    ReceiptController,
    StoryController,
    SharingController,
    GuestController,
    ResponseController,
    InboxController,
    SharedController,
    CaseController,
    BoardController,
    LiveController,
    PushController,
    AdminController,
  ],
  providers: [
    Database,
    WorkspaceService,
    AccountService,
    AvatarService,
    WorkOSGuard,
    AdminGuard,
    AdminService,
    ReceiptService,
    StoryService,
    SharingService,
    GuestService,
    SocialService,
    InboxService,
    SharedService,
    CaseService,
    GuestGuard,
    LiveHub,
    PushService,
    LiveGateway,
    Limiter,
    { provide: APP_INTERCEPTOR, useClass: RequestLimit },
  ],
})
class App {}
async function main() {
  if (!process.env.WEB_KEY)
    console.warn("WEB_KEY is not set, so limits per visitor are off.");
  const app = await NestFactory.create<NestExpressApplication>(App);
  // The default of 100 kB is too small for a long edited story.
  app.useBodyParser("json", { limit: "1mb" });
  app.useWebSocketAdapter(new WsAdapter(app));
  app.setGlobalPrefix("v1");
  app.enableShutdownHooks();
  // A map of every route is for development only.
  if (process.env.NODE_ENV !== "production") {
    const spec = new DocumentBuilder()
      .setTitle("Allegedly")
      .setVersion("1")
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      "v1/docs",
      app,
      SwaggerModule.createDocument(app, spec),
    );
  }
  await app.listen(Number(process.env.PORT || 3001));
}
void main();
