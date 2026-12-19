export interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

export interface CustomerRow extends CustomerRecord {
  createdAt: Date;
  updatedAt: Date;
}
