import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { PredictionsModule } from './predictions/predictions.module.js';
import { StatsModule } from './stats/stats.module.js';
import { ProductsModule } from './products/products.module.js';
import { StoresModule } from './stores/stores.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { PredictionHistoryModule } from './predictions/history/prediction-history.module.js';
import { SuppliersModule } from './suppliers/suppliers.module.js';
import { PurchaseOrdersModule } from './purchase-orders/purchase-orders.module.js';
import { GoodsReceiptsModule } from './goods-receipts/goods-receipts.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    PredictionsModule,
    PredictionHistoryModule,
    StatsModule,
    AnalyticsModule,
    ProductsModule,
    StoresModule,
    InventoryModule,
    SuppliersModule,
    PurchaseOrdersModule,
    GoodsReceiptsModule,
  ],
})
export class AppModule {}
