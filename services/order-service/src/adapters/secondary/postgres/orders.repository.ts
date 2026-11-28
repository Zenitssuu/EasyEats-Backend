import { uuidv7 } from '@easyeats/kit/ids';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import type { DeliveryAddress } from '../../../core/domains/address.domain';
import { ConflictError } from '../../../core/domains/errors';
import type { Order, OrderItem, RestaurantSnapshot } from '../../../core/domains/order.domain';
import type { OrderStatus } from '../../../core/domains/order-status.domain';
import type { OrderHistoryRow, OrdersRepositoryPort } from '../../../core/ports/outbound/orders.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { orderItems, orders, orderStatusHistory } from './schema';
import { querier } from './transaction';

type OrderRow = typeof orders.$inferSelect;
type ItemRow = typeof orderItems.$inferSelect;

const toItem = (row: ItemRow): OrderItem => ({
  menuItemId: row.menuItemId,
  name: row.name,
  unitPricePaise: row.unitPricePaise,
  quantity: row.quantity,
  lineTotalPaise: row.lineTotalPaise,
  variantOptionIds: row.variantOptionIds ?? [],
});

const toDomain = (row: OrderRow, items: OrderItem[]): Order => ({
  id: row.id,
  customerId: row.customerId,
  customerEmail: row.customerEmail,
  customerName: row.customerName,
  restaurantId: row.restaurantId,
  ownerId: row.ownerId,
  idempotencyKey: row.idempotencyKey,
  requestHash: row.requestHash,
  status: row.status as OrderStatus,
  currency: 'INR',
  subtotalPaise: row.subtotalPaise,
  deliveryFeePaise: row.deliveryFeePaise,
  taxPaise: row.taxPaise,
  totalPaise: row.totalPaise,
  deliveryAddress: row.deliveryAddress as DeliveryAddress,
  restaurantSnapshot: row.restaurantSnapshot as RestaurantSnapshot,
  items,
  paymentId: row.paymentId,
  cancellationReason: row.cancellationReason,
  placedAt: row.placedAt,
  updatedAt: row.updatedAt,
  version: row.version,
});

const loadItems = async (db: Db, orderId: string): Promise<OrderItem[]> => {
  const rows = await querier(db).select().from(orderItems).where(eq(orderItems.orderId, orderId));
  return rows.map(toItem);
};

const loadOrder = async (db: Db, row: OrderRow | undefined): Promise<Order | null> => {
  if (!row) return null;
  const items = await loadItems(db, row.id);
  return toDomain(row, items);
};

const pageResult = (items: Order[], limit: number) => {
  if (items.length <= limit) return { items, nextCursor: null as null };
  const page = items.slice(0, limit);
  const last = page[page.length - 1];
  if (!last) return { items: page, nextCursor: null };
  return { items: page, nextCursor: { placedAt: last.placedAt, id: last.id } };
};

export const ordersRepository = ({ db }: { db: Db }): OrdersRepositoryPort => ({
  findById: async (id) => {
    try {
      const rows = await querier(db).select().from(orders).where(eq(orders.id, id)).limit(1);
      return loadOrder(db, rows[0]);
    } catch (err) {
      throw mapPgError('postgres.orders.findById', err);
    }
  },

  findByIdempotencyKey: async (customerId, key) => {
    try {
      const rows = await querier(db)
        .select()
        .from(orders)
        .where(and(eq(orders.customerId, customerId), eq(orders.idempotencyKey, key)))
        .limit(1);
      return loadOrder(db, rows[0]);
    } catch (err) {
      throw mapPgError('postgres.orders.findByIdempotencyKey', err);
    }
  },

  insert: async (order, history) => {
    try {
      const q = querier(db);
      const rows = await q
        .insert(orders)
        .values({
          id: order.id,
          customerId: order.customerId,
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          restaurantId: order.restaurantId,
          ownerId: order.ownerId,
          idempotencyKey: order.idempotencyKey,
          requestHash: order.requestHash,
          status: order.status,
          currency: order.currency,
          subtotalPaise: order.subtotalPaise,
          deliveryFeePaise: order.deliveryFeePaise,
          taxPaise: order.taxPaise,
          totalPaise: order.totalPaise,
          deliveryAddress: order.deliveryAddress,
          restaurantSnapshot: order.restaurantSnapshot,
          paymentId: order.paymentId,
          cancellationReason: order.cancellationReason,
          placedAt: order.placedAt,
          updatedAt: order.updatedAt,
          version: order.version,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('insert returned no row');

      if (order.items.length > 0) {
        await q.insert(orderItems).values(
          order.items.map((item) => ({
            id: uuidv7(),
            orderId: order.id,
            menuItemId: item.menuItemId,
            name: item.name,
            unitPricePaise: item.unitPricePaise,
            quantity: item.quantity,
            lineTotalPaise: item.lineTotalPaise,
            variantOptionIds: item.variantOptionIds,
          }))
        );
      }

      await q.insert(orderStatusHistory).values({
        id: history.id,
        orderId: history.orderId,
        fromStatus: history.fromStatus,
        toStatus: history.toStatus,
        actor: history.actor,
        reason: history.reason,
        createdAt: history.createdAt,
      });

      return toDomain(row, order.items);
    } catch (err) {
      throw mapPgError('postgres.orders.insert', err);
    }
  },

  update: async (order, expectedVersion) => {
    try {
      const rows = await querier(db)
        .update(orders)
        .set({
          status: order.status,
          paymentId: order.paymentId,
          cancellationReason: order.cancellationReason,
          updatedAt: order.updatedAt,
          version: order.version,
        })
        .where(and(eq(orders.id, order.id), eq(orders.version, expectedVersion)))
        .returning();
      const row = rows[0];
      if (!row) throw new ConflictError('order version conflict');
      const items = await loadItems(db, row.id);
      return toDomain(row, items);
    } catch (err) {
      throw mapPgError('postgres.orders.update', err);
    }
  },

  listByCustomer: async (customerId, input) => {
    try {
      const limit = input.limit;
      const conditions = [eq(orders.customerId, customerId)];
      if (input.cursor) {
        conditions.push(
          or(
            lt(orders.placedAt, input.cursor.placedAt),
            and(eq(orders.placedAt, input.cursor.placedAt), lt(orders.id, input.cursor.id))
          )!
        );
      }
      const rows = await querier(db)
        .select()
        .from(orders)
        .where(and(...conditions))
        .orderBy(desc(orders.placedAt), desc(orders.id))
        .limit(limit + 1);

      const items: Order[] = [];
      for (const row of rows) {
        const loaded = await loadOrder(db, row);
        if (loaded) items.push(loaded);
      }
      return pageResult(items, limit);
    } catch (err) {
      throw mapPgError('postgres.orders.listByCustomer', err);
    }
  },

  listByOwnerAndRestaurant: async (ownerId, restaurantId, input) => {
    try {
      const limit = input.limit;
      const conditions = [eq(orders.ownerId, ownerId), eq(orders.restaurantId, restaurantId)];
      if (input.status) conditions.push(eq(orders.status, input.status));
      if (input.cursor) {
        conditions.push(
          or(
            lt(orders.placedAt, input.cursor.placedAt),
            and(eq(orders.placedAt, input.cursor.placedAt), lt(orders.id, input.cursor.id))
          )!
        );
      }
      const rows = await querier(db)
        .select()
        .from(orders)
        .where(and(...conditions))
        .orderBy(desc(orders.placedAt), desc(orders.id))
        .limit(limit + 1);

      const items: Order[] = [];
      for (const row of rows) {
        const loaded = await loadOrder(db, row);
        if (loaded) items.push(loaded);
      }
      return pageResult(items, limit);
    } catch (err) {
      throw mapPgError('postgres.orders.listByOwnerAndRestaurant', err);
    }
  },

  findStaleAwaitingPayment: async (before, limit) => {
    try {
      const rows = await querier(db)
        .select()
        .from(orders)
        .where(and(eq(orders.status, 'AWAITING_PAYMENT'), lt(orders.placedAt, before)))
        .orderBy(orders.placedAt)
        .limit(limit);
      const items: Order[] = [];
      for (const row of rows) {
        const loaded = await loadOrder(db, row);
        if (loaded) items.push(loaded);
      }
      return items;
    } catch (err) {
      throw mapPgError('postgres.orders.findStaleAwaitingPayment', err);
    }
  },

  appendHistory: async (row: OrderHistoryRow) => {
    try {
      await querier(db).insert(orderStatusHistory).values({
        id: row.id,
        orderId: row.orderId,
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        actor: row.actor,
        reason: row.reason,
        createdAt: row.createdAt,
      });
    } catch (err) {
      throw mapPgError('postgres.orders.appendHistory', err);
    }
  },
});
