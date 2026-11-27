import { AddressDraft } from '../../../../../core/domains/address.domain';

export const CreateAddressBody = AddressDraft;

export const UpdateAddressBody = AddressDraft.partial();
