import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { StoresService } from './stores.service.js';
import { CreateStoreDto } from './dto/create-store.dto.js';
import { SetStoreActiveDto } from './dto/set-store-active.dto.js';

describe('StoresService', () => {
  const sampleStore = {
    id: 'S001',
    name: 'Downtown Flagship Store',
    region: 'North',
    location: 'Metropolitan Hub',
    active: true,
    createdAt: new Date('2026-11-28T00:00:00Z'),
    updatedAt: new Date('2026-11-28T00:00:00Z'),
  };

  function createPrismaMock() {
    return {
      store: {
        findMany: vi.fn().mockResolvedValue([sampleStore]),
        findUnique: vi.fn().mockResolvedValue(sampleStore),
        create: vi.fn().mockResolvedValue(sampleStore),
        update: vi.fn().mockResolvedValue(sampleStore),
      },
    } as any;
  }

  it('lists stores and maps location to city', async () => {
    const prisma = createPrismaMock();
    const stores = await new StoresService(prisma).getStores(true);
    expect(prisma.store.findMany).toHaveBeenCalledWith({
      where: { active: true },
      orderBy: { id: 'asc' },
    });
    expect(stores[0].city).toBe('Metropolitan Hub');
  });

  it('throws NotFoundException for unknown store and ConflictException for duplicate create', async () => {
    const prisma = createPrismaMock();
    const service = new StoresService(prisma);

    const dto = plainToInstance(CreateStoreDto, {
      id: 'S006',
      name: 'Airport Kiosk',
      region: 'East',
    });
    expect(await validate(dto)).toEqual([]);
    await expect(service.create(dto)).rejects.toThrow(ConflictException);

    prisma.store.findUnique.mockResolvedValueOnce(null);
    await expect(service.getStore('S999')).rejects.toThrow(NotFoundException);
  });

  it('updates active flag and validates SetStoreActiveDto', async () => {
    const prisma = createPrismaMock();
    prisma.store.update.mockResolvedValueOnce({ ...sampleStore, active: false });
    const updated = await new StoresService(prisma).setActive('S001', false);
    expect(updated.active).toBe(false);

    const invalid = plainToInstance(SetStoreActiveDto, { active: 1 });
    expect((await validate(invalid)).length).toBeGreaterThan(0);

    const valid = plainToInstance(SetStoreActiveDto, { active: true });
    expect(await validate(valid)).toEqual([]);
  });
});
