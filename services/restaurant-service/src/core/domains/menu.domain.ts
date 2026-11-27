import { z } from 'zod';
import { ValidationError } from './errors';

export type VariantOption = {
  id: string;
  name: string;
  /** May be negative, but unit price (item + deltas) must stay >= 0. */
  priceDeltaPaise: number;
};

export type VariantGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: VariantOption[];
};

export type MenuCategory = {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
};

export type MenuItem = {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string | null;
  pricePaise: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageKey: string | null;
  variantGroups: VariantGroup[];
  createdAt: Date;
  updatedAt: Date;
};

export type Menu = {
  categories: MenuCategory[];
  items: MenuItem[];
};

const variantOptionInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  priceDeltaPaise: z.number().int(),
});

const variantGroupInput = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(80),
    minSelect: z.number().int().nonnegative(),
    maxSelect: z.number().int().nonnegative(),
    options: z.array(variantOptionInput).min(1),
  })
  .superRefine((group, ctx) => {
    if (group.minSelect > group.maxSelect) {
      ctx.addIssue({ code: 'custom', message: 'minSelect must be <= maxSelect' });
    }
    if (group.maxSelect > group.options.length) {
      ctx.addIssue({ code: 'custom', message: 'maxSelect cannot exceed option count' });
    }
    const names = new Set<string>();
    for (const opt of group.options) {
      const key = opt.name.toLowerCase();
      if (names.has(key)) {
        ctx.addIssue({ code: 'custom', message: 'variant option names must be unique within a group' });
        return;
      }
      names.add(key);
    }
  });

export const UpsertCategoryInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  sortOrder: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
});

export type UpsertCategoryInput = z.infer<typeof UpsertCategoryInput>;

export const UpsertItemInput = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  pricePaise: z.number().int().nonnegative(),
  isVeg: z.boolean(),
  isAvailable: z.boolean().default(true),
  imageKey: z.string().trim().min(1).max(512).nullable().optional(),
  variantGroups: z.array(variantGroupInput).default([]),
});

export type UpsertItemInput = z.infer<typeof UpsertItemInput>;

export const parseUpsertCategory = (input: unknown): UpsertCategoryInput => {
  const parsed = UpsertCategoryInput.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid category');
  }
  return parsed.data;
};

export const parseUpsertItem = (input: unknown): UpsertItemInput => {
  const parsed = UpsertItemInput.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'invalid menu item');
  }
  const optionIds = new Set<string>();
  for (const group of parsed.data.variantGroups) {
    for (const opt of group.options) {
      if (opt.id) {
        if (optionIds.has(opt.id)) {
          throw new ValidationError('variant option ids must be unique');
        }
        optionIds.add(opt.id);
      }
    }
  }
  return parsed.data;
};

export const newCategory = ({
  id,
  restaurantId,
  input,
}: {
  id: string;
  restaurantId: string;
  input: UpsertCategoryInput;
}): MenuCategory => ({
  id,
  restaurantId,
  name: input.name,
  sortOrder: input.sortOrder,
  isActive: input.isActive,
});

export const applyCategoryPatch = (category: MenuCategory, input: UpsertCategoryInput): MenuCategory => ({
  ...category,
  name: input.name,
  sortOrder: input.sortOrder,
  isActive: input.isActive,
});

export const newMenuItem = ({
  id,
  restaurantId,
  input,
  variantGroups,
  now,
}: {
  id: string;
  restaurantId: string;
  input: UpsertItemInput;
  variantGroups: VariantGroup[];
  now: Date;
}): MenuItem => ({
  id,
  restaurantId,
  categoryId: input.categoryId,
  name: input.name,
  description: input.description ?? null,
  pricePaise: input.pricePaise,
  isVeg: input.isVeg,
  isAvailable: input.isAvailable,
  imageKey: input.imageKey ?? null,
  variantGroups,
  createdAt: now,
  updatedAt: now,
});

export const applyItemPatch = ({
  item,
  input,
  variantGroups,
  now,
}: {
  item: MenuItem;
  input: UpsertItemInput;
  variantGroups: VariantGroup[];
  now: Date;
}): MenuItem => ({
  ...item,
  categoryId: input.categoryId,
  name: input.name,
  description: input.description ?? null,
  pricePaise: input.pricePaise,
  isVeg: input.isVeg,
  isAvailable: input.isAvailable,
  imageKey: input.imageKey !== undefined ? (input.imageKey ?? null) : item.imageKey,
  variantGroups,
  updatedAt: now,
});

export const ALLOWED_MEDIA_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMediaContentType = (typeof ALLOWED_MEDIA_CONTENT_TYPES)[number];

export const MediaPurpose = z.enum(['BANNER', 'ITEM']);
export type MediaPurpose = z.infer<typeof MediaPurpose>;

export const assertAllowedContentType = (contentType: string): AllowedMediaContentType => {
  if (!(ALLOWED_MEDIA_CONTENT_TYPES as readonly string[]).includes(contentType)) {
    throw new ValidationError('contentType must be image/jpeg, image/png, or image/webp');
  }
  return contentType as AllowedMediaContentType;
};
