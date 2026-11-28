import type { Menu } from '../../domains/menu.domain';
import type { Quote, QuoteLineInput } from '../../domains/quote.domain';
import type { Restaurant, RestaurantSummary } from '../../domains/restaurant.domain';

export type SearchNearbyQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  text?: string;
  cuisine?: string;
  cursor?: string;
  limit?: number;
};

export type CatalogServicePort = {
  searchNearby(query: SearchNearbyQuery): Promise<{ items: RestaurantSummary[]; nextCursor: string | null }>;
  getRestaurant(id: string): Promise<Restaurant>;
  getMenu(restaurantId: string): Promise<Menu>;
  quoteCart(input: {
    restaurantId: string;
    lines: QuoteLineInput[];
    deliveryLatitude: number;
    deliveryLongitude: number;
  }): Promise<Quote>;
};
