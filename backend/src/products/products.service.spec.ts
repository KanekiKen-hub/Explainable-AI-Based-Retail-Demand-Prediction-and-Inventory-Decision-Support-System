import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { SetProductActiveDto } from './dto/set-product-active.dto.js';

describe('ProductsService', () => {
  const sampleRow = {
    id: 'P0001',
    name: 'Smartphone Ultra 5G',
    category: 'Electronics',
    description: null,
    sku: 'P0001',
    unitPrice: '799.00',
    competitorPrice: '820.00',
    predictionPrice: '15.750',
    predictionCompetitorPrice: '16.205',
    active: true,
    createdAt: new Date('2026-11-28T00:00:00Z'),
    updatedAt: new Date('2026-11-28T00:00:00Z'),
  };

  function createPrismaMock() {
    return {
      product: {
        findMany: vi.fn().mockResolvedValue([sampleRow]),
        findUnique: vi.fn().mockResolvedValue(sampleRow),
        create: vi.fn().mockResolvedValue(sampleRow),
        update: vi.fn().mockResolvedValue(sampleRow),
      },
    } as any;
  }

  it('lists and serializes products with numeric pricing fields', async () => {
    const prisma = createPrismaMock();
    const service = new ProductsService(prisma);

    const list = await service.getProducts(true);
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: { active: true },
      orderBy: { id: 'asc' },
    });
    expect(list[0].unitPrice).toBe(799);
    expect(list[0].defaultPrice).toBe(799);
    expect(list[0].competitorPrice).toBe(820);
    expect(list[0].predictionDefaultPrice).toBe(15.75);
  });

  it('throws NotFoundException when product is missing', async () => {
    const prisma = createPrismaMock();
    prisma.product.findUnique.mockResolvedValueOnce(null);
    await expect(new ProductsService(prisma).getProduct('P9999')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects duplicate IDs or SKUs on create and SKU collisions on update', async () => {
    const prisma = createPrismaMock();
    const service = new ProductsService(prisma);

    const createDto = plainToInstance(CreateProductDto, {
      id: 'P0021',
      name: 'New Item',
      category: 'Electronics',
      sku: 'P0021',
      unitPrice: 100,
    });
    expect(await validate(createDto)).toEqual([]);

    await expect(service.create(createDto)).rejects.toThrow(ConflictException);

    prisma.product.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sampleRow);
    await expect(service.create(createDto)).rejects.toThrow(ConflictException);

    prisma.product.findUnique
      .mockResolvedValueOnce(sampleRow)
      .mockResolvedValueOnce({ ...sampleRow, id: 'P0002', sku: 'TAKEN' });
    await expect(
      service.update('P0001', { sku: 'TAKEN' } as UpdateProductDto),
    ).rejects.toThrow(ConflictException);
  });

  it('updates active status and validates SetProductActiveDto', async () => {
    const prisma = createPrismaMock();
    prisma.product.update.mockResolvedValueOnce({ ...sampleRow, active: false });
    const result = await new ProductsService(prisma).setActive('P0001', false);
    expect(result.active).toBe(false);

    const invalidDto = plainToInstance(SetProductActiveDto, { active: 'yes' });
    expect((await validate(invalidDto)).length).toBeGreaterThan(0);

    const validDto = plainToInstance(SetProductActiveDto, { active: false });
    expect(await validate(validDto)).toEqual([]);
  });
});
