import { Module } from "@nestjs/common";
import { CoreModule } from "./common/core.module";
import { AuthController } from "./modules/auth/auth.controller";
import { WorkspacesController } from "./modules/workspaces/workspaces.controller";
import { CatalogController } from "./modules/catalog/catalog.controller";
import { ProductAiService } from "./modules/catalog/product-ai.service";
import { InventoryController } from "./modules/inventory/inventory.controller";
import { OrdersController } from "./modules/orders/orders.controller";
import { AnalyticsController } from "./modules/analytics/analytics.controller";
import { FinanceController } from "./modules/finance/finance.controller";
import { FinanceReportService } from "./modules/finance/finance-report.service";
import { CouriersController } from "./modules/couriers/couriers.controller";
import { DispatchRoutingController } from "./modules/couriers/dispatch-routing.controller";
import { PostExCourierAdapter } from "./modules/couriers/adapters/postex.adapter";
import { TcsCourierAdapter } from "./modules/couriers/adapters/tcs.adapter";
import { LeopardsCourierAdapter } from "./modules/couriers/adapters/leopards.adapter";
import { TraxCourierAdapter } from "./modules/couriers/adapters/trax.adapter";
import { ManualCourierAdapter } from "./modules/couriers/adapters/manual.adapter";
import { CourierAdapterRegistry } from "./modules/couriers/courier-adapter.registry";
import { IntegrationsController } from "./modules/integrations/integrations.controller";
import { NativeDirectStoreAdapter } from "./modules/integrations/adapters/native.adapter";
import { ShopifyAdapter } from "./modules/integrations/adapters/shopify.adapter";
import { WooCommerceAdapter } from "./modules/integrations/adapters/woocommerce.adapter";
import { CustomHeadlessAdapter } from "./modules/integrations/adapters/custom-headless.adapter";
import { CommerceAdapterRegistry } from "./modules/integrations/commerce-adapter.registry";
import { PluginsAndEventsController } from "./modules/plugins/plugins-events.controller";
import { UploadsController } from "./modules/uploads/uploads.controller";
import { RealtimeController } from "./modules/realtime/realtime.controller";
import { HealthController } from "./modules/health/health.controller";

import { CrmAndOpsController } from "./modules/orders/crm-ops.controller";
import { CodRiskShieldService } from "./modules/orders/cod-risk-shield.service";
import { Phase3AnalyticsAndFinanceController } from "./modules/analytics/phase3-analytics.controller";
import { BillingController } from "./modules/billing/billing.controller";
import { PlatformAdminController } from "./modules/platform/platform-admin.controller";
import { StorefrontController } from "./modules/storefront/storefront.controller";
import { CustomerAccountsController } from "./modules/storefront/customer-accounts.controller";
import { MediaController } from "./modules/storefront/media.controller";
import { PaymentsController } from "./modules/payments/payments.controller";
import { PaymentsService } from "./modules/payments/payments.service";
import { OrderExpiryService } from "./modules/payments/order-expiry.service";
import { MessagingController } from "./modules/messaging/messaging.controller";
import { MessagingService } from "./modules/messaging/messaging.service";
import { RetentionBrandController } from "./modules/retention/retention-brand.controller";
// Phase 13 — Shopify parity pack
import { CollectionsController } from "./modules/commerce/collections.controller";
import { ReviewsController } from "./modules/commerce/reviews.controller";
import { GiftCardsController } from "./modules/commerce/gift-cards.controller";
import { DiscountsController } from "./modules/commerce/discounts.controller";
import { ContentController } from "./modules/commerce/content.controller";
import { DraftOrdersController } from "./modules/commerce/draft-orders.controller";
import { MetafieldsController } from "./modules/commerce/metafields.controller";
import { SalesChannelsController } from "./modules/commerce/sales-channels.controller";
import { EmailTemplatesController } from "./modules/commerce/email-templates.controller";
import { StorefrontSearchController } from "./modules/commerce/storefront-search.controller";
import { EmailTemplatesService } from "./modules/commerce/email-templates.service";
// Phase 17 — automations, tracking, markets, wholesale, offers, exports
import { AbandonedCartsController } from "./modules/growth/abandoned-carts.controller";
import { AutomationJobsService } from "./modules/growth/automation-jobs.service";
import { ExportsController } from "./modules/growth/exports.controller";
import { ExportsService } from "./modules/growth/exports.service";
import { GiftCardBatchesController } from "./modules/growth/gift-card-batches.controller";
import { GrowthMaintenanceService } from "./modules/growth/maintenance.service";
import { OffersController } from "./modules/growth/offers.controller";
import { QuestionsController } from "./modules/growth/questions.controller";
import { TrackingController } from "./modules/growth/tracking.controller";
import { VisitsController } from "./modules/growth/visits.controller";
import { CampaignsController } from "./modules/marketing/campaigns.controller";
import { CampaignsService } from "./modules/marketing/campaigns.service";
import { MarketplaceController } from "./modules/marketing/marketplace.controller";
import { StockAlertsController } from "./modules/marketing/stock-alerts.controller";
import { StockAlertsService } from "./modules/marketing/stock-alerts.service";
import { WishlistController } from "./modules/marketing/wishlist.controller";
import { TrackingService } from "./modules/growth/tracking.service";
import { TranslationsController } from "./modules/growth/translations.controller";
import { WholesaleController } from "./modules/growth/wholesale.controller";
import { StoreAiController } from "./modules/store-design/store-ai.controller";
import { StoreCodeController } from "./modules/store-design/store-code.controller";
import { StoreAiService } from "./modules/store-design/store-ai.service";

@Module({
  imports: [CoreModule],
  controllers: [
    CustomerAccountsController,
    MediaController,
    PaymentsController,
    AuthController,
    WorkspacesController,
    CatalogController,
    InventoryController,
    OrdersController,
    CrmAndOpsController,
    AnalyticsController,
    Phase3AnalyticsAndFinanceController,
    FinanceController,
    CouriersController,
    DispatchRoutingController,
    IntegrationsController,
    PluginsAndEventsController,
    UploadsController,
    RealtimeController,
    BillingController,
    PlatformAdminController,
    StorefrontController,
    MessagingController,
    RetentionBrandController,
    CollectionsController,
    ReviewsController,
    GiftCardsController,
    DiscountsController,
    ContentController,
    DraftOrdersController,
    MetafieldsController,
    SalesChannelsController,
    EmailTemplatesController,
    StorefrontSearchController,
    StoreAiController,
    StoreCodeController,
    AbandonedCartsController,
    ExportsController,
    GiftCardBatchesController,
    OffersController,
    QuestionsController,
    TrackingController,
    VisitsController,
    WishlistController,
    StockAlertsController,
    CampaignsController,
    MarketplaceController,
    TranslationsController,
    WholesaleController,
    HealthController,
  ],
  providers: [
    FinanceReportService,
    MessagingService,
    ProductAiService,
    CodRiskShieldService,
    EmailTemplatesService,
    StoreAiService,
    PaymentsService,
    OrderExpiryService,
    TrackingService,
    AutomationJobsService,
    StockAlertsService,
    CampaignsService,
    ExportsService,
    GrowthMaintenanceService,
    // Draft orders reuse the storefront order pipeline, so it is also injectable.
    StorefrontController,
    // Courier Provider Adapters (DI Registry)
    PostExCourierAdapter,
    TcsCourierAdapter,
    LeopardsCourierAdapter,
    TraxCourierAdapter,
    ManualCourierAdapter,
    CourierAdapterRegistry,
    // E-Commerce Platform Adapters (DI Registry)
    NativeDirectStoreAdapter,
    ShopifyAdapter,
    WooCommerceAdapter,
    CustomHeadlessAdapter,
    CommerceAdapterRegistry,
  ],
})
export class AppModule {}
