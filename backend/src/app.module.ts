import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { PredictionsModule } from './predictions/predictions.module.js';
import { StatsModule } from './stats/stats.module.js';
import { ProductsModule } from './products/products.module.js';
import { StoresModule } from './stores/stores.module.js';

@Module({
  imports: [HealthModule, PredictionsModule, StatsModule, ProductsModule, StoresModule],
})
export class AppModule {}
