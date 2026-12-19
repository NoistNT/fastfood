import type { Locator } from '@playwright/test';

import { expect } from '@playwright/test';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function requireBoundingBox(locator: Locator): Promise<BoundingBox> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) throw new Error('Expected locator to have a bounding box');
  return box;
}
