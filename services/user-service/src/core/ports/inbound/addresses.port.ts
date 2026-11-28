import type { Address, AddressDraft, AddressPatch } from '../../domains/address.domain';

export type AddressesServicePort = {
  list(subject: string): Promise<Address[]>;
  add(subject: string, draft: AddressDraft): Promise<Address>;
  update(subject: string, addressId: string, patch: AddressPatch): Promise<Address>;
  remove(subject: string, addressId: string): Promise<void>;
  setDefault(subject: string, addressId: string): Promise<Address>;
};
