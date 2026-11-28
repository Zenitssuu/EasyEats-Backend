import { z } from 'zod';
import { ValidationError } from './errors';

export type AddressLabel = 'HOME' | 'WORK' | 'OTHER';

export type Address = {
  id: string;
  userId: string;
  label: AddressLabel;
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export const MAX_ADDRESSES_PER_USER = 10;

export const AddressDraft = z.object({
  label: z.enum(['HOME', 'WORK', 'OTHER']),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().min(1).max(200).nullable().optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100).nullable().optional(),
  postalCode: z.string().regex(/^\d{6}$/, 'postalCode must be a 6-digit Indian PIN'),
  country: z.string().trim().min(2).max(2).default('IN'),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  isDefault: z.boolean().optional(),
});

export type AddressDraft = z.infer<typeof AddressDraft>;

export type AddressPatch = Partial<AddressDraft>;

export const newAddress = ({
  id,
  userId,
  draft,
  isDefault,
  now,
}: {
  id: string;
  userId: string;
  draft: AddressDraft;
  isDefault: boolean;
  now: Date;
}): Address => ({
  id,
  userId,
  label: draft.label,
  line1: draft.line1,
  line2: draft.line2 ?? null,
  city: draft.city,
  state: draft.state ?? null,
  postalCode: draft.postalCode,
  country: draft.country,
  latitude: draft.latitude ?? null,
  longitude: draft.longitude ?? null,
  isDefault,
  createdAt: now,
  updatedAt: now,
});

export const applyAddressPatch = (address: Address, patch: AddressPatch, now: Date): Address => {
  const merged = {
    label: patch.label ?? address.label,
    line1: patch.line1 ?? address.line1,
    line2: patch.line2 !== undefined ? patch.line2 : address.line2,
    city: patch.city ?? address.city,
    state: patch.state !== undefined ? patch.state : address.state,
    postalCode: patch.postalCode ?? address.postalCode,
    country: patch.country ?? address.country,
    latitude: patch.latitude !== undefined ? patch.latitude : address.latitude,
    longitude: patch.longitude !== undefined ? patch.longitude : address.longitude,
    isDefault: patch.isDefault ?? address.isDefault,
  };

  const parsed = AddressDraft.safeParse(merged);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid address patch');
  }

  const draft = parsed.data;
  return {
    ...address,
    label: draft.label,
    line1: draft.line1,
    line2: draft.line2 ?? null,
    city: draft.city,
    state: draft.state ?? null,
    postalCode: draft.postalCode,
    country: draft.country,
    latitude: draft.latitude ?? null,
    longitude: draft.longitude ?? null,
    isDefault: draft.isDefault ?? address.isDefault,
    updatedAt: now,
  };
};
