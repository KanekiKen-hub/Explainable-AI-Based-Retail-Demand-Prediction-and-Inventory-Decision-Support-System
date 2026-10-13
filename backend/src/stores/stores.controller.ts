import { Controller, Get } from '@nestjs/common';
import { StoresService } from './stores.service.js';
import type { StoreRecord } from './stores.service.js';

@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  getStores(): StoreRecord[] {
    return this.storesService.getStores();
  }
}
