export type Customer = {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postcode: string;
  phone: string;
  email: string;
};

export function uniqueEmail(prefix = 'qa.aarin'): string {
  const random = Math.random().toString(36).slice(2, 7);
  return `${prefix}.${Date.now()}.${random}@example.com`;
}

export function strongPassword(): string {
  return `Qa@Aarin!${Math.random().toString(36).slice(2, 8)}X9`;
}

export function buildCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    firstName: 'Teste',
    lastName: 'Automação',
    address: 'Avenida Paulista, 1000',
    city: 'São Paulo',
    postcode: '01310-100',
    phone: '11999999999',
    email: uniqueEmail(),
    ...overrides,
  };
}
