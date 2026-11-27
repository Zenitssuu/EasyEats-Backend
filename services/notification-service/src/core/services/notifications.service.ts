import { z } from 'zod';
import { planFromEvent, type NotificationPlan } from '../domains/notification.domain';
import type { NotificationsServicePort } from '../ports/inbound/notifications.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { DeliveriesRepositoryPort } from '../ports/outbound/deliveries.repository.port';
import type { EmailSenderPort } from '../ports/outbound/email-sender.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { InboxRepositoryPort } from '../ports/outbound/inbox.repository.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OrderContactsRepositoryPort } from '../ports/outbound/order-contacts.repository.port';
import type { TemplateRendererPort } from '../ports/outbound/template-renderer.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import { withSpan } from './with-span';

const CONSUMER = 'notification-events';

const EnvelopeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  data: z.unknown(),
});

export const notificationsService = ({
  logger,
  inbox,
  deliveries,
  contacts,
  sender,
  renderer,
  tx,
  clock,
  ids,
}: {
  logger: LoggerPort;
  inbox: InboxRepositoryPort;
  deliveries: DeliveriesRepositoryPort;
  contacts: OrderContactsRepositoryPort;
  sender: EmailSenderPort;
  renderer: TemplateRendererPort;
  tx: TransactionPort;
  clock: ClockPort;
  ids: IdPort;
}): NotificationsServicePort => {
  const log = logger.child({ service: 'notifications' });

  const deliver = async (plan: NotificationPlan, messageId: string): Promise<'sent' | 'skipped'> => {
    const alreadySent = await deliveries.hasSent(plan.sourceEventId, plan.templateKey, plan.recipientEmail);
    if (alreadySent) {
      await tx.run(async () => {
        await inbox.markProcessed(CONSUMER, messageId, clock.now());
      });
      log.info('delivery already sent; skipping', {
        messageId,
        sourceEventId: plan.sourceEventId,
        templateKey: plan.templateKey,
      });
      return 'skipped';
    }

    const rendered = renderer.render(plan.templateKey, plan.data);
    // Send outside the DB transaction. A crash between send and the commit below can
    // produce one duplicate email; this is an accepted at-least-once trade-off.
    await sender.send({
      to: plan.recipientEmail,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    await tx.run(async () => {
      await deliveries.recordSent({
        id: ids.newId(),
        sourceEventId: plan.sourceEventId,
        templateKey: plan.templateKey,
        recipientEmail: plan.recipientEmail,
        sentAt: clock.now(),
      });
      await inbox.markProcessed(CONSUMER, messageId, clock.now());
    });

    log.info('notification sent', {
      messageId,
      templateKey: plan.templateKey,
      recipientEmail: plan.recipientEmail,
    });
    return 'sent';
  };

  return {
    handleMessage: ({ messageId, body }) =>
      withSpan('notifications.handleMessage', { 'messaging.message_id': messageId }, async () => {
        let raw: unknown;
        try {
          raw = JSON.parse(body);
        } catch (err) {
          log.error('malformed notification event JSON; acknowledging', { messageId, error: err });
          return 'ignored';
        }

        const envelopeResult = EnvelopeSchema.safeParse(raw);
        if (!envelopeResult.success) {
          log.error('malformed notification event envelope; acknowledging', {
            messageId,
            error: envelopeResult.error,
          });
          return 'ignored';
        }

        const envelope = envelopeResult.data;

        if (await inbox.isProcessed(CONSUMER, messageId)) {
          log.info('duplicate inbox message; acknowledging', { messageId });
          return 'duplicate';
        }

        const planned = planFromEvent({ id: envelope.id, type: envelope.type, data: envelope.data });

        if (planned.kind === 'ignore') {
          await tx.run(async () => {
            await inbox.markProcessed(CONSUMER, messageId, clock.now());
          });
          log.info('event ignored', { messageId, type: envelope.type });
          return 'ignored';
        }

        if (planned.kind === 'projectContact') {
          await tx.run(async () => {
            await contacts.upsert(planned.contact);
            await inbox.markProcessed(CONSUMER, messageId, clock.now());
          });
          log.info('order contact projected', { messageId, orderId: planned.contact.orderId });
          return 'skipped';
        }

        if (planned.kind === 'needsContact') {
          const contact = await contacts.findByOrderId(planned.value.needsContact);
          if (!contact) {
            log.warn('order contact missing for refund; skipping email', {
              messageId,
              orderId: planned.value.needsContact,
            });
            await tx.run(async () => {
              await inbox.markProcessed(CONSUMER, messageId, clock.now());
            });
            return 'skipped';
          }

          return deliver(
            {
              templateKey: planned.value.templateKey,
              recipientEmail: contact.customerEmail,
              data: {
                customerName: contact.customerName,
                orderId: contact.orderId,
                amountPaise: planned.value.amountPaise,
              },
              sourceEventId: planned.value.sourceEventId,
            },
            messageId
          );
        }

        return deliver(planned.plan, messageId);
      }),
  };
};
