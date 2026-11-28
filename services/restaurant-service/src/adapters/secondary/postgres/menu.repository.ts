import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Menu, MenuCategory, MenuItem, VariantGroup } from '../../../core/domains/menu.domain';
import type { MenuRepositoryPort } from '../../../core/ports/outbound/menu.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { menuCategories, menuItems, menuVariantGroups, menuVariantOptions } from './schema';
import { querier } from './transaction';

type CategoryRow = typeof menuCategories.$inferSelect;
type ItemRow = typeof menuItems.$inferSelect;

const toCategory = (row: CategoryRow): MenuCategory => ({
  id: row.id,
  restaurantId: row.restaurantId,
  name: row.name,
  sortOrder: row.sortOrder,
  isActive: row.isActive,
});

const loadVariantTree = async (db: Db, itemIds: string[]): Promise<Map<string, VariantGroup[]>> => {
  const byItem = new Map<string, VariantGroup[]>();
  if (itemIds.length === 0) return byItem;

  const q = querier(db);
  const groups = await q
    .select()
    .from(menuVariantGroups)
    .where(inArray(menuVariantGroups.itemId, itemIds))
    .orderBy(asc(menuVariantGroups.sortOrder));

  const groupIds = groups.map((g) => g.id);
  const options =
    groupIds.length === 0
      ? []
      : await q
          .select()
          .from(menuVariantOptions)
          .where(inArray(menuVariantOptions.groupId, groupIds))
          .orderBy(asc(menuVariantOptions.sortOrder));

  const optionsByGroup = new Map<string, typeof options>();
  for (const opt of options) {
    const list = optionsByGroup.get(opt.groupId) ?? [];
    list.push(opt);
    optionsByGroup.set(opt.groupId, list);
  }

  for (const group of groups) {
    const tree: VariantGroup = {
      id: group.id,
      name: group.name,
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      options: (optionsByGroup.get(group.id) ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        priceDeltaPaise: o.priceDeltaPaise,
      })),
    };
    const list = byItem.get(group.itemId) ?? [];
    list.push(tree);
    byItem.set(group.itemId, list);
  }

  return byItem;
};

const toItem = (row: ItemRow, variantGroups: VariantGroup[]): MenuItem => ({
  id: row.id,
  restaurantId: row.restaurantId,
  categoryId: row.categoryId,
  name: row.name,
  description: row.description,
  pricePaise: row.pricePaise,
  isVeg: row.isVeg,
  isAvailable: row.isAvailable,
  imageKey: row.imageKey,
  variantGroups,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const replaceVariantTree = async (db: Db, item: MenuItem): Promise<void> => {
  const q = querier(db);
  await q.delete(menuVariantGroups).where(eq(menuVariantGroups.itemId, item.id));

  for (const [gi, group] of item.variantGroups.entries()) {
    await q.insert(menuVariantGroups).values({
      id: group.id,
      itemId: item.id,
      name: group.name,
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      sortOrder: gi,
    });
    for (const [oi, opt] of group.options.entries()) {
      await q.insert(menuVariantOptions).values({
        id: opt.id,
        groupId: group.id,
        name: opt.name,
        priceDeltaPaise: opt.priceDeltaPaise,
        sortOrder: oi,
      });
    }
  }
};

export const menuRepository = ({ db }: { db: Db }): MenuRepositoryPort => ({
  findMenu: async (restaurantId) => {
    try {
      const q = querier(db);
      const categories = await q
        .select()
        .from(menuCategories)
        .where(eq(menuCategories.restaurantId, restaurantId))
        .orderBy(asc(menuCategories.sortOrder));
      const items = await q
        .select()
        .from(menuItems)
        .where(eq(menuItems.restaurantId, restaurantId))
        .orderBy(asc(menuItems.name));
      const variants = await loadVariantTree(
        db,
        items.map((i) => i.id)
      );
      const menu: Menu = {
        categories: categories.map(toCategory),
        items: items.map((row) => toItem(row, variants.get(row.id) ?? [])),
      };
      return menu;
    } catch (err) {
      throw mapPgError('postgres.menu.findMenu', err);
    }
  },

  findItem: async (restaurantId, itemId) => {
    try {
      const rows = await querier(db)
        .select()
        .from(menuItems)
        .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.id, itemId)))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      const variants = await loadVariantTree(db, [row.id]);
      return toItem(row, variants.get(row.id) ?? []);
    } catch (err) {
      throw mapPgError('postgres.menu.findItem', err);
    }
  },

  upsertCategory: async (category) => {
    try {
      const rows = await querier(db)
        .insert(menuCategories)
        .values({
          id: category.id,
          restaurantId: category.restaurantId,
          name: category.name,
          sortOrder: category.sortOrder,
          isActive: category.isActive,
        })
        .onConflictDoUpdate({
          target: menuCategories.id,
          set: {
            name: category.name,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
          },
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('upsertCategory returned no row');
      return toCategory(row);
    } catch (err) {
      throw mapPgError('postgres.menu.upsertCategory', err);
    }
  },

  upsertItem: async (item) => {
    try {
      const q = querier(db);
      const rows = await q
        .insert(menuItems)
        .values({
          id: item.id,
          restaurantId: item.restaurantId,
          categoryId: item.categoryId,
          name: item.name,
          description: item.description,
          pricePaise: item.pricePaise,
          isVeg: item.isVeg,
          isAvailable: item.isAvailable,
          imageKey: item.imageKey,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })
        .onConflictDoUpdate({
          target: menuItems.id,
          set: {
            categoryId: item.categoryId,
            name: item.name,
            description: item.description,
            pricePaise: item.pricePaise,
            isVeg: item.isVeg,
            isAvailable: item.isAvailable,
            imageKey: item.imageKey,
            updatedAt: item.updatedAt,
          },
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('upsertItem returned no row');
      await replaceVariantTree(db, item);
      return toItem(row, item.variantGroups);
    } catch (err) {
      throw mapPgError('postgres.menu.upsertItem', err);
    }
  },

  deleteItem: async (restaurantId, itemId) => {
    try {
      await querier(db)
        .delete(menuItems)
        .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.id, itemId)));
    } catch (err) {
      throw mapPgError('postgres.menu.deleteItem', err);
    }
  },
});
