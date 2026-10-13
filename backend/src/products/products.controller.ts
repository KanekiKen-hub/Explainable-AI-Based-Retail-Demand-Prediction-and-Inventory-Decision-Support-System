import { Controller, Get } from '@nestjs/common';
import { ProductsService } from './products.service.js';
import type { ProductRecord } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  getProducts(): ProductRecord[] {
    return this.productsService.getProducts();
  }
}
