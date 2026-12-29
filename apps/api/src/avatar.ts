import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  GoneException,
  Header,
  HttpCode,
  Injectable,
  NotFoundException,
  Put,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { avatarInput } from "@allegedly/contracts";
import { AccountService } from "./account.js";
import { Subject, WorkOSGuard } from "./auth.js";
import { darkroom, ReceiptService, sanitiseImage } from "./receipts.js";
import { avatarVersion, Database, WorkspaceService } from "./workspace.js";

const side = 480;

/** One profile picture per account. Only its owner can load it. */
@Injectable()
export class AvatarService {
  constructor(
    private readonly db: Database,
    private readonly users: WorkspaceService,
    private readonly files: ReceiptService,
    private readonly accounts: AccountService,
  ) {}
  async read(subject: string) {
    const user = await this.db.user.findUnique({
      where: { subject },
      select: { avatarKey: true },
    });
    if (!user?.avatarKey) throw new NotFoundException();
    return this.files.fetch(user.avatarKey);
  }
  async save(subject: string, body: unknown) {
    const parsed = avatarInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Choose a JPEG, PNG or WebP image.");
    const { image, mime } = parsed.data;
    const square = await darkroom.run(async () =>
      sharp(await sanitiseImage(Buffer.from(image, "base64"), mime))
        .resize({ width: side, height: side, fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer(),
    );
    await this.users.user(subject);
    const key = "avatars/" + randomUUID() + ".webp";
    await this.files.store(key, square, "image/webp");
    try {
      await this.swap(subject, key);
    } catch (error) {
      // A connection can fail after commit. Check before discarding the file.
      const linked = await this.db.user.findFirst({
        where: { subject, avatarKey: key },
        select: { id: true },
      });
      if (!linked) await this.files.erase(key).catch(() => {});
      throw error;
    }
    return { avatar: avatarVersion(key) };
  }
  async remove(subject: string) {
    await this.swap(subject, null);
  }
  /** The old file goes on the list that is retried until storage deletes it. */
  private async swap(subject: string, key: string | null) {
    const replaced = await this.db.$transaction(async (tx) => {
      const [user] = await tx.$queryRaw<
        { id: string; avatarKey: string | null }[]
      >`
        SELECT id, "avatarKey" FROM "allegedly"."User" WHERE subject = ${subject} FOR UPDATE`;
      if (!user) throw new GoneException("This account was deleted.");
      await tx.user.update({
        where: { id: user.id },
        data: { avatarKey: key },
        select: { id: true },
      });
      if (!user.avatarKey) return false;
      await tx.leftover.create({
        data: { key: user.avatarKey, after: new Date() },
      });
      return true;
    });
    if (replaced) await this.accounts.tidy();
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("me/avatar")
export class AvatarController {
  constructor(private readonly avatars: AvatarService) {}
  @Get() @Header("Cache-Control", "no-store") async read(
    @Subject() subject: string,
  ) {
    const { body, bytes } = await this.avatars.read(subject);
    return new StreamableFile(body, { type: "image/webp", length: bytes });
  }
  @Put() save(@Subject() subject: string, @Body() body: unknown) {
    return this.avatars.save(subject, body);
  }
  @Delete() @HttpCode(204) remove(@Subject() subject: string) {
    return this.avatars.remove(subject);
  }
}
