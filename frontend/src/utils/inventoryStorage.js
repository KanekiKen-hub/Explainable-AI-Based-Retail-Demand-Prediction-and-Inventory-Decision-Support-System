const INVENTORY_STORAGE_KEY = 'retail_inventory_predictions';

export function loadPersistedInventoryEntries() {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Failed to read persisted inventory entries:', error);
    return [];
  }
}

export function savePersistedInventoryEntry(entry) {
  if (typeof window === 'undefined') return [];

  try {
    const currentEntries = loadPersistedInventoryEntries();
    const normalizedEntry = {
      ...entry,
      id: entry.id || `PRED-${Date.now()}`,
    };

    const filteredEntries = currentEntries.filter((current) => {
      const sameStore = current.store === normalizedEntry.store;
      const sameProduct = current.product === normalizedEntry.product;
      return !(sameStore && sameProduct);
    });

    const nextEntries = [normalizedEntry, ...filteredEntries].slice(0, 25);
    window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(nextEntries));
    return nextEntries;
  } catch (error) {
    console.error('Failed to save persisted inventory entry:', error);
    return loadPersistedInventoryEntries();
  }
}

export function mergeInventoryData(baseItems = []) {
  const persistedItems = loadPersistedInventoryEntries();
  return [...baseItems, ...persistedItems];
}
