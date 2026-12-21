import type { CustomerRecord } from '@/modules/customers/types';

export const customers: CustomerRecord[] = [
  {
    id: 'c1',
    name: 'Ana',
    phoneNumber: '5491123456789',
    addresses: [
      {
        id: 'a1',
        address: 'Calle 1',
        directions: 'Portón verde',
        isDefault: true,
      },
    ],
  },
  {
    id: 'c2',
    name: 'Beto',
    phoneNumber: null,
    addresses: [],
  },
];

export function searchResponse(list: CustomerRecord[] = customers) {
  return {
    ok: true,
    json: () => Promise.resolve({ data: { customers: list } }),
  };
}
