import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { InventoryService } from './inventory.service.js';
import { UpdateInventoryDto } from './dto/update-inventory.dto.js';
import { GetInventoryIntelligenceQueryDto } from './dto/get-inventory-intelligence-query.dto.js';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  getAll(
    @Query('storeId') storeId?: string,
    @Query('productId') productId?: string,
  ) {
    return this.inventoryService.getAll({ storeId, productId });
  }

  @Get('intelligence')
  getIntelligence(@Query() query: GetInventoryIntelligenceQueryDto) {
    return this.inventoryService.getIntelligence(query);
  }

  @Get('product/:productId')
  getByProduct(@Param('productId') productId: string) {
    return this.inventoryService.getByProduct(productId);
  }

  @Get('store/:storeId')
  getByStore(@Param('storeId') storeId: string) {
    return this.inventoryService.getByStore(storeId);
  }

  @Get(':productId/:storeId')
  getPair(
    @Param('productId') productId: string,
    @Param('storeId') storeId: string,
  ) {
    return this.inventoryService.getPair(productId, storeId);
  }

  @Put(':productId/:storeId')
  upsertPair(
    @Param('productId') productId: string,
    @Param('storeId') storeId: string,
    @Body() dto: UpdateInventoryDto,
  ) {
    return this.inventoryService.upsertPair(productId, storeId, dto);
  }
}
