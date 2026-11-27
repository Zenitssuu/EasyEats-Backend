import type { Restaurant, RestaurantSummary } from '../../domains/restaurant.domain';

export type NearbySearchQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  text?: string;
  cuisine?: string;
  cursor?: { distanceKm: number; id: string };
  limit: number;
};

export type NearbySearchRow = RestaurantSummary;

export type RestaurantRepositoryPort = {
  findById(id: string): Promise<Restaurant | null>;
  findByOwner(ownerId: string): Promise<Restaurant[]>;
  insert(restaurant: Restaurant): Promise<Restaurant>;
  update(restaurant: Restaurant): Promise<Restaurant>;
  searchNearby(query: NearbySearchQuery): Promise<NearbySearchRow[]>;
};
