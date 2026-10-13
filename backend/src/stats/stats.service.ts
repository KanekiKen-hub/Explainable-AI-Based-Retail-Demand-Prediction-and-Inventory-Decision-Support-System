import { Injectable } from '@nestjs/common';

export interface DashboardStats {
  kpis: {
    totalRecords: number;
    totalStores: number;
    totalProducts: number;
    avgDemand: number;
    avgInventory: number;
    activePromotionsPercent: number;
  };
  monthlyTrend: Array<{ month: string; demand: number }>;
  categoryBreakdown: Array<{ category: string; demand: number; percentage: number }>;
  regionBreakdown: Array<{ region: string; demand: number; percentage: number }>;
  seasonalDemand: Array<{ season: string; avgDemand: number }>;
  inventoryOverview: Array<{
    id: string;
    product: string;
    store: string;
    currentStock: number;
    predictedDemand: number;
    safetyStock: number;
    recommendedOrder: number;
    status: 'HEALTHY_STOCK' | 'LOW_STOCK' | 'REORDER_RECOMMENDED' | 'OVERSTOCK';
  }>;
}

@Injectable()
export class StatsService {
  getStats(): DashboardStats {
    return {
      kpis: {
        totalRecords: 76000,
        totalStores: 5,
        totalProducts: 20,
        avgDemand: 104,
        avgInventory: 301,
        activePromotionsPercent: 38,
      },
      monthlyTrend: [
        { month: 'Jan', demand: 82 },
        { month: 'Feb', demand: 88 },
        { month: 'Mar', demand: 95 },
        { month: 'Apr', demand: 104 },
        { month: 'May', demand: 98 },
        { month: 'Jun', demand: 112 },
        { month: 'Jul', demand: 120 },
        { month: 'Aug', demand: 115 },
        { month: 'Sep', demand: 108 },
        { month: 'Oct', demand: 125 },
        { month: 'Nov', demand: 142 },
        { month: 'Dec', demand: 168 },
      ],
      categoryBreakdown: [
        { category: 'Electronics', demand: 1450, percentage: 30 },
        { category: 'Clothing', demand: 1120, percentage: 23 },
        { category: 'Groceries', demand: 980, percentage: 20 },
        { category: 'Toys', demand: 740, percentage: 15 },
        { category: 'Furniture', demand: 610, percentage: 12 },
      ],
      regionBreakdown: [
        { region: 'North', demand: 35, percentage: 35 },
        { region: 'South', demand: 28, percentage: 28 },
        { region: 'East', demand: 22, percentage: 22 },
        { region: 'West', demand: 15, percentage: 15 },
      ],
      seasonalDemand: [
        { season: 'Winter', avgDemand: 142 },
        { season: 'Spring', avgDemand: 98 },
        { season: 'Summer', avgDemand: 110 },
        { season: 'Autumn', avgDemand: 128 },
      ],
      inventoryOverview: [
        {
          id: 'INV-001',
          product: 'P0001 (Smartphone Pro)',
          store: 'S001 (Downtown Flagship)',
          currentStock: 45,
          predictedDemand: 110,
          safetyStock: 20,
          recommendedOrder: 85,
          status: 'REORDER_RECOMMENDED',
        },
        {
          id: 'INV-002',
          product: 'P0002 (Cotton Casual T-Shirt)',
          store: 'S002 (Suburban Mall)',
          currentStock: 180,
          predictedDemand: 95,
          safetyStock: 20,
          recommendedOrder: 0,
          status: 'HEALTHY_STOCK',
        },
        {
          id: 'INV-003',
          product: 'P0003 (Organic Whole Milk)',
          store: 'S001 (Downtown Flagship)',
          currentStock: 65,
          predictedDemand: 120,
          safetyStock: 25,
          recommendedOrder: 80,
          status: 'LOW_STOCK',
        },
        {
          id: 'INV-004',
          product: 'P0004 (Smart LED TV 55")',
          store: 'S003 (Metro Outlet)',
          currentStock: 320,
          predictedDemand: 70,
          safetyStock: 15,
          recommendedOrder: 0,
          status: 'OVERSTOCK',
        },
        {
          id: 'INV-005',
          product: 'P0005 (Noise-Cancelling Headphones)',
          store: 'S004 (North Ridge Plaza)',
          currentStock: 25,
          predictedDemand: 90,
          safetyStock: 20,
          recommendedOrder: 85,
          status: 'REORDER_RECOMMENDED',
        },
        {
          id: 'INV-006',
          product: 'P0006 (Ergonomic Office Chair)',
          store: 'S005 (West End Galleria)',
          currentStock: 110,
          predictedDemand: 80,
          safetyStock: 15,
          recommendedOrder: 0,
          status: 'HEALTHY_STOCK',
        },
      ],
    };
  }
}
