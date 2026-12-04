import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

/**
 * ProductsService
 *
 * Manages persisted retail product catalog records in PostgreSQL via Prisma.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private serialize(product: any) {
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      description: product.description,
      sku: product.sku,
      defaultPrice: Number(product.unitPrice),
      unitPrice: Number(product.unitPrice),
      competitorPrice:
        product.competitorPrice === null ? null : Number(product.competitorPrice),
      predictionDefaultPrice:
        product.predictionPrice === null ? null : Number(product.predictionPrice),
      predictionDefaultCompetitor:
        product.predictionCompetitorPrice === null
          ? null
          : Number(product.predictionCompetitorPrice),
      active: product.active,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  async getProducts(activeOnly = false) {
    const products = await this.prisma.product.findMany({
      where: activeOnly ? { active: true } : undefined,
      orderBy: { id: 'asc' },
    });
    return products.map((product) => this.serialize(product));
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException(`Product ${id} was not found.`);
    return this.serialize(product);
  }

  async create(dto: CreateProductDto) {
    if (await this.prisma.product.findUnique({ where: { id: dto.id } })) {
      throw new ConflictException(`Product ${dto.id} already exists.`);
    }
    if (await this.prisma.product.findUnique({ where: { sku: dto.sku } })) {
      throw new ConflictException(`SKU ${dto.sku} already exists.`);
    }
    const product = await this.prisma.product.create({
      data: {
        ...dto,
        unitPrice: dto.unitPrice,
        competitorPrice: dto.competitorPrice ?? null,
      },
    });
    return this.serialize(product);
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.getProduct(id);
    if (dto.sku !== undefined && dto.sku !== existing.sku) {
      const skuOwner = await this.prisma.product.findUnique({
        where: { sku: dto.sku },
      });
      if (skuOwner && skuOwner.id !== id) {
        throw new ConflictException(`SKU ${dto.sku} already exists.`);
      }
    }
    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        unitPrice: dto.unitPrice,
        competitorPrice:
          dto.competitorPrice === undefined ? undefined : dto.competitorPrice,
      },
    });
    return this.serialize(product);
  }

  async setActive(id: string, active: boolean) {
    await this.getProduct(id);
    const product = await this.prisma.product.update({
      where: { id },
      data: { active },
    });
    return this.serialize(product);
  }
}
