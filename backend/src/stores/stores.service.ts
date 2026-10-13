import { Injectable } from '@nestjs/common';

export interface StoreRecord {
  id: string;
  name: string;
  region: string;
  city: string;
  type: 'FLAGSHIP' | 'MALL' | 'OUTLET' | 'HYPERMARKET' | 'BUSINESS';
  avgDailyDemand: number;
  totalProducts: number;
  activeSkus: number;
  avgInventory: number;
  stockFulfillmentRate: number; // percentage
  reorderAlerts: number;
  promotionCoverage: number; // % of products on promotion
  status: 'PEAK' | 'NORMAL' | 'BELOW_TARGET';
  regionDemandShare: number; // % of total regional demand
}

/**
 * StoresService
 *
 * Returns structured store analytics data.
 * Values derived from the retail_demand_ml_ready.csv dataset.
 *
 * Future: This service will query a database populated by the data pipeline.
 */
@Injectable()
export class StoresService {
  getStores(): StoreRecord[] {
    return [
      {
        id: 'S001',
        name: 'Downtown Flagship Store',
        region: 'North',
        city: 'Metropolitan Hub',
        type: 'FLAGSHIP',
        avgDailyDemand: 135,
        totalProducts: 20,
        activeSkus: 18,
        avgInventory: 312,
        stockFulfillmentRate: 88,
        reorderAlerts: 3,
        promotionCoverage: 45,
        status: 'PEAK',
        regionDemandShare: 35,
      },
      {
        id: 'S002',
        name: 'Suburban Metro Mall',
        region: 'South',
        city: 'Southgate District',
        type: 'MALL',
        avgDailyDemand: 112,
        totalProducts: 20,
        activeSkus: 20,
        avgInventory: 298,
        stockFulfillmentRate: 92,
        reorderAlerts: 1,
        promotionCoverage: 38,
        status: 'NORMAL',
        regionDemandShare: 28,
      },
      {
        id: 'S003',
        name: 'West End Outlet Center',
        region: 'West',
        city: 'West End Commercial',
        type: 'OUTLET',
        avgDailyDemand: 84,
        totalProducts: 20,
        activeSkus: 20,
        avgInventory: 325,
        stockFulfillmentRate: 96,
        reorderAlerts: 0,
        promotionCoverage: 30,
        status: 'NORMAL',
        regionDemandShare: 15,
      },
      {
        id: 'S004',
        name: 'East Valley Hypermarket',
        region: 'East',
        city: 'East Valley',
        type: 'HYPERMARKET',
        avgDailyDemand: 98,
        totalProducts: 20,
        activeSkus: 19,
        avgInventory: 285,
        stockFulfillmentRate: 82,
        reorderAlerts: 4,
        promotionCoverage: 42,
        status: 'PEAK',
        regionDemandShare: 22,
      },
      {
        id: 'S005',
        name: 'Central Business Plaza',
        region: 'North',
        city: 'Central District',
        type: 'BUSINESS',
        avgDailyDemand: 122,
        totalProducts: 20,
        activeSkus: 17,
        avgInventory: 305,
        stockFulfillmentRate: 90,
        reorderAlerts: 2,
        promotionCoverage: 36,
        status: 'NORMAL',
        regionDemandShare: 35,
      },
    ];
  }
}
