import { Module } from '@nestjs/common';
import { PredictionHistoryController } from './prediction-history.controller.js';
import { PredictionHistoryService } from './prediction-history.service.js';

@Module({
  controllers: [PredictionHistoryController],
  providers: [PredictionHistoryService],
  exports: [PredictionHistoryService],
})
export class PredictionHistoryModule {}
