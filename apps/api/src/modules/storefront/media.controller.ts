import { Controller, Get, NotFoundException, Query, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { R2StorageService } from "../../common/r2-storage.service";
import { PublicRoute } from "../../common/decorators/permissions.decorator";

/**
 * Serves uploaded product/brand images from the private R2 bucket.
 * Uploads are stored as `/workspaces/<ws>/stores/<store>/<folder>/<file>` when R2_PUBLIC_BASE_URL is
 * not set; the web app maps those paths here (apps/web/app/workspaces/[...key]/route.js).
 */
@Controller("api/v1")
export class MediaController {
  constructor(private readonly storage: R2StorageService) {}

  @PublicRoute()
  @Get("public/media")
  async getMedia(@Query("key") key: string, @Res() reply: FastifyReply) {
    const clean = String(key || "").replace(/^\/+/, "");
    const file = await this.storage.getImage(clean);
    if (!file) throw new NotFoundException("Image not found.");
    return reply
      .header("Content-Type", file.contentType)
      .header("Cache-Control", "public, max-age=31536000, immutable")
      .header("X-Content-Type-Options", "nosniff")
      .send(file.body);
  }
}
