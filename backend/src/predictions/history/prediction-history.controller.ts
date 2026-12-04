import { Controller, Get, Param, Query } from '@nestjs/common';
import { PredictionHistoryService } from './prediction-history.service.js';
import { ListPredictionHistoryDto } from './dto/list-prediction-history.dto.js';

@Controller('predictions/history')
export class PredictionHistoryController {
  constructor(private readonly history: PredictionHistoryService) {}

  @Get()
  list(@Query() query: ListPredictionHistoryDto) {
    return this.history.list({
      productId: query.productId,
      storeId: query.storeId,
      from: query.from,
      to: query.to,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  }

  @Get(':id/explanation')
  getExplanation(@Param('id') id: string) {
    return this.history.getExplanation(id);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.history.get(id);
  }
}
