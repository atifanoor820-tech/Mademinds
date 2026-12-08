import { BadRequestException, Body, Controller, Get, HttpException, HttpStatus, Post } from "@nestjs/common";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { StoreAiRequestSchema, StoreAiService } from "./store-ai.service";

/** AI store builder: drafts a home page for the store editor. Nothing is saved here. */
@Controller("api/v1/store-ai")
export class StoreAiController {
  constructor(
    private readonly ai: StoreAiService,
    private readonly redis: RedisService,
  ) {}

  @Get("status")
  @RequirePermissions("settings:read")
  status() {
    return { success: true, ...this.ai.getStatus() };
  }

  @Post("design")
  @RequirePermissions("settings:manage")
  async design(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const parsed = StoreAiRequestSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException(parsed.error.issues[0]?.message || "Invalid request.");
    if (this.ai.getStatus().configured) {
      const limit = await this.redis.checkRateLimit("store-ai", tenant.workspaceId, 10, 3600);
      if (!limit.allowed) {
        throw new HttpException("You can build 10 AI designs per hour. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    return { success: true, values: await this.ai.design(parsed.data) };
  }
}
