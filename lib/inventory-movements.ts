export const MANUAL_INVENTORY_MOVEMENT_TYPES = ['in', 'out', 'adjustment'] as const;

export type ManualInventoryMovementType = (typeof MANUAL_INVENTORY_MOVEMENT_TYPES)[number];
export type InventoryMovementType = ManualInventoryMovementType | 'order';
