export interface CustomerAddress {
  id: string;
  address: string;
  directions: string;
  isDefault: boolean;
}

export interface CustomerAddressInput {
  id?: string;
  address: string;
  directions?: string | null;
  isDefault?: boolean;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  addresses: CustomerAddress[];
}

export interface CustomerRow extends CustomerRecord {
  createdAt: Date;
  updatedAt: Date;
}
