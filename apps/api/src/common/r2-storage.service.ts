import { randomUUID } from "node:crypto";
import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { S3Client, PutObjectCommand, HeadBucketCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "../config/env";

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

function hasAvifBrand(buffer: Buffer): boolean {
  if (buffer.length < 16) return false;
  if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const headerSlice = buffer.subarray(8, Math.min(buffer.length, 32)).toString("ascii");
  return headerSlice.includes("avif") || headerSlice.includes("avis");
}

@Injectable()
export class R2StorageService {
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;
  private readonly maxBytes: number;

  constructor() {
    const env = getEnv();
    this.bucket = env.R2_BUCKET_NAME;
    this.publicBaseUrl = env.R2_PUBLIC_BASE_URL.replace(/\/$/, "");
    this.maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;

    const endpoint =
      env.R2_ENDPOINT ||
      (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : "");

    if (endpoint && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY) {
      this.client = new S3Client({
        region: "auto",
        endpoint,
        credentials: {
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        },
      });
    } else {
      this.client = null;
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  validateImageBuffer(buffer: Buffer, mimeType: string): string {
    const ext = ALLOWED_IMAGE_MIMES[mimeType];
    if (!ext) {
      throw new BadRequestException("Only JPEG, PNG, WEBP, or AVIF images are permitted.");
    }
    if (buffer.length > this.maxBytes) {
      throw new BadRequestException(`Image exceeds ${Math.round(this.maxBytes / (1024 * 1024))}MB limit.`);
    }
    const valid =
      (mimeType === "image/jpeg" && buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
      (mimeType === "image/png" && buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
      (mimeType === "image/webp" && buffer.length > 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") ||
      (mimeType === "image/avif" && hasAvifBrand(buffer));

    if (!valid) {
      throw new BadRequestException("File signature does not match declared image MIME type.");
    }
    return ext;
  }

  buildTenantObjectKey(workspaceId: string, storeId: string, folder: string, ext: string): string {
    const safeFolder = folder.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "media";
    return `workspaces/${workspaceId}/stores/${storeId}/${safeFolder}/${Date.now()}-${randomUUID()}${ext}`;
  }

  async uploadImage(params: {
    workspaceId: string;
    storeId: string;
    folder: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<{ key: string; url: string }> {
    const ext = this.validateImageBuffer(params.buffer, params.mimeType);
    const key = this.buildTenantObjectKey(params.workspaceId, params.storeId, params.folder, ext);
    await this.putObject(key, params.buffer, params.mimeType);
    const url = this.publicBaseUrl ? `${this.publicBaseUrl}/${key}` : `/${key}`;
    return { key, url };
  }

  /** True for the address of a file that uploadImage saved in this folder. */
  isOwnImageUrl(url: string, workspaceId: string, storeId: string, folder: string): boolean {
    const prefix = `${this.publicBaseUrl}/workspaces/${workspaceId}/stores/${storeId}/${folder}/`;
    return url.startsWith(prefix) && /^[\w-]+\.(jpe?g|png|webp|avif)$/.test(url.slice(prefix.length));
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new ServiceUnavailableException(
        "Cloudflare R2 storage is not configured. Set R2_ENDPOINT, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY.",
      );
    }
    return this.client;
  }

  /** Stores a file that never changes under this key. Callers check the key and the content. */
  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const client = this.requireClient();
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name || "";
      if (name === "AccessDenied") {
        throw new ServiceUnavailableException(
          `Cloudflare R2 refused the upload (Access Denied). The R2 API token needs "Object Read & Write" permission on bucket "${this.bucket}".`,
        );
      }
      if (name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch") {
        throw new ServiceUnavailableException(
          "Cloudflare R2 rejected the credentials. Check R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY.",
        );
      }
      if (name === "NoSuchBucket") {
        throw new ServiceUnavailableException(`Cloudflare R2 bucket "${this.bucket}" does not exist. Check R2_BUCKET_NAME.`);
      }
      throw err;
    }
  }

  async getObject(key: string): Promise<Buffer | null> {
    if (!this.client) return null;
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return res.Body ? Buffer.from(await res.Body.transformToByteArray()) : null;
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name || "";
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw err;
    }
  }

  async listObjects(prefix: string): Promise<{ key: string; size: number }[]> {
    const client = this.requireClient();
    const out: { key: string; size: number }[] = [];
    let token: string | undefined;
    do {
      const page = await client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }));
      for (const o of page.Contents || []) if (o.Key) out.push({ key: o.Key, size: o.Size || 0 });
      token = page.NextContinuationToken;
    } while (token);
    return out;
  }

  async deleteObjects(keys: string[]): Promise<void> {
    const client = this.requireClient();
    for (let i = 0; i < keys.length; i += 1000) {
      await client.send(
        new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true } }),
      );
    }
  }

  async createPresignedPutUrl(params: {
    workspaceId: string;
    storeId: string;
    folder: string;
    mimeType: string;
    contentLength?: number;
  }): Promise<{ uploadUrl: string; key: string; publicUrl: string; expiresInSeconds: number }> {
    if (!this.client) {
      throw new ServiceUnavailableException("Cloudflare R2 storage is not configured.");
    }
    const ext = ALLOWED_IMAGE_MIMES[params.mimeType];
    if (!ext) {
      throw new BadRequestException("Unsupported image MIME type.");
    }
    if (params.contentLength !== undefined) {
      if (!Number.isFinite(params.contentLength) || params.contentLength <= 0) {
        throw new BadRequestException("Invalid contentLength.");
      }
      if (params.contentLength > this.maxBytes) {
        throw new BadRequestException(
          `Image exceeds ${Math.round(this.maxBytes / (1024 * 1024))}MB limit.`,
        );
      }
    }
    const key = this.buildTenantObjectKey(params.workspaceId, params.storeId, params.folder, ext);
    const expiresInSeconds = 300;
    const uploadUrl = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: params.mimeType,
        ...(params.contentLength ? { ContentLength: Math.round(params.contentLength) } : {}),
      }),
      { expiresIn: expiresInSeconds },
    );
    const publicUrl = this.publicBaseUrl ? `${this.publicBaseUrl}/${key}` : `/${key}`;
    return { uploadUrl, key, publicUrl, expiresInSeconds };
  }

  /**
   * Reads an uploaded image back from the bucket. Used to serve `/workspaces/...` media when the
   * bucket has no public URL (R2_PUBLIC_BASE_URL empty). Only tenant image keys are readable.
   */
  async getImage(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    if (!this.client) return null;
    if (!/^workspaces\/[0-9a-f-]{36}\/stores\/[0-9a-f-]{36}\/[a-z0-9_-]{1,40}\/[\w.-]+\.(jpg|png|webp|avif)$/i.test(key)) return null;
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return { body: Buffer.from(bytes), contentType: res.ContentType || "application/octet-stream" };
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name || "";
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw err;
    }
  }

  async healthCheck(): Promise<{ configured: boolean; ok: boolean; error?: string }> {
    if (!this.client) return { configured: false, ok: false, error: "R2 credentials not set" };
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return { configured: true, ok: true };
    } catch (err: unknown) {
      return {
        configured: true,
        ok: false,
        error: err instanceof Error ? err.message : "R2 bucket unreachable",
      };
    }
  }
}
