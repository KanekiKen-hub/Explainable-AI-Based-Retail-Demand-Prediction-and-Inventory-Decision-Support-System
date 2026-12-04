import { Controller, Get, Query } from '@nestjs/common';
import { GetStatsQueryDto } from './dto/get-stats-query.dto.js';
import { StatsService } from './stats.service.js';
import type { DashboardStats } from './stats.service.js';

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  getStats(@Query() query: GetStatsQueryDto): Promise<DashboardStats> {
    return this.statsService.getStats(query);
  }
}
