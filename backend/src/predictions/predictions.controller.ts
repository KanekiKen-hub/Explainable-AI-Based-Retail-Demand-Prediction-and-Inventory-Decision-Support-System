import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { PredictionsService } from './predictions.service.js';
import type { PredictionResult } from './predictions.service.js';
import { CreatePredictionDto } from './dto/create-prediction.dto.js';

@Controller('predictions')
export class PredictionsController {
  constructor(private readonly predictionsService: PredictionsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async predict(
    @Body() createPredictionDto: CreatePredictionDto,
  ): Promise<PredictionResult> {
    return this.predictionsService.predict(createPredictionDto);
  }
}
