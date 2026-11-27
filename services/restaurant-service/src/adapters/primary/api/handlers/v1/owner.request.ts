import { z } from 'zod';
import { CreateRestaurantInput, UpdateRestaurantInput } from '../../../../../core/domains/restaurant.domain';
import { MediaPurpose, UpsertCategoryInput, UpsertItemInput } from '../../../../../core/domains/menu.domain';

export const CreateRestaurantBody = CreateRestaurantInput;
export const UpdateRestaurantBody = UpdateRestaurantInput;

export const AcceptingBody = z.object({
  isOpen: z.boolean(),
});

export const UpsertCategoryBody = UpsertCategoryInput;
export const UpsertItemBody = UpsertItemInput;

export const ItemAvailabilityBody = z.object({
  isAvailable: z.boolean(),
});

export const MediaUploadBody = z.object({
  purpose: MediaPurpose,
  contentType: z.string().min(1),
});
