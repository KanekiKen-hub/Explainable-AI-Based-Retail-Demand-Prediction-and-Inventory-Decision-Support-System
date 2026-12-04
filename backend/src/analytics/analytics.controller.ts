import { Controller, Get, Query } from '@nestjs/common';
import { AnalyticsQueryDto } from './dto/analytics-query.dto.js';
import { AnalyticsService } from './analytics.service.js';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('demand')
  getDemandAnalytics(@Query() query: AnalyticsQueryDto) {
    return this.analyticsService.getDemandAnalytics(query);
  }

  @Get('inventory')
  getInventoryAnalytics(@Query() query: AnalyticsQueryDto) {
    return this.analyticsService.getInventoryAnalytics(query);
  }

  @Get('procurement')
  getProcurementAnalytics(@Query() query: AnalyticsQueryDto) {
    return this.analyticsService.getProcurementAnalytics(query);
  }

  @Get('explainability/global')
  getGlobalExplainability() {
    return this.analyticsService.getGlobalExplainability();
  }

  @Get('forecast-performance')
  getForecastPerformance() {
    return this.analyticsService.getForecastPerformance();
  }
}
