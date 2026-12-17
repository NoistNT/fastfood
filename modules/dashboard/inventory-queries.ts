import { asc, desc, eq, sql } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { ingredients, inventory } from '@/db/schema';
import { errorMessage, logError } from '@/lib/log-error';

export interface InventoryItem {
  id: string;
  ingredientId: number;
  ingredientName: string;
  quantity: number;
  minThreshold: number;
  unit: string;
  price: string;
  lastUpdated: Date;
}

export interface InventoryStatsData {
  totalItems: number;
  lowStockItems: number;
  totalValue: number;
  outOfStockItems: number;
}

export interface LowStockAlertItem {
  id: string;
  ingredientName: string;
  currentStock: number;
  minThreshold: number;
  unit: string;
}

/**
 * Aggregates inventory counters and stock value from persisted rows.
 * Stock value is quantity × the ingredient's recorded unit price.
 */
export async function getInventoryStats(): Promise<InventoryStatsData> {
  try {
    const rows = await db
      .select({
        quantity: inventory.quantity,
        minThreshold: inventory.minThreshold,
        price: ingredients.price,
      })
      .from(inventory)
      .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id));

    let lowStockItems = 0;
    let outOfStockItems = 0;
    let totalValue = 0;

    for (const row of rows) {
      if (row.quantity === 0) {
        outOfStockItems += 1;
      } else if (row.quantity <= row.minThreshold) {
        lowStockItems += 1;
      }
      const unitPrice = Number.parseFloat(row.price);
      if (Number.isFinite(unitPrice)) {
        totalValue += row.quantity * unitPrice;
      }
    }

    return {
      totalItems: rows.length,
      lowStockItems,
      totalValue,
      outOfStockItems,
    };
  } catch (error) {
    logError('inventory', 'Inventory stats query failed', { cause: errorMessage(error) });
    return { totalItems: 0, lowStockItems: 0, totalValue: 0, outOfStockItems: 0 };
  }
}

/**
 * Inventory rows for the management table, most recently updated first.
 */
export async function getInventoryItems(): Promise<InventoryItem[]> {
  return await db
    .select({
      id: inventory.id,
      ingredientId: inventory.ingredientId,
      ingredientName: ingredients.name,
      quantity: inventory.quantity,
      minThreshold: inventory.minThreshold,
      unit: inventory.unit,
      price: ingredients.price,
      lastUpdated: inventory.lastUpdated,
    })
    .from(inventory)
    .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id))
    .orderBy(desc(inventory.lastUpdated));
}

/**
 * Items at or below their minimum threshold are the actionable stock alerts.
 * Ordered most depleted first so the table matches the alert panel.
 */
export async function getLowStockAlerts(): Promise<LowStockAlertItem[]> {
  try {
    return await db
      .select({
        id: inventory.id,
        ingredientName: ingredients.name,
        currentStock: inventory.quantity,
        minThreshold: inventory.minThreshold,
        unit: inventory.unit,
      })
      .from(inventory)
      .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id))
      .where(sql`${inventory.quantity} <= ${inventory.minThreshold}`)
      .orderBy(asc(inventory.quantity));
  } catch (error) {
    logError('inventory', 'Low stock alerts query failed', { cause: errorMessage(error) });
    return [];
  }
}
