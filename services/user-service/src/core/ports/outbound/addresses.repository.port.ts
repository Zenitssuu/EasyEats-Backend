import type { Address } from '../../domains/address.domain';

export type AddressesRepositoryPort = {
  listByUser(userId: string): Promise<Address[]>;
  findById(userId: string, id: string): Promise<Address | null>;
  countByUser(userId: string): Promise<number>;
  insert(address: Address): Promise<Address>;
  update(address: Address): Promise<Address>;
  delete(userId: string, id: string): Promise<void>;
  clearDefault(userId: string, exceptId?: string): Promise<void>;
};
