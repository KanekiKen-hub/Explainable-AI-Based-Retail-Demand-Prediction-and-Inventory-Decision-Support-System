import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { UpsertProductSupplierDto } from './dto/upsert-product-supplier.dto.js';

const SUPPLIER_INCLUDE = {
  products: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          category: true,
          sku: true,
          unitPrice: true,
          active: true,
        },
      },
    },
    orderBy: { productId: 'asc' as const },
  },
} as const;

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeProductSupplier(link: any) {
    return {
      id: link.id,
      productId: link.productId,
      supplierId: link.supplierId,
      supplierSku: link.supplierSku,
      unitPrice: link.unitPrice === null ? null : Number(link.unitPrice),
      leadTimeDays: link.leadTimeDays,
      active: link.active,
      createdAt: link.createdAt,
      updatedAt: link.updatedAt,
      ...(link.product
        ? {
            product: {
              id: link.product.id,
              name: link.product.name,
              category: link.product.category,
              sku: link.product.sku,
              unitPrice: Number(link.product.unitPrice),
              active: link.product.active,
            },
          }
        : {}),
    };
  }

  private serialize(supplier: any) {
    return {
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address,
      leadTimeDays: supplier.leadTimeDays,
      active: supplier.active,
      createdAt: supplier.createdAt,
      updatedAt: supplier.updatedAt,
      ...(Array.isArray(supplier.products)
        ? {
            products: supplier.products.map((link: any) =>
              this.serializeProductSupplier(link),
            ),
            productCount: supplier.products.length,
          }
        : {}),
    };
  }

  async getSuppliers(activeOnly = false) {
    const suppliers = await this.prisma.supplier.findMany({
      where: activeOnly ? { active: true } : undefined,
      include: SUPPLIER_INCLUDE,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return suppliers.map((s) => this.serialize(s));
  }

  async getSupplier(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: SUPPLIER_INCLUDE,
    });
    if (!supplier) {
      throw new NotFoundException(`Supplier ${id} was not found.`);
    }
    return this.serialize(supplier);
  }

  async getSuppliersByProduct(productId: string, activeOnly = true) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException(`Product ${productId} was not found.`);
    }

    const links = await this.prisma.productSupplier.findMany({
      where: {
        productId,
        ...(activeOnly ? { active: true, supplier: { active: true } } : {}),
      },
      include: {
        supplier: true,
      },
      orderBy: [{ supplier: { name: 'asc' } }],
    });

    return links
      .map((link) => {
        const effectiveLeadTimeDays =
          link.leadTimeDays ?? link.supplier.leadTimeDays ?? null;
        return {
          id: link.id,
          productId: link.productId,
          supplierId: link.supplierId,
          supplierName: link.supplier.name,
          contactPerson: link.supplier.contactPerson,
          email: link.supplier.email,
          phone: link.supplier.phone,
          address: link.supplier.address,
          supplierActive: link.supplier.active,
          active: link.active,
          supplierSku: link.supplierSku,
          unitPrice: link.unitPrice === null ? null : Number(link.unitPrice),
          leadTimeDays: effectiveLeadTimeDays,
          productLeadTimeDays: link.leadTimeDays,
          supplierLeadTimeDays: link.supplier.leadTimeDays,
        };
      })
      .sort((a, b) => {
        if (a.leadTimeDays !== null && b.leadTimeDays !== null) {
          return a.leadTimeDays - b.leadTimeDays || a.supplierName.localeCompare(b.supplierName);
        }
        if (a.leadTimeDays !== null) return -1;
        if (b.leadTimeDays !== null) return 1;
        return a.supplierName.localeCompare(b.supplierName);
      });
  }

  async create(dto: CreateSupplierDto) {
    if (dto.id) {
      const existing = await this.prisma.supplier.findUnique({
        where: { id: dto.id },
      });
      if (existing) {
        throw new ConflictException(`Supplier ${dto.id} already exists.`);
      }
    }

    const supplier = await this.prisma.supplier.create({
      data: {
        ...(dto.id ? { id: dto.id } : {}),
        name: dto.name,
        contactPerson: dto.contactPerson ?? null,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        address: dto.address ?? null,
        leadTimeDays: dto.leadTimeDays ?? null,
        active: dto.active ?? true,
      },
      include: SUPPLIER_INCLUDE,
    });
    return this.serialize(supplier);
  }

  async update(id: string, dto: UpdateSupplierDto) {
    await this.getSupplier(id);
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.contactPerson !== undefined) data.contactPerson = dto.contactPerson;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.leadTimeDays !== undefined) data.leadTimeDays = dto.leadTimeDays;
    if (dto.active !== undefined) data.active = dto.active;

    const supplier = await this.prisma.supplier.update({
      where: { id },
      data,
      include: SUPPLIER_INCLUDE,
    });
    return this.serialize(supplier);
  }

  async setActive(id: string, active: boolean) {
    await this.getSupplier(id);
    const supplier = await this.prisma.supplier.update({
      where: { id },
      data: { active },
      include: SUPPLIER_INCLUDE,
    });
    return this.serialize(supplier);
  }

  async upsertProductSupplier(
    supplierId: string,
    productId: string,
    dto: UpsertProductSupplierDto,
  ) {
    const [supplier, product] = await Promise.all([
      this.prisma.supplier.findUnique({ where: { id: supplierId } }),
      this.prisma.product.findUnique({ where: { id: productId } }),
    ]);
    if (!supplier) {
      throw new NotFoundException(`Supplier ${supplierId} was not found.`);
    }
    if (!product) {
      throw new NotFoundException(`Product ${productId} was not found.`);
    }

    const record = await this.prisma.productSupplier.upsert({
      where: { productId_supplierId: { productId, supplierId } },
      update: {
        ...(dto.supplierSku !== undefined ? { supplierSku: dto.supplierSku } : {}),
        ...(dto.unitPrice !== undefined ? { unitPrice: dto.unitPrice } : {}),
        ...(dto.leadTimeDays !== undefined ? { leadTimeDays: dto.leadTimeDays } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
      create: {
        productId,
        supplierId,
        supplierSku: dto.supplierSku ?? null,
        unitPrice: dto.unitPrice ?? null,
        leadTimeDays: dto.leadTimeDays ?? null,
        active: dto.active ?? true,
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            category: true,
            sku: true,
            unitPrice: true,
            active: true,
          },
        },
      },
    });

    return this.serializeProductSupplier(record);
  }

  async removeProductSupplier(supplierId: string, productId: string) {
    const existing = await this.prisma.productSupplier.findUnique({
      where: { productId_supplierId: { productId, supplierId } },
    });
    if (!existing) {
      throw new NotFoundException(
        `Product ${productId} is not linked to supplier ${supplierId}.`,
      );
    }
    await this.prisma.productSupplier.delete({
      where: { productId_supplierId: { productId, supplierId } },
    });
    return { deleted: true, supplierId, productId };
  }
}
