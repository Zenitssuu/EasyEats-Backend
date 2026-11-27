import type { Menu, MenuCategory, MenuItem } from '../../domains/menu.domain';

export type MenuRepositoryPort = {
  findMenu(restaurantId: string): Promise<Menu>;
  findItem(restaurantId: string, itemId: string): Promise<MenuItem | null>;
  upsertCategory(category: MenuCategory): Promise<MenuCategory>;
  upsertItem(item: MenuItem): Promise<MenuItem>;
  deleteItem(restaurantId: string, itemId: string): Promise<void>;
};
