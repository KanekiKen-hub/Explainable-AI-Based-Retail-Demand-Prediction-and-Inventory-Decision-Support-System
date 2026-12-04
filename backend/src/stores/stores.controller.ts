import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { StoresService } from './stores.service.js';
import { CreateStoreDto } from './dto/create-store.dto.js';
import { UpdateStoreDto } from './dto/update-store.dto.js';
import { SetStoreActiveDto } from './dto/set-store-active.dto.js';

@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  getStores(@Query('active') active?: string) {
    return this.storesService.getStores(active === 'true');
  }

  @Get(':id')
  getStore(@Param('id') id: string) {
    return this.storesService.getStore(id);
  }

  @Post()
  create(@Body() dto: CreateStoreDto) {
    return this.storesService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStoreDto) {
    return this.storesService.update(id, dto);
  }

  @Patch(':id/active')
  setActive(@Param('id') id: string, @Body() dto: SetStoreActiveDto) {
    return this.storesService.setActive(id, dto.active);
  }
}
