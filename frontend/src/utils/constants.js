import PRODUCT_CATEGORIES from '../../../shared/product-categories.json' with { type: 'json' };

export const DEFAULT_SAFETY_STOCK = 20;

export const CATEGORIES = [
  'Electronics',
  'Clothing',
  'Groceries',
  'Toys',
  'Furniture',
];

export const REGIONS = ['North', 'South', 'East', 'West'];

export const SEASONS = ['Winter', 'Spring', 'Summer', 'Autumn'];

export const WEATHER_CONDITIONS = ['Sunny', 'Cloudy', 'Rainy', 'Snowy'];

export const STORES = [
  { id: 'S001', name: 'S001 - Downtown Flagship Store', region: 'North' },
  { id: 'S002', name: 'S002 - Suburban Metro Mall', region: 'South' },
  { id: 'S003', name: 'S003 - West End Outlet Center', region: 'West' },
  { id: 'S004', name: 'S004 - East Valley Hypermarket', region: 'East' },
  { id: 'S005', name: 'S005 - Central Business Plaza', region: 'North' },
];

export const PRODUCTS = [
  { id: 'P0001', name: 'P0001 - Smartphone Ultra 5G', category: PRODUCT_CATEGORIES.P0001, defaultPrice: 799, defaultCompetitor: 820, predictionDefaultPrice: 15.75, predictionDefaultCompetitor: 16.205 },
  { id: 'P0002', name: 'P0002 - Premium Wireless Earbuds', category: PRODUCT_CATEGORIES.P0002, defaultPrice: 129, defaultCompetitor: 135, predictionDefaultPrice: 38.97, predictionDefaultCompetitor: 40.035 },
  { id: 'P0003', name: 'P0003 - Smart 4K Ultra HD TV 55"', category: PRODUCT_CATEGORIES.P0003, defaultPrice: 499, defaultCompetitor: 520, predictionDefaultPrice: 75.78, predictionDefaultCompetitor: 77.025 },
  { id: 'P0004', name: 'P0004 - Classic Cotton Crew T-Shirt', category: PRODUCT_CATEGORIES.P0004, defaultPrice: 24, defaultCompetitor: 22, predictionDefaultPrice: 40.64, predictionDefaultCompetitor: 41.33 },
  { id: 'P0005', name: 'P0005 - Slim-Fit Denim Jeans', category: PRODUCT_CATEGORIES.P0005, defaultPrice: 59, defaultCompetitor: 65, predictionDefaultPrice: 57.48, predictionDefaultCompetitor: 57.78 },
  { id: 'P0006', name: 'P0006 - Thermal Winter Parka', category: PRODUCT_CATEGORIES.P0006, defaultPrice: 149, defaultCompetitor: 160, predictionDefaultPrice: 42.82, predictionDefaultCompetitor: 44.375 },
  { id: 'P0007', name: 'P0007 - Organic Whole Milk (1 Gallon)', category: PRODUCT_CATEGORIES.P0007, defaultPrice: 4.5, defaultCompetitor: 4.8, predictionDefaultPrice: 26.525, predictionDefaultCompetitor: 27.26 },
  { id: 'P0008', name: 'P0008 - Artisan Sourdough Bread', category: PRODUCT_CATEGORIES.P0008, defaultPrice: 3.8, defaultCompetitor: 3.5, predictionDefaultPrice: 62.56, predictionDefaultCompetitor: 63.67 },
  { id: 'P0009', name: 'P0009 - Roasted Arabica Coffee Beans (1kg)', category: PRODUCT_CATEGORIES.P0009, defaultPrice: 18, defaultCompetitor: 19, predictionDefaultPrice: 83.585, predictionDefaultCompetitor: 83.72 },
  { id: 'P0010', name: 'P0010 - Building Blocks Robotics Kit', category: PRODUCT_CATEGORIES.P0010, defaultPrice: 45, defaultCompetitor: 48, predictionDefaultPrice: 58.76, predictionDefaultCompetitor: 60.03 },
  { id: 'P0011', name: 'P0011 - Plush Stuffed Animal Toy', category: PRODUCT_CATEGORIES.P0011, defaultPrice: 19, defaultCompetitor: 18, predictionDefaultPrice: 94.41, predictionDefaultCompetitor: 95.565 },
  { id: 'P0012', name: 'P0012 - Board Game Strategy Edition', category: PRODUCT_CATEGORIES.P0012, defaultPrice: 34, defaultCompetitor: 35, predictionDefaultPrice: 92.31, predictionDefaultCompetitor: 93.905 },
  { id: 'P0013', name: 'P0013 - Ergonomic Mesh Desk Chair', category: PRODUCT_CATEGORIES.P0013, defaultPrice: 189, defaultCompetitor: 199, predictionDefaultPrice: 31.075, predictionDefaultCompetitor: 31.98 },
  { id: 'P0014', name: 'P0014 - Minimalist Solid Wood Desk', category: PRODUCT_CATEGORIES.P0014, defaultPrice: 249, defaultCompetitor: 260, predictionDefaultPrice: 116.495, predictionDefaultCompetitor: 117.905 },
  { id: 'P0015', name: 'P0015 - Modern Bookshelf 5-Tier', category: PRODUCT_CATEGORIES.P0015, defaultPrice: 119, defaultCompetitor: 125, predictionDefaultPrice: 65.855, predictionDefaultCompetitor: 67.06 },
  { id: 'P0016', name: 'P0016 - High-Performance Laptop 16GB', category: PRODUCT_CATEGORIES.P0016, defaultPrice: 999, defaultCompetitor: 1049, predictionDefaultPrice: 80.87, predictionDefaultCompetitor: 81.475 },
  { id: 'P0017', name: 'P0017 - Athletic Performance Shoes', category: PRODUCT_CATEGORIES.P0017, defaultPrice: 85, defaultCompetitor: 90, predictionDefaultPrice: 34.965, predictionDefaultCompetitor: 35.955 },
  { id: 'P0018', name: 'P0018 - Cold-Pressed Extra Virgin Olive Oil', category: PRODUCT_CATEGORIES.P0018, defaultPrice: 16, defaultCompetitor: 17, predictionDefaultPrice: 60.125, predictionDefaultCompetitor: 61.86 },
  { id: 'P0019', name: 'P0019 - Remote Controlled Racing Drone', category: PRODUCT_CATEGORIES.P0019, defaultPrice: 79, defaultCompetitor: 85, predictionDefaultPrice: 83.28, predictionDefaultCompetitor: 84.595 },
  { id: 'P0020', name: 'P0020 - Convertible Futon Sofa Bed', category: PRODUCT_CATEGORIES.P0020, defaultPrice: 349, defaultCompetitor: 380, predictionDefaultPrice: 102.855, predictionDefaultCompetitor: 101.865 },
];
