export interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

/** Backwards-compatible alias for the customer directory contract. */
export type DirectoryCustomer = CustomerRecord;

export interface CustomerRow extends CustomerRecord {
  createdAt: Date;
  updatedAt: Date;
}
