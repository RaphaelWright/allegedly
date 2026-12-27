import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ReceiptController, ReceiptService } from "./receipts.js";
import { StoryController, StoryService } from "./stories.js";
import { WorkOSGuard } from "./auth.js";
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
    ReceiptController,
    StoryController,
  ],
  providers: [
    Database,
    WorkspaceService,
    WorkOSGuard,
    ReceiptService,
    StoryService,
  ],
})
class App {}
async function main() {
  const app = await NestFactory.create(App);
  app.setGlobalPrefix("v1");
  app.enableShutdownHooks();
  const spec = new DocumentBuilder()
    .setTitle("Allegedly")
    .setVersion("1")
    .addBearerAuth()
    .build();
  SwaggerModule.setup("v1/docs", app, SwaggerModule.createDocument(app, spec));
  await app.listen(Number(process.env.PORT || 3001));
}
void main();
