import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Header,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import sharp from "sharp";
import {
  receiptEdit,
  receiptInput,
  voice,
  type Area,
  type ReceiptEdit,
} from "@allegedly/contracts";
import { Line, Shelf } from "./limits.js";
import { sanitiseVoice } from "./voice.js";
import { WorkOSGuard, Subject } from "./auth.js";
import { Database, WorkspaceService } from "./workspace.js";

export async function sanitiseImage(bytes: Uint8Array, mime: string) {
  try {
    const image = sharp(bytes, {
      limitInputPixels: 24_000_000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (
      mime !== "image/" + meta.format ||
      !["jpeg", "png", "webp"].includes(meta.format) ||
      (meta.pages ?? 1) > 1
    )
      throw new Error();
    return await image
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new BadRequestException(
      "Choose a still JPEG, PNG or WebP image under 24 megapixels.",
    );
  }
}

/**
 * Burn covers into the pixels and drop everything outside the crop. Covers
 * round outwards and the crop rounds inwards, so no marked edge survives.
 */
export async function markImage(
  bytes: Uint8Array,
  { covers, crop }: Pick<ReceiptEdit, "covers" | "crop">,
) {
  const { width, height } = await sharp(bytes).metadata();
  const spill = 2;
  const box = (a: Area) => {
    const left = Math.max(0, Math.floor(a.x * width) - spill);
    const top = Math.max(0, Math.floor(a.y * height) - spill);
    return {
      left,
      top,
      width: Math.min(width, Math.ceil((a.x + a.width) * width) + spill) - left,
      height:
        Math.min(height, Math.ceil((a.y + a.height) * height) + spill) - top,
    };
  };
  // Raw pixels between the steps: sharp would otherwise crop before covering.
  const { data, info } = await sharp(bytes)
    .composite(
      covers.map(box).map(({ left, top, ...size }) => ({
        input: { create: { ...size, channels: 3, background: "#191719" } },
        left,
        top,
      })),
    )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const covered = sharp(data, { raw: info });
  if (crop) {
    const left = Math.min(width - 1, Math.ceil(crop.x * width - 0.001));
    const top = Math.min(height - 1, Math.ceil(crop.y * height - 0.001));
    const kept = {
      width: Math.floor((crop.x + crop.width) * width + 0.001) - left,
      height: Math.floor((crop.y + crop.height) * height + 0.001) - top,
    };
    if (kept.width < 16 || kept.height < 16)
      throw new BadRequestException("Keep a bigger part of the image.");
    covered.extract({ left, top, ...kept });
  }
  return covered.webp({ quality: 90 }).toBuffer({ resolveWithObject: true });
}

/** Images decode to far more memory than their file size. */
export const darkroom = new Line(4, 200);
/** Encoding runs on the thread that answers everyone, so one at a time. */
const studio = new Line(1, 20);
const thumbnails = new Shelf(32 * 1024 * 1024);
/** An upload address works for two minutes. This is well past that. */
const abandoned = 60 * 60_000;

/** What storage holds after processing, by the type that was uploaded. */
const filed = (mime: string) =>
  mime === voice.mime
    ? { kind: "voice" as const, type: "audio/mpeg", ending: ".mp3" }
    : { kind: "image" as const, type: "image/webp", ending: ".webp" };

/** Names the exact file. Changes whenever the image does. */
export const versionOf = (key: string) =>
  key.replace(/^receipts\//, "").replace(/\.\w+$/, "");

@Injectable()
export class ReceiptService {
  constructor(
    private readonly db: Database,
    private readonly users: WorkspaceService,
  ) {}
  private storage() {
    const {
      R2_ACCOUNT_ID: account,
      R2_ACCESS_KEY_ID: accessKeyId,
      R2_SECRET_ACCESS_KEY: secretAccessKey,
      R2_BUCKET: bucket,
    } = process.env;
    if (!account || !accessKeyId || !secretAccessKey || !bucket)
      throw new ServiceUnavailableException(
        "Private storage is awaiting configuration.",
      );
    return {
      bucket,
      client: new S3Client({
        region: "auto",
        endpoint: "https://" + account + ".r2.cloudflarestorage.com",
        credentials: { accessKeyId, secretAccessKey },
        requestChecksumCalculation: "WHEN_REQUIRED",
      }),
    };
  }
  private async owned(subject: string, id: string) {
    const asset = await this.db.asset.findFirst({
      where: { id, owner: { subject } },
    });
    if (!asset) throw new NotFoundException();
    return asset;
  }
  /** Delete one file. Deleting it twice is fine. Throws if storage refuses. */
  async erase(key: string) {
    const { client, bucket } = this.storage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
  async store(key: string, body: Uint8Array, type: string) {
    const { client, bucket } = this.storage();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: type,
        CacheControl: "private, no-store",
      }),
    );
  }
  /** Stream one file. Callers must authorise the viewer first. */
  async fetch(key: string) {
    const { client, bucket } = this.storage();
    const file = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    if (!(file.Body instanceof Readable)) throw new NotFoundException();
    return { body: file.Body, bytes: file.ContentLength };
  }
  /** Delete a replaced file, then forget it. Throws if storage refuses. */
  private async discard(id: string, staleKey: string) {
    await this.erase(staleKey);
    await this.db.asset.updateMany({
      where: { id, staleKey },
      data: { staleKey: null },
    });
  }
  /** Try again to delete files that storage refused to delete earlier. */
  private async sweep(subject: string) {
    const left = await this.db.asset.findMany({
      where: { owner: { subject }, staleKey: { not: null } },
      select: { id: true, staleKey: true },
    });
    for (const { id, staleKey } of left) await this.discard(id, staleKey!);
  }
  async list(subject: string) {
    this.sweep(subject).catch(() => {});
    const assets = await this.db.asset.findMany({
      where: { owner: { subject }, readyKey: { not: null } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        label: true,
        mime: true,
        bytes: true,
        createdAt: true,
      },
    });
    return assets.map(({ mime, ...asset }) => ({
      ...asset,
      kind: filed(mime).kind,
    }));
  }
  async reserve(subject: string, body: unknown) {
    const parsed = receiptInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        "Select a supported image or voice note up to 8 MiB.",
      );
    const { client, bucket } = this.storage();
    const owner = await this.users.user(subject);
    const id = randomUUID();
    const url = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: "incoming/" + id,
        ContentType: parsed.data.mime,
        ContentLength: parsed.data.bytes,
      }),
      {
        expiresIn: 120,
        signableHeaders: new Set(["content-length", "content-type"]),
      },
    );
    await this.abandon(owner.id);
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${owner.id}::uuid FOR UPDATE`;
      const totals = await tx.asset.aggregate({
        where: { ownerId: owner.id },
        _sum: { bytes: true },
        _count: true,
      });
      if (
        totals._count >= 500 ||
        (totals._sum.bytes ?? 0) + parsed.data.bytes > 128 * 1024 * 1024
      )
        throw new ConflictException("Your receipt vault is full.");
      await tx.asset.create({
        data: { id, ownerId: owner.id, ...parsed.data },
      });
    });
    return { id, url };
  }
  /**
   * Give up on uploads that were never finished, one person's or everyone's.
   * The original may have arrived with its hidden details, so it goes on the
   * list that is retried until storage deletes it.
   */
  async abandon(ownerId?: string) {
    const rows = await this.db.asset.findMany({
      where: {
        ownerId,
        readyKey: null,
        createdAt: { lt: new Date(Date.now() - abandoned) },
      },
      select: { id: true },
      take: 1000,
    });
    if (!rows.length) return;
    const ids = rows.map(({ id }) => id);
    const keys = ids.map((id) => "incoming/" + id);
    await this.db.$transaction([
      this.db.leftover.createMany({
        data: keys.map((key) => ({ key, after: new Date() })),
        skipDuplicates: true,
      }),
      this.db.asset.deleteMany({ where: { id: { in: ids }, readyKey: null } }),
    ]);
    // Now if possible. AccountService tries the rest again.
    if (ownerId)
      for (const key of keys)
        await this.erase(key).then(
          () => this.db.leftover.deleteMany({ where: { key } }),
          () => {},
        );
  }
  async finish(subject: string, id: string) {
    const asset = await this.owned(subject, id);
    if (asset.readyKey) return { id };
    const line = asset.mime === voice.mime ? studio : darkroom;
    try {
      return await line.run(() => this.process(subject, id));
    } catch (error) {
      // A refused original must not stay behind. If storage will not delete
      // it now, abandon() does later.
      if (error instanceof BadRequestException)
        await this.erase("incoming/" + id).catch(() => {});
      throw error;
    }
  }
  private async process(subject: string, id: string) {
    // Again, because it may have been filed while this one waited.
    const asset = await this.owned(subject, id);
    if (asset.readyKey) return { id };
    const { client, bucket } = this.storage();
    const source = await client
      .send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: "incoming/" + id,
          Range: "bytes=0-" + asset.bytes,
        }),
      )
      .catch((error: unknown) => {
        if (error instanceof NoSuchKey)
          throw new BadRequestException("The upload has not arrived.");
        throw error;
      });
    if (!source.Body || source.ContentLength !== asset.bytes) {
      if (source.Body instanceof Readable) source.Body.destroy();
      throw new BadRequestException(
        "Upload size does not match the reservation.",
      );
    }
    const { type, ending } = filed(asset.mime);
    const bytes = await source.Body.transformToByteArray();
    const clean =
      asset.mime === voice.mime
        ? await sanitiseVoice(bytes)
        : await sanitiseImage(bytes, asset.mime);
    if (clean.length > 8 * 1024 * 1024)
      throw new BadRequestException(
        "The processed file exceeds the size limit.",
      );
    const key = "receipts/" + randomUUID() + ending;
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: clean,
        ContentType: type,
        CacheControl: "private, no-store",
      }),
    );
    try {
      const saved = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${asset.ownerId}::uuid FOR UPDATE`;
        const total = await tx.asset.aggregate({
          where: { ownerId: asset.ownerId },
          _sum: { bytes: true },
        });
        if (
          (total._sum.bytes ?? 0) - asset.bytes + clean.length >
          128 * 1024 * 1024
        )
          throw new ConflictException("Your receipt vault is full.");
        return tx.asset.updateMany({
          where: { id, ownerId: asset.ownerId, readyKey: null },
          data: { readyKey: key, bytes: clean.length },
        });
      });
      if (!saved.count) {
        await client.send(
          new DeleteObjectCommand({ Bucket: bucket, Key: key }),
        );
        await this.owned(subject, id);
      }
    } catch (error) {
      // A database connection can fail after commit. Check before discarding the file.
      const linked = await this.db.asset.findUnique({
        where: { readyKey: key },
      });
      if (!linked)
        await client.send(
          new DeleteObjectCommand({ Bucket: bucket, Key: key }),
        );
      throw error;
    }
    await client.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: "incoming/" + id }),
    );
    return { id };
  }
  async read(subject: string, id: string) {
    const asset = await this.owned(subject, id);
    if (!asset.readyKey) throw new NotFoundException();
    const { client, bucket } = this.storage();
    return {
      url: await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucket, Key: asset.readyKey }),
        { expiresIn: 60 },
      ),
      version: versionOf(asset.readyKey),
    };
  }
  /**
   * Cover or crop a receipt for good. Every gist and published story reads
   * the image through this row, so all of them change at once.
   */
  async edit(subject: string, id: string, body: unknown) {
    const parsed = receiptEdit.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Mark what to cover or crop first.");
    const asset = await this.owned(subject, id);
    const old = asset.readyKey;
    if (!old) throw new NotFoundException();
    if (filed(asset.mime).kind !== "image")
      throw new BadRequestException("Only images can be cropped or covered.");
    const changed = new ConflictException(
      "This receipt has changed. Mark it again.",
    );
    if (versionOf(old) !== parsed.data.version) throw changed;
    // Only one replaced file is tracked, so finish the last one first.
    if (asset.staleKey) await this.discard(id, asset.staleKey);
    const { client, bucket } = this.storage();
    const { data, info } = await darkroom.run(async () => {
      const source = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: old }),
      );
      if (!source.Body) throw new NotFoundException();
      return markImage(await source.Body.transformToByteArray(), parsed.data);
    });
    const key = "receipts/" + randomUUID() + ".webp";
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: data,
        ContentType: "image/webp",
        CacheControl: "private, no-store",
      }),
    );
    try {
      const saved = await this.db.asset.updateMany({
        where: { id, readyKey: old, staleKey: null },
        data: { readyKey: key, staleKey: old, bytes: data.length },
      });
      if (!saved.count) throw changed;
    } catch (error) {
      // A database connection can fail after commit. Check before discarding the file.
      const linked = await this.db.asset.findUnique({
        where: { readyKey: key },
      });
      if (!linked)
        await client.send(
          new DeleteObjectCommand({ Bucket: bucket, Key: key }),
        );
      throw error;
    }
    const originalDeleted = await this.discard(id, old).then(
      () => true,
      () => false,
    );
    return { width: info.width, height: info.height, originalDeleted };
  }
  /** Stream a filed image or voice note. Callers must authorise the viewer first. */
  async open(id: string) {
    const asset = await this.db.asset.findUnique({ where: { id } });
    if (!asset?.readyKey) throw new NotFoundException();
    return {
      ...(await this.fetch(asset.readyKey)),
      type: filed(asset.mime).type,
    };
  }
  /** The owner’s own thumbnail, for choosing a picture by sight. */
  async small(subject: string, id: string) {
    await this.owned(subject, id);
    return this.thumbnail(id);
  }
  /** A small still of an image, for boards that show many at once. */
  async thumbnail(id: string) {
    // Looked up every time, so a deleted or covered image is never served.
    const asset = await this.db.asset.findUnique({ where: { id } });
    const key = asset?.readyKey;
    if (!key || filed(asset.mime).kind !== "image")
      throw new NotFoundException();
    const small =
      thumbnails.get(key) ??
      (await darkroom.run(async () => {
        // Someone ahead in the line may have made it.
        const made = thumbnails.get(key);
        if (made) return made;
        const { body } = await this.fetch(key);
        const chunks: Buffer[] = [];
        for await (const chunk of body) chunks.push(chunk as Buffer);
        const still = await sharp(Buffer.concat(chunks))
          .resize({ width: 480, height: 480, fit: "inside" })
          .webp({ quality: 75 })
          .toBuffer();
        thumbnails.put(key, still);
        return still;
      }));
    return {
      body: Readable.from([small]),
      bytes: small.length,
      type: filed(asset.mime).type,
    };
  }
  /**
   * File a separate copy in someone else's vault. Callers must check that both
   * people agreed to share it.
   */
  async copy(ownerId: string, id: string) {
    const gone = new ConflictException("A file changed. Try again.");
    const source = await this.db.asset.findUnique({ where: { id } });
    if (!source?.readyKey) throw gone;
    const { client, bucket } = this.storage();
    const key =
      "receipts/" + randomUUID() + source.readyKey.replace(/^.*(?=\.)/, "");
    await client.send(
      new CopyObjectCommand({
        Bucket: bucket,
        Key: key,
        CopySource: bucket + "/" + source.readyKey,
      }),
    );
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${ownerId}::uuid FOR UPDATE`;
        // Covered or deleted since the copy began, so the copy must not stay.
        const [same] = await tx.$queryRaw<{ readyKey: string | null }[]>`
          SELECT "readyKey" FROM "allegedly"."Asset" WHERE id = ${id}::uuid FOR SHARE`;
        if (same?.readyKey !== source.readyKey) throw gone;
        const totals = await tx.asset.aggregate({
          where: { ownerId },
          _sum: { bytes: true },
          _count: true,
        });
        if (
          totals._count >= 500 ||
          (totals._sum.bytes ?? 0) + source.bytes > 128 * 1024 * 1024
        )
          throw new ConflictException("Your receipt vault is full.");
        const { label, mime, bytes } = source;
        const copy = await tx.asset.create({
          data: { ownerId, label, mime, bytes, readyKey: key },
          select: { id: true },
        });
        return copy.id;
      });
    } catch (error) {
      // A database connection can fail after commit. Check before discarding the file.
      const linked = await this.db.asset.findUnique({
        where: { readyKey: key },
      });
      if (!linked) await this.erase(key);
      throw error;
    }
  }
  async remove(subject: string, id: string) {
    const { client, bucket } = this.storage();
    await this.db.$transaction(
      async (tx) => {
        // The row lock makes new story references wait for this deletion.
        await tx.$queryRaw`SELECT id FROM "allegedly"."Asset" WHERE id = ${id}::uuid FOR UPDATE`;
        const asset = await tx.asset.findFirst({
          where: { id, owner: { subject } },
          include: { _count: { select: { references: true } } },
        });
        if (!asset) throw new NotFoundException();
        if (asset._count.references)
          throw new ConflictException("This receipt is used in a gist.");
        for (const Key of [asset.readyKey, asset.staleKey, "incoming/" + id])
          if (Key)
            await client.send(new DeleteObjectCommand({ Bucket: bucket, Key }));
        await tx.asset.delete({ where: { id } });
      },
      { timeout: 20000 },
    );
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("receipts")
export class ReceiptController {
  constructor(private readonly receipts: ReceiptService) {}
  @Get() list(@Subject() subject: string) {
    return this.receipts.list(subject);
  }
  @Post() reserve(@Subject() subject: string, @Body() body: unknown) {
    return this.receipts.reserve(subject, body);
  }
  @Post(":id/finish") finish(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.receipts.finish(subject, id);
  }
  @Get(":id/access") read(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.receipts.read(subject, id);
  }
  @Get(":id/small")
  @Header("Cache-Control", "no-store")
  async small(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const { body, bytes, type } = await this.receipts.small(subject, id);
    return new StreamableFile(body, { type, length: bytes });
  }
  @Post(":id/edit") edit(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.receipts.edit(subject, id, body);
  }
  @Delete(":id") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.receipts.remove(subject, id);
  }
}
