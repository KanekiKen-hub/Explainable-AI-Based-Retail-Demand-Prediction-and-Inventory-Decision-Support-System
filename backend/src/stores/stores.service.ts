import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStoreDto } from './dto/create-store.dto.js';
import { UpdateStoreDto } from './dto/update-store.dto.js';

/**
 * StoresService
 *
 * Manages persisted retail store records in PostgreSQL via Prisma.
 */
@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  private serialize(store: any) {
    return {
      id: store.id,
      name: store.name,
      region: store.region,
      city: store.location,
      location: store.location,
      active: store.active,
      createdAt: store.createdAt,
      updatedAt: store.updatedAt,
    };
  }

  async getStores(activeOnly = false) {
    const stores = await this.prisma.store.findMany({
      where: activeOnly ? { active: true } : undefined,
      orderBy: { id: 'asc' },
    });
    return stores.map((store) => this.serialize(store));
  }

  async getStore(id: string) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) throw new NotFoundException(`Store ${id} was not found.`);
    return this.serialize(store);
  }

  async create(dto: CreateStoreDto) {
    if (await this.prisma.store.findUnique({ where: { id: dto.id } })) {
      throw new ConflictException(`Store ${dto.id} already exists.`);
    }
    const store = await this.prisma.store.create({ data: dto });
    return this.serialize(store);
  }

  async update(id: string, dto: UpdateStoreDto) {
    await this.getStore(id);
    const store = await this.prisma.store.update({ where: { id }, data: dto });
    return this.serialize(store);
  }

  async setActive(id: string, active: boolean) {
    await this.getStore(id);
    const store = await this.prisma.store.update({
      where: { id },
      data: { active },
    });
    return this.serialize(store);
  }
}
