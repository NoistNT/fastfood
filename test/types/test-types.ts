// Test-specific types used by dashboard workflow tests.

export interface MockOrder {
  id: string;
  total: string;
  status: string;
  createdAt: Date;
}

export interface MockCustomer {
  id: string;
  name: string;
  email: string;
}

export interface MockProduct {
  id: string;
  name: string;
  stock: number;
  minStock: number;
}
