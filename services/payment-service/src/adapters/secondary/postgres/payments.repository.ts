import { and, eq } from 'drizzle-orm';
import { ConflictError } from '../../../core/domains/errors';
import type { Payment, PaymentProvider, PaymentStatus } from '../../../core/domains/payment.domain';
import type { PaymentsRepositoryPort } from '../../../core/ports/outbound/payments.repository.port';
import type { Db } from './client';
import { mapPgError } from './errors';
import { payments, refunds } from './schema';
import { querier } from './transaction';

type PaymentRow = typeof payments.$inferSelect;

const toDomain = (row: PaymentRow): Payment => ({
  id: row.id,
  orderId: row.orderId,
  customerId: row.customerId,
  provider: row.provider as PaymentProvider,
  providerSessionId: row.providerSessionId,
  providerPaymentRef: row.providerPaymentRef,
  providerRefundId: row.providerRefundId,
  amountPaise: row.amountPaise,
  currency: 'INR',
  status: row.status as PaymentStatus,
  checkoutUrl: row.checkoutUrl,
  failureReason: row.failureReason,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  version: row.version,
});

export const paymentsRepository = ({ db }: { db: Db }): PaymentsRepositoryPort => ({
  findById: async (id) => {
    try {
      const rows = await querier(db).select().from(payments).where(eq(payments.id, id)).limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.payments.findById', err);
    }
  },

  findByOrderId: async (orderId) => {
    try {
      const rows = await querier(db).select().from(payments).where(eq(payments.orderId, orderId)).limit(1);
      const row = rows[0];
      return row ? toDomain(row) : null;
    } catch (err) {
      throw mapPgError('postgres.payments.findByOrderId', err);
    }
  },

  insert: async (payment) => {
    try {
      const rows = await querier(db)
        .insert(payments)
        .values({
          id: payment.id,
          orderId: payment.orderId,
          customerId: payment.customerId,
          provider: payment.provider,
          providerSessionId: payment.providerSessionId,
          providerPaymentRef: payment.providerPaymentRef,
          providerRefundId: payment.providerRefundId,
          amountPaise: payment.amountPaise,
          currency: payment.currency,
          status: payment.status,
          checkoutUrl: payment.checkoutUrl,
          failureReason: payment.failureReason,
          createdAt: payment.createdAt,
          updatedAt: payment.updatedAt,
          version: payment.version,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('insert returned no row');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.payments.insert', err);
    }
  },

  update: async (payment, expectedVersion) => {
    try {
      const rows = await querier(db)
        .update(payments)
        .set({
          providerSessionId: payment.providerSessionId,
          providerPaymentRef: payment.providerPaymentRef,
          providerRefundId: payment.providerRefundId,
          status: payment.status,
          checkoutUrl: payment.checkoutUrl,
          failureReason: payment.failureReason,
          updatedAt: payment.updatedAt,
          version: payment.version,
        })
        .where(and(eq(payments.id, payment.id), eq(payments.version, expectedVersion)))
        .returning();
      const row = rows[0];
      if (!row) throw new ConflictError('payment version conflict');
      return toDomain(row);
    } catch (err) {
      throw mapPgError('postgres.payments.update', err);
    }
  },

  insertRefund: async (refund) => {
    try {
      await querier(db).insert(refunds).values({
        id: refund.id,
        paymentId: refund.paymentId,
        orderId: refund.orderId,
        amountPaise: refund.amountPaise,
        providerRefundId: refund.providerRefundId,
        reason: refund.reason,
        status: refund.status,
        createdAt: refund.createdAt,
        updatedAt: refund.updatedAt,
      });
    } catch (err) {
      throw mapPgError('postgres.payments.insertRefund', err);
    }
  },
});
