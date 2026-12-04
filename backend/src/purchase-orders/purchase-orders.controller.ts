import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PurchaseOrdersService } from './purchase-orders.service.js';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto.js';
import { ListPurchaseOrdersDto } from './dto/list-purchase-orders.dto.js';
import { TransitionPurchaseOrderStatusDto } from './dto/transition-purchase-order-status.dto.js';

@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(private readonly purchaseOrdersService: PurchaseOrdersService) {}

  @Get()
  list(@Query() query: ListPurchaseOrdersDto) {
    return this.purchaseOrdersService.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.purchaseOrdersService.get(id);
  }

  @Post()
  create(@Body() dto: CreatePurchaseOrderDto) {
    return this.purchaseOrdersService.create(dto);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(@Param('id') id: string) {
    return this.purchaseOrdersService.approve(id);
  }

  @Post(':id/order')
  @HttpCode(HttpStatus.OK)
  markOrdered(@Param('id') id: string) {
    return this.purchaseOrdersService.markOrdered(id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id') id: string) {
    return this.purchaseOrdersService.cancel(id);
  }

  @Patch(':id/status')
  transitionStatus(
    @Param('id') id: string,
    @Body() dto: TransitionPurchaseOrderStatusDto,
  ) {
    return this.purchaseOrdersService.transitionStatus(id, dto.status);
  }
}
