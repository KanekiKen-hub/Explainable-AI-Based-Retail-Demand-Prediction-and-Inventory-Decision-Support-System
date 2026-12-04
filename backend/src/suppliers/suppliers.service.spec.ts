import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SuppliersService } from './suppliers.service.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { SetSupplierActiveDto } from './dto/set-supplier-active.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';

describe('SuppliersService', () => {
  const sampleSupplier = {
    id: 'SUP-001',
    name: 'Global Electronics Wholesale',
    contactPerson: 'Jane Doe',
    email: 'jane@gew.example',
    phone: '+1-555-0100',
    address: '100 Supply Way',
    leadTimeDays: 5,
    active: true,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    products: [
      {
        id: 'ps-1',
        productId: 'P0001',
        supplierId: 'SUP-001',
        supplierSku: 'GEW-PHONE-5G',
        unitPrice: '520.00',
        leadTimeDays: 3,
        active: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        updatedAt: new Date('2026-12-01T00:00:00Z'),
        product: {
          id: 'P0001',
          name: 'Smartphone Ultra 5G',
          category: 'Electronics',
          sku: 'P0001',
          unitPrice: '799.00',
          active: true,
        },
      },
    ],
  };

  function createPrismaMock() {
    return {
      supplier: {
        findMany: vi.fn().mockResolvedValue([sampleSupplier]),
        findUnique: vi.fn().mockResolvedValue(sampleSupplier),
        create: vi.fn().mockResolvedValue(sampleSupplier),
        update: vi.fn().mockResolvedValue(sampleSupplier),
      },
      product: {
        findUnique: vi.fn().mockResolvedValue(sampleSupplier.products[0].product),
      },
      productSupplier: {
        findMany: vi.fn().mockResolvedValue([
          {
            ...sampleSupplier.products[0],
            supplier: sampleSupplier,
          },
        ]),
        findUnique: vi.fn().mockResolvedValue(sampleSupplier.products[0]),
        upsert: vi.fn().mockResolvedValue(sampleSupplier.products[0]),
        delete: vi.fn().mockResolvedValue(sampleSupplier.products[0]),
      },
    } as any;
  }

  it('creates, lists, and serializes suppliers with product-supplier pricing and lead time', async () => {
    const prisma = createPrismaMock();
    prisma.supplier.findUnique.mockResolvedValueOnce(null);
    const service = new SuppliersService(prisma);

    const dto = plainToInstance(CreateSupplierDto, {
      id: 'SUP-001',
      name: 'Global Electronics Wholesale',
      email: 'jane@gew.example',
      leadTimeDays: 5,
    });
    expect(await validate(dto)).toEqual([]);

    const created = await service.create(dto);
    expect(created.id).toBe('SUP-001');
    expect(created.products[0].unitPrice).toBe(520);

    const list = await service.getSuppliers(true);
    expect(list).toHaveLength(1);
    expect(list[0].productCount).toBe(1);
  });

  it('rejects duplicate supplier IDs and validates SetSupplierActiveDto', async () => {
    const prisma = createPrismaMock();
    const service = new SuppliersService(prisma);

    await expect(
      service.create({ id: 'SUP-001', name: 'Duplicate Supplier' }),
    ).rejects.toThrow(ConflictException);

    const invalidActive = plainToInstance(SetSupplierActiveDto, { active: 'true' });
    expect((await validate(invalidActive)).length).toBeGreaterThan(0);

    prisma.supplier.update.mockResolvedValueOnce({ ...sampleSupplier, active: false });
    const deactivated = await service.setActive('SUP-001', false);
    expect(deactivated.active).toBe(false);
  });

  it('looks up eligible suppliers by product and resolves effective lead time without inventing values', async () => {
    const prisma = createPrismaMock();
    prisma.productSupplier.findMany.mockResolvedValueOnce([
      {
        id: 'ps-2',
        productId: 'P0001',
        supplierId: 'SUP-002',
        supplierSku: null,
        unitPrice: null,
        leadTimeDays: null,
        active: true,
        supplier: { ...sampleSupplier, id: 'SUP-002', name: 'Zeta Supply', leadTimeDays: null },
      },
      {
        id: 'ps-1',
        productId: 'P0001',
        supplierId: 'SUP-001',
        supplierSku: 'GEW-PHONE-5G',
        unitPrice: '520.00',
        leadTimeDays: 3,
        active: true,
        supplier: sampleSupplier,
      },
    ]);

    const suppliers = await new SuppliersService(prisma).getSuppliersByProduct('P0001');
    expect(suppliers).toHaveLength(2);
    expect(suppliers[0].supplierId).toBe('SUP-001');
    expect(suppliers[0].leadTimeDays).toBe(3);
    expect(suppliers[1].supplierId).toBe('SUP-002');
    expect(suppliers[1].leadTimeDays).toBeNull();
  });

  it('throws NotFoundException when linking missing supplier or missing product', async () => {
    const prisma = createPrismaMock();
    prisma.supplier.findUnique.mockResolvedValueOnce(null);
    const service = new SuppliersService(prisma);

    await expect(
      service.upsertProductSupplier('SUP-MISSING', 'P0001', { unitPrice: 100 }),
    ).rejects.toThrow(NotFoundException);

    prisma.supplier.findUnique.mockResolvedValueOnce(sampleSupplier);
    prisma.product.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.upsertProductSupplier('SUP-001', 'P9999', { unitPrice: 100 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('distinguishes cleared optional fields from omitted fields in UpdateSupplierDto and SuppliersService.update', async () => {
    const dto = plainToInstance(UpdateSupplierDto, {
      contactPerson: '',
      email: '   ',
      leadTimeDays: null,
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.contactPerson).toBeNull();
    expect(dto.email).toBeNull();
    expect(dto.leadTimeDays).toBeNull();
    expect(dto.phone).toBeUndefined();
    expect(dto.address).toBeUndefined();
    expect(dto.name).toBeUndefined();

    const invalidDto = plainToInstance(UpdateSupplierDto, {
      email: 'invalid-email',
      leadTimeDays: -2,
    });
    expect((await validate(invalidDto)).length).toBe(2);

    const zeroLeadDto = plainToInstance(UpdateSupplierDto, { leadTimeDays: 0 });
    expect(await validate(zeroLeadDto)).toEqual([]);

    const prisma = createPrismaMock();
    const service = new SuppliersService(prisma);
    await service.update('SUP-001', dto);

    expect(prisma.supplier.update).toHaveBeenCalledWith({
      where: { id: 'SUP-001' },
      data: {
        contactPerson: null,
        email: null,
        leadTimeDays: null,
      },
      include: expect.any(Object),
    });
  });
});
