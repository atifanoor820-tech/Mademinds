import { Body, Controller, HttpCode, HttpException, HttpStatus, Param, Post, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { PublicRoute } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { isBot, recordVisit } from "./store-funnel";
import { readTrackingContext } from "./tracking.service";

const VisitSchema = z.object({
  /** Orders are counted by the checkout itself. */
  step: z.enum(["visit", "product", "cart", "checkout"]),
  productIds: z.array(z.string().uuid()).max(50).default([]),
  visitorId: z.string().trim().regex(/^[A-Za-z0-9_-]{16,64}$/).optional(),
});

@Controller("api/v1")
export class VisitsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Post("public/store/:storeKey/visit")
  @HttpCode(200)
  @PublicRoute()
  async visit(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = VisitSchema.parse(rawBody);
    const { ip, userAgent } = readTrackingContext({}, req);
    if (isBot(userAgent)) return { success: true, recorded: false };
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:visit", `${store.id}:${ip}`, 120, 60);
    if (!limit.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);
    const recorded = await this.dbService.withTenant(
      workspace.id,
      (tx) => recordVisit(tx, { workspaceId: workspace.id, storeId: store.id }, { visitorId: input.visitorId, ip, userAgent }, input.step, input.productIds),
      store.id,
    );
    return { success: true, recorded };
  }
}
