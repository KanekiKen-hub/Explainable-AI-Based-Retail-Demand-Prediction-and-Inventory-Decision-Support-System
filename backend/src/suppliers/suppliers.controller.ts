import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SuppliersService } from './suppliers.service.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { SetSupplierActiveDto } from './dto/set-supplier-active.dto.js';
import { UpsertProductSupplierDto } from './dto/upsert-product-supplier.dto.js';

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  getSuppliers(@Query('active') active?: string) {
    return this.suppliersService.getSuppliers(active === 'true');
  }

  @Get('by-product/:productId')
  getSuppliersByProduct(
    @Param('productId') productId: string,
    @Query('active') active?: string,
  ) {
    return this.suppliersService.getSuppliersByProduct(
      productId,
      active !== 'false',
    );
  }

  @Get(':id')
  getSupplier(@Param('id') id: string) {
    return this.suppliersService.getSupplier(id);
  }

  @Post()
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliersService.update(id, dto);
  }

  @Patch(':id/active')
  setActive(@Param('id') id: string, @Body() dto: SetSupplierActiveDto) {
    return this.suppliersService.setActive(id, dto.active);
  }

  @Put(':id/products/:productId')
  upsertProductSupplier(
    @Param('id') id: string,
    @Param('productId') productId: string,
    @Body() dto: UpsertProductSupplierDto,
  ) {
    return this.suppliersService.upsertProductSupplier(id, productId, dto);
  }

  @Delete(':id/products/:productId')
  removeProductSupplier(
    @Param('id') id: string,
    @Param('productId') productId: string,
  ) {
    return this.suppliersService.removeProductSupplier(id, productId);
  }
}
