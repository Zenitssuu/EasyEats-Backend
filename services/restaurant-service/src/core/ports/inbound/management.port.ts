import type {
  MediaPurpose,
  MenuCategory,
  MenuItem,
  UpsertCategoryInput,
  UpsertItemInput,
} from '../../domains/menu.domain';
import type { CreateRestaurantInput, Restaurant, UpdateRestaurantInput } from '../../domains/restaurant.domain';

export type MediaUploadRequest = {
  purpose: MediaPurpose;
  contentType: string;
};

export type MediaUploadResult = {
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
};

export type ManagementServicePort = {
  createRestaurant(ownerId: string, input: CreateRestaurantInput): Promise<Restaurant>;
  updateRestaurant(ownerId: string, id: string, patch: UpdateRestaurantInput): Promise<Restaurant>;
  setAcceptingOrders(ownerId: string, id: string, isOpen: boolean): Promise<Restaurant>;
  listMyRestaurants(ownerId: string): Promise<Restaurant[]>;
  upsertCategory(ownerId: string, restaurantId: string, input: UpsertCategoryInput): Promise<MenuCategory>;
  upsertItem(ownerId: string, restaurantId: string, input: UpsertItemInput): Promise<MenuItem>;
  setItemAvailability(ownerId: string, restaurantId: string, itemId: string, isAvailable: boolean): Promise<MenuItem>;
  deleteItem(ownerId: string, restaurantId: string, itemId: string): Promise<void>;
  requestMediaUpload(ownerId: string, restaurantId: string, request: MediaUploadRequest): Promise<MediaUploadResult>;
};
