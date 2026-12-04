import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto.js';
import { ListPurchaseOrdersDto } from './dto/list-purchase-orders.dto.js';

export const PURCHASE_ORDER_INCLUDE = {
  supplier: {
    select: {
      id: true,
      name: true,
      contactPerson: true,
      email: true,
      phone: true,
      leadTimeDays: true,
      active: true,
    },
  },
  store: {
    select: {
      id: true,
      name: true,
      region: true,
      location: true,
      active: true,
    },
  },
  prediction: {
    select: {
      id: true,
      productId: true,
      storeId: true,
      forecastDate: true,
      predictedDemand: true,
      currentInventory: true,
      safetyStock: true,
      safetyStockSource: true,
      recommendedOrderQty: true,
      modelIdentifier: true,
      createdAt: true,
    },
  },
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          category: true,
          sku: true,
          unitPrice: true,
        },
      },
    },
    orderBy: { productId: 'asc' as const },
  },
  receipts: {
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { productId: 'asc' as const },
      },
    },
    orderBy: { receivedAt: 'desc' as const },
  },
} as const;

const ALLOWED_MANUAL_TRANSITIONS: Record<
  PurchaseOrderStatus,
  PurchaseOrderStatus[]
> = {
  [PurchaseOrderStatus.DRAFT]: [
    PurchaseOrderStatus.APPROVED,
    PurchaseOrderStatus.CANCELLED,
  ],
  [PurchaseOrderStatus.APPROVED]: [
    PurchaseOrderStatus.ORDERED,
    PurchaseOrderStatus.CANCELLED,
  ],
  [PurchaseOrderStatus.ORDERED]: [],
  [PurchaseOrderStatus.PARTIALLY_RECEIVED]: [],
  [PurchaseOrderStatus.RECEIVED]: [],
  [PurchaseOrderStatus.CANCELLED]: [],
};

@Injectable()
export class PurchaseOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  serialize(po: any) {
    return {
      id: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      storeId: po.storeId,
      predictionId: po.predictionId,
      orderDate: po.orderDate,
      expectedDeliveryDate: po.expectedDeliveryDate,
      status: po.status,
      totalAmount: Number(po.totalAmount),
      notes: po.notes,
      predictionSnapshot: po.predictionSnapshot,
      approvedAt: po.approvedAt,
      orderedAt: po.orderedAt,
      cancelledAt: po.cancelledAt,
      receivedAt: po.receivedAt,
      createdAt: po.createdAt,
      updatedAt: po.updatedAt,
      ...(po.supplier ? { supplier: po.supplier } : {}),
      ...(po.store ? { store: po.store } : {}),
      ...(po.prediction
        ? {
            prediction: {
              ...po.prediction,
              predictedDemand: Number(po.prediction.predictedDemand),
              safetyStock: Number(po.prediction.safetyStock),
            },
          }
        : { prediction: null }),
      ...(Array.isArray(po.items)
        ? {
            items: po.items.map((item: any) => ({
              id: item.id,
              purchaseOrderId: item.purchaseOrderId,
              productId: item.productId,
              recommendedQuantity: item.recommendedQuantity,
              orderedQuantity: item.orderedQuantity,
              receivedQuantity: item.receivedQuantity,
              outstandingQuantity: Math.max(
                0,
                item.orderedQuantity - item.receivedQuantity,
              ),
              unitPrice:
                item.unitPrice === null ? null : Number(item.unitPrice),
              lineTotal: Number(item.lineTotal),
              ...(item.product
                ? {
                    product: {
                      ...item.product,
                      unitPrice: Number(item.product.unitPrice),
                    },
                  }
                : {}),
            })),
          }
        : {}),
      ...(Array.isArray(po.receipts)
        ? {
            receipts: po.receipts.map((receipt: any) => ({
              id: receipt.id,
              purchaseOrderId: receipt.purchaseOrderId,
              idempotencyKey: receipt.idempotencyKey,
              receivedAt: receipt.receivedAt,
              notes: receipt.notes,
              createdAt: receipt.createdAt,
              items: Array.isArray(receipt.items) ? receipt.items : [],
            })),
          }
        : {}),
    };
  }

  private generatePoNumber(date: Date): string {
    const ymd = date.toISOString().slice(0, 10).replaceAll('-', '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `PO-${ymd}-${suffix}`;
  }

  async list(filters: ListPurchaseOrdersDto = {}) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const where: any = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
      ...(filters.predictionId ? { predictionId: filters.predictionId } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseOrder.findMany({
        where,
        include: PURCHASE_ORDER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    return {
      items: items.map((po) => this.serialize(po)),
      total,
      page,
      limit,
    };
  }

  async get(id: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: PURCHASE_ORDER_INCLUDE,
    });
    if (!po) {
      throw new NotFoundException(`Purchase order ${id} was not found.`);
    }
    return this.serialize(po);
  }

  async create(dto: CreatePurchaseOrderDto) {
    const normalizedPredictionId =
      typeof dto.predictionId === 'string' ? dto.predictionId.trim() : '';
    if (!normalizedPredictionId) {
      throw new BadRequestException(
        'predictionId is required; purchase orders must originate from a completed demand prediction.',
      );
    }

    const seenProducts = new Set<string>();
    for (const item of dto.items) {
      if (seenProducts.has(item.productId)) {
        throw new BadRequestException(
          `Duplicate product ${item.productId} in purchase order items.`,
        );
      }
      seenProducts.add(item.productId);
    }

    const po = await this.prisma.$transaction(async (tx) => {
      const [supplier, store] = await Promise.all([
        tx.supplier.findUnique({ where: { id: dto.supplierId } }),
        tx.store.findUnique({ where: { id: dto.storeId } }),
      ]);

      if (!supplier) {
        throw new NotFoundException(`Supplier ${dto.supplierId} was not found.`);
      }
      if (!supplier.active) {
        throw new BadRequestException(
          `Supplier ${dto.supplierId} is inactive and cannot receive purchase orders.`,
        );
      }
      if (!store) {
        throw new NotFoundException(`Store ${dto.storeId} was not found.`);
      }
      if (!store.active) {
        throw new BadRequestException(
          `Store ${dto.storeId} is inactive and cannot receive purchase orders.`,
        );
      }

      const predictionRecord = await tx.predictionHistory.findUnique({
        where: { id: normalizedPredictionId },
      });
      if (!predictionRecord) {
        throw new NotFoundException(
          `Prediction ${normalizedPredictionId} was not found.`,
        );
      }
      if (
        predictionRecord.recommendedOrderQty === null ||
        predictionRecord.recommendedOrderQty === undefined ||
        !Number.isFinite(Number(predictionRecord.predictedDemand))
      ) {
        throw new BadRequestException(
          `Prediction ${normalizedPredictionId} is incomplete and cannot originate a purchase order.`,
        );
      }
      if (predictionRecord.storeId !== dto.storeId) {
        throw new BadRequestException(
          `Prediction ${normalizedPredictionId} targets store ${predictionRecord.storeId}, not ${dto.storeId}.`,
        );
      }
      if (!seenProducts.has(predictionRecord.productId)) {
        throw new BadRequestException(
          `Purchase order linked to prediction ${normalizedPredictionId} must include product ${predictionRecord.productId}.`,
        );
      }
      const predictionSnapshot = {
        predictionId: predictionRecord.id,
        productId: predictionRecord.productId,
        storeId: predictionRecord.storeId,
        forecastDate: predictionRecord.forecastDate,
        predictedDemand: Number(predictionRecord.predictedDemand),
        rawPredictedDemand:
          predictionRecord.rawPredictedDemand === null
            ? null
            : Number(predictionRecord.rawPredictedDemand),
        currentInventory: predictionRecord.currentInventory,
        safetyStock: Number(predictionRecord.safetyStock),
        safetyStockSource: predictionRecord.safetyStockSource,
        recommendedOrderQty: predictionRecord.recommendedOrderQty,
        modelIdentifier: predictionRecord.modelIdentifier,
        createdAt: predictionRecord.createdAt,
      };

      let maxLeadTimeDays: number | null = null;
      let totalAmount = 0;
      const itemsToCreate: Array<{
        productId: string;
        recommendedQuantity: number | null;
        orderedQuantity: number;
        unitPrice: number | null;
        lineTotal: number;
      }> = [];

      for (const item of dto.items) {
        const [product, productSupplier] = await Promise.all([
          tx.product.findUnique({ where: { id: item.productId } }),
          tx.productSupplier.findUnique({
            where: {
              productId_supplierId: {
                productId: item.productId,
                supplierId: dto.supplierId,
              },
            },
          }),
        ]);

        if (!product) {
          throw new NotFoundException(`Product ${item.productId} was not found.`);
        }
        if (!product.active) {
          throw new BadRequestException(
            `Product ${item.productId} is inactive and cannot be ordered.`,
          );
        }
        if (!productSupplier || !productSupplier.active) {
          throw new BadRequestException(
            `Product ${item.productId} is not actively supplied by supplier ${dto.supplierId}.`,
          );
        }

        const effectiveUnitPrice =
          item.unitPrice !== undefined
            ? item.unitPrice
            : productSupplier.unitPrice !== null
              ? Number(productSupplier.unitPrice)
              : null;

        const lineTotal =
          effectiveUnitPrice !== null
            ? Math.round(effectiveUnitPrice * item.orderedQuantity * 100) / 100
            : 0;
        totalAmount = Math.round((totalAmount + lineTotal) * 100) / 100;

        const itemLeadTime =
          productSupplier.leadTimeDays ?? supplier.leadTimeDays ?? null;
        if (
          itemLeadTime !== null &&
          (maxLeadTimeDays === null || itemLeadTime > maxLeadTimeDays)
        ) {
          maxLeadTimeDays = itemLeadTime;
        }

        const recommendedQuantity =
          predictionRecord && predictionRecord.productId === item.productId
            ? predictionRecord.recommendedOrderQty
            : null;

        itemsToCreate.push({
          productId: item.productId,
          recommendedQuantity,
          orderedQuantity: item.orderedQuantity,
          unitPrice: effectiveUnitPrice,
          lineTotal,
        });
      }

      const orderDate = new Date();
      let expectedDeliveryDate: Date | null = null;
      if (dto.expectedDeliveryDate) {
        expectedDeliveryDate = new Date(
          `${dto.expectedDeliveryDate}T00:00:00.000Z`,
        );
      } else if (maxLeadTimeDays !== null) {
        expectedDeliveryDate = new Date(
          orderDate.getTime() + maxLeadTimeDays * 24 * 60 * 60 * 1000,
        );
      }

      return tx.purchaseOrder.create({
        data: {
          poNumber: this.generatePoNumber(orderDate),
          supplierId: dto.supplierId,
          storeId: dto.storeId,
          predictionId: normalizedPredictionId,
          orderDate,
          expectedDeliveryDate,
          status: PurchaseOrderStatus.DRAFT,
          totalAmount,
          notes: dto.notes ?? null,
          predictionSnapshot,
          items: {
            create: itemsToCreate,
          },
        },
        include: PURCHASE_ORDER_INCLUDE,
      });
    });

    return this.serialize(po);
  }

  async transitionStatus(id: string, targetStatus: PurchaseOrderStatus) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.purchaseOrder.findUnique({
        where: { id },
        include: {
          supplier: true,
          store: true,
          items: { include: { product: true } },
        },
      });
      if (!existing) {
        throw new NotFoundException(`Purchase order ${id} was not found.`);
      }

      const allowed = ALLOWED_MANUAL_TRANSITIONS[existing.status] || [];
      if (!allowed.includes(targetStatus)) {
        throw new ConflictException(
          `Invalid purchase order transition from ${existing.status} to ${targetStatus}.`,
        );
      }

      if (
        targetStatus === PurchaseOrderStatus.APPROVED ||
        targetStatus === PurchaseOrderStatus.ORDERED
      ) {
        if (existing.supplier && !existing.supplier.active) {
          throw new BadRequestException(
            `Supplier ${existing.supplierId} is inactive and cannot proceed to ${targetStatus}.`,
          );
        }
        if (existing.store && !existing.store.active) {
          throw new BadRequestException(
            `Store ${existing.storeId} is inactive and cannot proceed to ${targetStatus}.`,
          );
        }
        for (const item of existing.items ?? []) {
          if (item.product && !item.product.active) {
            throw new BadRequestException(
              `Product ${item.productId} is inactive and cannot proceed to ${targetStatus}.`,
            );
          }
          const link = await tx.productSupplier.findUnique({
            where: {
              productId_supplierId: {
                productId: item.productId,
                supplierId: existing.supplierId,
              },
            },
          });
          if (!link || !link.active) {
            throw new BadRequestException(
              `Product ${item.productId} is no longer actively supplied by ${existing.supplierId}.`,
            );
          }
        }
      }

      const now = new Date();
      return tx.purchaseOrder.update({
        where: { id },
        data: {
          status: targetStatus,
          ...(targetStatus === PurchaseOrderStatus.APPROVED
            ? { approvedAt: now }
            : {}),
          ...(targetStatus === PurchaseOrderStatus.ORDERED
            ? { orderedAt: now }
            : {}),
          ...(targetStatus === PurchaseOrderStatus.CANCELLED
            ? { cancelledAt: now }
            : {}),
        },
        include: PURCHASE_ORDER_INCLUDE,
      });
    });

    return this.serialize(updated);
  }

  approve(id: string) {
    return this.transitionStatus(id, PurchaseOrderStatus.APPROVED);
  }

  markOrdered(id: string) {
    return this.transitionStatus(id, PurchaseOrderStatus.ORDERED);
  }

  cancel(id: string) {
    return this.transitionStatus(id, PurchaseOrderStatus.CANCELLED);
  }
}
