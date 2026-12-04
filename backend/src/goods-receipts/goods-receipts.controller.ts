import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { GoodsReceiptsService } from './goods-receipts.service.js';
import { ListGoodsReceiptsQueryDto } from './dto/list-goods-receipts.dto.js';
import { ReceiveGoodsDto } from './dto/receive-goods.dto.js';

@Controller()
export class GoodsReceiptsController {
  constructor(private readonly goodsReceiptsService: GoodsReceiptsService) {}

  @Get('goods-receipts')
  list(@Query() query: ListGoodsReceiptsQueryDto) {
    return this.goodsReceiptsService.list(query.purchaseOrderId);
  }

  @Get('purchase-orders/:id/receipts')
  listForPurchaseOrder(@Param('id') id: string) {
    return this.goodsReceiptsService.list(id);
  }

  @Post('purchase-orders/:id/receipts')
  receive(@Param('id') id: string, @Body() dto: ReceiveGoodsDto) {
    return this.goodsReceiptsService.receive(id, dto);
  }
}
