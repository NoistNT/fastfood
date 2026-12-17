export interface DirectoryCustomer {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

export interface CustomerRow extends DirectoryCustomer {
  createdAt: Date;
  updatedAt: Date;
}
