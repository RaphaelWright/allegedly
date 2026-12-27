import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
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
import { receiptInput } from "@allegedly/contracts";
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
  list(subject: string) {
    return this.db.asset.findMany({
      where: { owner: { subject }, readyKey: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { id: true, label: true, bytes: true, createdAt: true },
    });
  }
  async reserve(subject: string, body: unknown) {
    const parsed = receiptInput.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Select a supported image up to 8 MiB.");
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
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "allegedly"."User" WHERE id = ${owner.id}::uuid FOR UPDATE`;
      await tx.asset.deleteMany({
        where: {
          ownerId: owner.id,
          readyKey: null,
          createdAt: { lt: new Date(Date.now() - 3600000) },
        },
      });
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
  async finish(subject: string, id: string) {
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
    const clean = await sanitiseImage(
      await source.Body.transformToByteArray(),
      asset.mime,
    );
    if (clean.length > 8 * 1024 * 1024)
      throw new BadRequestException(
        "The processed image exceeds the size limit.",
      );
    const key = "receipts/" + randomUUID() + ".webp";
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: clean,
        ContentType: "image/webp",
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
    };
  }
  /** Stream a filed image. Callers must authorise the viewer first. */
  async open(id: string) {
    const asset = await this.db.asset.findUnique({ where: { id } });
    if (!asset?.readyKey) throw new NotFoundException();
    const { client, bucket } = this.storage();
    const file = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: asset.readyKey }),
    );
    if (!(file.Body instanceof Readable)) throw new NotFoundException();
    return { body: file.Body, bytes: file.ContentLength };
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
        for (const Key of [asset.readyKey, "incoming/" + id])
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
  @Delete(":id") remove(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.receipts.remove(subject, id);
  }
}
