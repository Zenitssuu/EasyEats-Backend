import type { Address } from '../../../core/domains/address.domain';
import type { User } from '../../../core/domains/user.domain';

export type SuccessEnvelope<T> = { status: 'Success'; data: T };

export const ok = <T>(data: T): SuccessEnvelope<T> => ({ status: 'Success', data });

export const userDto = (user: User) => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName,
  phone: user.phone,
  roles: user.roles,
  status: user.status,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});

export const addressDto = (address: Address) => ({
  id: address.id,
  label: address.label,
  line1: address.line1,
  line2: address.line2,
  city: address.city,
  state: address.state,
  postalCode: address.postalCode,
  country: address.country,
  latitude: address.latitude,
  longitude: address.longitude,
  isDefault: address.isDefault,
  createdAt: address.createdAt.toISOString(),
  updatedAt: address.updatedAt.toISOString(),
});
