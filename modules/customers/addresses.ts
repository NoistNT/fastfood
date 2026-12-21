import type { CustomerAddress, CustomerAddressInput } from '@/modules/customers/types';

/** At or above this Dice token similarity a saved address is prompted as similar. */
export const CUSTOMER_ADDRESS_SIMILARITY_THRESHOLD = 0.6;

/** A saved-address id in a customer update does not belong to that customer. */
export class CustomerAddressNotFoundError extends Error {
  readonly addressId: string;

  constructor(addressId: string) {
    super('Saved address not found for this customer');
    this.name = 'CustomerAddressNotFoundError';
    this.addressId = addressId;
  }
}

export interface SimilarSavedAddress {
  address: CustomerAddress;
  score: number;
}

export interface CustomerAddressPlan {
  creates: CustomerAddress[];
  updates: CustomerAddress[];
  deletes: string[];
  final: CustomerAddress[];
  consumePendingDirections: boolean;
}

function tokenizeAddress(address: string): string[] {
  return address
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

/** Canonical comparison form: case/accents/punctuation/whitespace insensitive. */
export function normalizeAddress(address: string): string {
  return tokenizeAddress(address).join(' ');
}

/** Exact normalized duplicate check (blank addresses never match). */
export function addressesMatch(a: string, b: string): boolean {
  const left = normalizeAddress(a);
  return left.length > 0 && left === normalizeAddress(b);
}

/** Dice token similarity over normalized address tokens, in [0, 1]. */
export function addressSimilarity(a: string, b: string): number {
  const left = new Set(tokenizeAddress(a));
  const right = new Set(tokenizeAddress(b));
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared += 1;
  }
  return (2 * shared) / (left.size + right.size);
}

export function findExactSavedAddress(
  addresses: readonly CustomerAddress[],
  address: string,
  options: { excludeId?: string } = {}
): CustomerAddress | undefined {
  const normalized = normalizeAddress(address);
  if (!normalized) return undefined;
  return addresses.find(
    (candidate) =>
      candidate.id !== options.excludeId && normalizeAddress(candidate.address) === normalized
  );
}

export function findSimilarSavedAddresses(
  addresses: readonly CustomerAddress[],
  address: string,
  options: { excludeId?: string; threshold?: number } = {}
): SimilarSavedAddress[] {
  const normalized = normalizeAddress(address);
  if (!normalized) return [];
  const threshold = options.threshold ?? CUSTOMER_ADDRESS_SIMILARITY_THRESHOLD;
  return addresses
    .filter(
      (candidate) =>
        candidate.id !== options.excludeId && normalizeAddress(candidate.address) !== normalized
    )
    .map((candidate) => ({
      address: candidate,
      score: addressSimilarity(address, candidate.address),
    }))
    .filter((entry) => entry.score >= threshold)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.address.isDefault !== b.address.isDefault) return a.address.isDefault ? -1 : 1;
      return a.address.id.localeCompare(b.address.id);
    });
}

/** Usual (default) saved address, falling back to the first saved address. */
export function getUsualAddress(addresses: readonly CustomerAddress[]): CustomerAddress | null {
  return addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;
}

/** Saved addresses in display order: usual first, remaining order preserved. */
export function sortAddressesUsualFirst(addresses: readonly CustomerAddress[]): CustomerAddress[] {
  return [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

function cleanDirections(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

/**
 * Reconciles a customer's current saved addresses against the desired full
 * list: edits rows with matching ids, creates new rows, deletes omitted rows,
 * collapses exact normalized duplicates onto the existing row, enforces one
 * usual address, and consumes legacy pending directions on the first address.
 */
export function reconcileCustomerAddresses(
  current: readonly CustomerAddress[],
  desired: readonly CustomerAddressInput[],
  options: {
    pendingDirections?: string | null;
    createId?: () => string;
  } = {}
): CustomerAddressPlan {
  const createId = options.createId ?? (() => crypto.randomUUID());
  const currentById = new Map(current.map((address) => [address.id, address]));
  const currentByNormalized = new Map<string, CustomerAddress>();
  for (const address of current) {
    const normalized = normalizeAddress(address.address);
    if (normalized && !currentByNormalized.has(normalized)) {
      currentByNormalized.set(normalized, address);
    }
  }

  interface FinalEntry {
    existing?: CustomerAddress;
    address: string;
    directions: string;
    explicitDefault: boolean;
  }

  const entries: FinalEntry[] = [];
  const entriesByNormalized = new Map<string, FinalEntry>();

  for (const input of desired) {
    const address = input.address.trim();
    if (!address) continue;
    const normalized = normalizeAddress(address);

    let existing: CustomerAddress | undefined;
    let editedExisting = false;
    if (input.id !== undefined) {
      existing = currentById.get(input.id);
      if (!existing) throw new CustomerAddressNotFoundError(input.id);
      const normalizedOwner = currentByNormalized.get(normalized);
      if (normalizedOwner && normalizedOwner.id !== existing.id) {
        existing = normalizedOwner;
      } else {
        editedExisting = true;
      }
    } else {
      existing = currentByNormalized.get(normalized);
    }

    const existingEntry = entriesByNormalized.get(normalized);
    if (existingEntry) {
      if (input.isDefault) existingEntry.explicitDefault = true;
      continue;
    }

    const entry: FinalEntry = existing
      ? {
          existing,
          address: editedExisting ? address : existing.address,
          directions: editedExisting
            ? input.directions === undefined
              ? existing.directions
              : cleanDirections(input.directions)
            : existing.directions,
          explicitDefault: Boolean(input.isDefault),
        }
      : {
          existing: undefined,
          address,
          directions: cleanDirections(input.directions),
          explicitDefault: Boolean(input.isDefault),
        };
    entries.push(entry);
    entriesByNormalized.set(normalized, entry);
  }

  const pendingDirections = cleanDirections(options.pendingDirections);
  const consumePendingDirections =
    current.length === 0 && entries.length > 0 && pendingDirections.length > 0;
  if (consumePendingDirections) {
    const first = entries[0];
    if (first && !first.existing && first.directions.length === 0) {
      first.directions = pendingDirections;
    }
  }

  let defaultIndex = entries.findIndex((entry) => entry.explicitDefault);
  if (defaultIndex === -1) {
    const currentDefault = current.find((address) => address.isDefault);
    if (currentDefault) {
      defaultIndex = entries.findIndex((entry) => entry.existing?.id === currentDefault.id);
    }
    if (defaultIndex === -1) {
      for (const currentAddress of current) {
        const remainingIndex = entries.findIndex(
          (entry) => entry.existing?.id === currentAddress.id
        );
        if (remainingIndex !== -1) {
          defaultIndex = remainingIndex;
          break;
        }
      }
    }
    if (defaultIndex === -1 && entries.length > 0) defaultIndex = 0;
  }

  const final: CustomerAddress[] = [];
  const creates: CustomerAddress[] = [];
  const updates: CustomerAddress[] = [];

  entries.forEach((entry, index) => {
    const isDefault = index === defaultIndex;
    if (entry.existing) {
      const address: CustomerAddress = {
        id: entry.existing.id,
        address: entry.address,
        directions: entry.directions,
        isDefault,
      };
      final.push(address);
      if (
        address.address !== entry.existing.address ||
        address.directions !== entry.existing.directions
      ) {
        updates.push(address);
      }
      return;
    }
    const address: CustomerAddress = {
      id: createId(),
      address: entry.address,
      directions: entry.directions,
      isDefault,
    };
    final.push(address);
    creates.push(address);
  });

  const finalIds = new Set(final.map((address) => address.id));
  const deletes = current
    .filter((address) => !finalIds.has(address.id))
    .map((address) => address.id);

  return { creates, updates, deletes, final, consumePendingDirections };
}
