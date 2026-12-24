import { Body, Controller, HttpException, HttpStatus, Param, Post, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { PublicRoute } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { BROWSER_EVENTS, publicPixels, readTrackingContext, TrackingContextSchema, TrackingService } from "./tracking.service";

const minor = z.coerce.number().int().min(0).max(1_000_000_000_000);
const EventSchema = z.object({
  name: z.enum(BROWSER_EVENTS),
  id: z.string().trim().regex(/^[A-Za-z0-9_-]{8,80}$/),
  valueMinor: minor.default(0),
  currencyCode: z.string().trim().length(3).toUpperCase().optional(),
  contents: z.array(z.object({ id: z.string().trim().max(80), title: z.string().trim().max(200).optional(), quantity: z.coerce.number().int().min(1).max(999).default(1), priceMinor: minor.default(0) })).max(50).default([]),
  search: z.string().trim().max(120).optional(),
  consent: z.boolean().default(false),
  context: TrackingContextSchema.default({}),
});

@Controller("api/v1")
export class TrackingController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
    private readonly tracking: TrackingService,
  ) {}

  @Post("public/store/:storeKey/events")
  @PublicRoute()
  async event(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = EventSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:events", `${store.id}:${req.ip}`, 90, 60);
    if (!limit.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);
    if (publicPixels(store.settings).consentBanner && !input.consent) return { success: true, recorded: false };
    // The shopper's page does not wait for the ad platforms.
    void this.tracking
      .record(workspace.id, store.id, store.settings, {
        name: input.name,
        id: input.id,
        at: new Date(),
        valueMinor: input.valueMinor,
        currency: input.currencyCode || store.currencyCode || workspace.defaultCurrency,
        contents: input.contents,
        search: input.search,
        user: readTrackingContext(input.context, req),
      })
      .catch(() => {});
    return { success: true, recorded: true };
  }
}
