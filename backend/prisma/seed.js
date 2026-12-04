import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const products = [
  ['P0001', 'Smartphone Ultra 5G', 'Electronics', 'P0001', '799', '820'],
  ['P0002', 'Premium Wireless Earbuds', 'Electronics', 'P0002', '129', '135'],
  ['P0003', 'Smart 4K Ultra HD TV 55"', 'Electronics', 'P0003', '499', '520'],
  ['P0004', 'Classic Cotton Crew T-Shirt', 'Clothing', 'P0004', '24', '22'],
  ['P0005', 'Slim-Fit Denim Jeans', 'Clothing', 'P0005', '59', '65'],
  ['P0006', 'Thermal Winter Parka', 'Clothing', 'P0006', '149', '160'],
  ['P0007', 'Organic Whole Milk (1 Gallon)', 'Groceries', 'P0007', '4.5', '4.8'],
  ['P0008', 'Artisan Sourdough Bread', 'Groceries', 'P0008', '3.8', '3.5'],
  ['P0009', 'Roasted Arabica Coffee Beans (1kg)', 'Groceries', 'P0009', '18', '19'],
  ['P0010', 'Building Blocks Robotics Kit', 'Toys', 'P0010', '45', '48'],
  ['P0011', 'Plush Stuffed Animal Toy', 'Toys', 'P0011', '19', '18'],
  ['P0012', 'Board Game Strategy Edition', 'Toys', 'P0012', '34', '35'],
  ['P0013', 'Ergonomic Mesh Desk Chair', 'Furniture', 'P0013', '189', '199'],
  ['P0014', 'Minimalist Solid Wood Desk', 'Furniture', 'P0014', '249', '260'],
  ['P0015', 'Modern Bookshelf 5-Tier', 'Furniture', 'P0015', '119', '125'],
  ['P0016', 'High-Performance Laptop 16GB', 'Electronics', 'P0016', '999', '1049'],
  ['P0017', 'Athletic Performance Shoes', 'Clothing', 'P0017', '85', '90'],
  ['P0018', 'Cold-Pressed Extra Virgin Olive Oil', 'Groceries', 'P0018', '16', '17'],
  ['P0019', 'Remote Controlled Racing Drone', 'Toys', 'P0019', '79', '85'],
  ['P0020', 'Convertible Futon Sofa Bed', 'Furniture', 'P0020', '349', '380'],
];

const stores = [
  ['S001', 'Downtown Flagship Store', 'North', 'Metropolitan Hub'],
  ['S002', 'Suburban Metro Mall', 'South', 'Southgate District'],
  ['S003', 'West End Outlet Center', 'West', 'West End Commercial'],
  ['S004', 'East Valley Hypermarket', 'East', 'East Valley'],
  ['S005', 'Central Business Plaza', 'North', 'Central District'],
];

const predictionDefaults = {
  P0001: ['15.75', '16.205'],
  P0002: ['38.97', '40.035'],
  P0003: ['75.78', '77.025'],
  P0004: ['40.64', '41.33'],
  P0005: ['57.48', '57.78'],
  P0006: ['42.82', '44.375'],
  P0007: ['26.525', '27.26'],
  P0008: ['62.56', '63.67'],
  P0009: ['83.585', '83.72'],
  P0010: ['58.76', '60.03'],
  P0011: ['94.41', '95.565'],
  P0012: ['92.31', '93.905'],
  P0013: ['31.075', '31.98'],
  P0014: ['116.495', '117.905'],
  P0015: ['65.855', '67.06'],
  P0016: ['80.87', '81.475'],
  P0017: ['34.965', '35.955'],
  P0018: ['60.125', '61.86'],
  P0019: ['83.28', '84.595'],
  P0020: ['102.855', '101.865'],
};

async function main() {
  for (const [id, name, category, sku, unitPrice, competitorPrice] of products) {
    const defaults = predictionDefaults[id];
    await prisma.product.upsert({
      where: { id },
      update: {
        predictionPrice: defaults?.[0] ?? null,
        predictionCompetitorPrice: defaults?.[1] ?? null,
      },
      create: {
        id,
        name,
        category,
        sku,
        unitPrice,
        competitorPrice,
        predictionPrice: defaults?.[0] ?? null,
        predictionCompetitorPrice: defaults?.[1] ?? null,
        active: true,
      },
    });
  }

  for (const [id, name, region, location] of stores) {
    await prisma.store.upsert({
      where: { id },
      update: {},
      create: { id, name, region, location, active: true },
    });
  }

  // Seed only inventory quantities already present in the existing project.
  const existingInventory = [
    ['P0001', 'S001', 45, 20],
    ['P0002', 'S002', 180, 20],
    ['P0003', 'S001', 65, 25],
    ['P0004', 'S003', 320, 15],
    ['P0005', 'S004', 25, 20],
    ['P0006', 'S005', 110, 15],
  ];

  for (const [productId, storeId, currentStock, safetyStock] of existingInventory) {
    await prisma.inventory.upsert({
      where: { productId_storeId: { productId, storeId } },
      update: {},
      create: {
        productId,
        storeId,
        currentStock,
        reorderLevel: null,
        safetyStock,
      },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
