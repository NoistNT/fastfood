import type { CustomerRecord } from '@/modules/customers/types';

export const customers: CustomerRecord[] = [
  {
    id: 'c1',
    name: 'Ana',
    phoneNumber: '5491123456789',
    address: 'Calle 1',
    notes: 'Portón verde',
  },
  {
    id: 'c2',
    name: 'Beto',
    phoneNumber: null,
    address: null,
    notes: null,
  },
];

export function searchResponse(list: CustomerRecord[] = customers) {
  return {
    ok: true,
    json: () => Promise.resolve({ data: { customers: list } }),
  };
}
