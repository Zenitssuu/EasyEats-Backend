import { inboxRepository } from '../../adapters/secondary/postgres/inbox.repository';
import { outboxRepository } from '../../adapters/secondary/postgres/outbox.repository';
import { paymentsRepository } from '../../adapters/secondary/postgres/payments.repository';
import { transaction } from '../../adapters/secondary/postgres/transaction';
import { webhookInboxRepository } from '../../adapters/secondary/postgres/webhook-inbox.repository';
import { razorpayGateway } from '../../adapters/secondary/razorpay/razorpay.gateway';
import { paymentGatewayRegistry } from '../../adapters/secondary/registry/payment-gateway-registry';
import { snsEventPublisher } from '../../adapters/secondary/sns/event-publisher';
import { stripeGateway } from '../../adapters/secondary/stripe/stripe.gateway';
import type { PaymentGatewayPort } from '../../core/ports/outbound/payment-gateway.port';
import type { EventPublisherPort } from '../../core/ports/outbound/event-publisher.port';
import type { InboxRepositoryPort } from '../../core/ports/outbound/inbox.repository.port';
import type { OutboxRepositoryPort } from '../../core/ports/outbound/outbox.repository.port';
import type { PaymentGatewayRegistryPort } from '../../core/ports/outbound/payment-gateway-registry.port';
import type { PaymentsRepositoryPort } from '../../core/ports/outbound/payments.repository.port';
import type { TransactionPort } from '../../core/ports/outbound/transaction.port';
import type { WebhookInboxRepositoryPort } from '../../core/ports/outbound/webhook-inbox.repository.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';

export type RepositoryContainer = {
  getPaymentsRepository: () => PaymentsRepositoryPort;
  getOutboxRepository: () => OutboxRepositoryPort;
  getInboxRepository: () => InboxRepositoryPort;
  getWebhookInboxRepository: () => WebhookInboxRepositoryPort;
  getTransaction: () => TransactionPort;
  getEventPublisher: () => EventPublisherPort;
  getPaymentGateways: () => PaymentGatewayRegistryPort;
};

export const createRepositoryContainer = ({
  config,
  infra,
}: {
  config: Config;
  infra: InfrastructureContainer;
}): RepositoryContainer => {
  const getPaymentsRepository = lazy(() => paymentsRepository({ db: infra.getDb() }));
  const getOutboxRepository = lazy(() => outboxRepository({ db: infra.getDb() }));
  const getInboxRepository = lazy(() => inboxRepository({ db: infra.getDb() }));
  const getWebhookInboxRepository = lazy(() => webhookInboxRepository({ db: infra.getDb() }));
  const getTransaction = lazy(() => transaction({ db: infra.getDb() }));
  const getEventPublisher = lazy(() =>
    snsEventPublisher({
      client: infra.getSnsClient(),
      accountId: config.sns.accountId,
      region: config.sns.region,
      source: config.service.name,
    })
  );
  const getPaymentGateways = lazy(() => {
    const gateways: PaymentGatewayPort[] = [];
    if (config.providers.stripe !== undefined) {
      gateways.push(stripeGateway(config.providers.stripe));
    }
    if (config.providers.razorpay !== undefined) {
      gateways.push(razorpayGateway(config.providers.razorpay));
    }
    return paymentGatewayRegistry(gateways);
  });

  return {
    getPaymentsRepository,
    getOutboxRepository,
    getInboxRepository,
    getWebhookInboxRepository,
    getTransaction,
    getEventPublisher,
    getPaymentGateways,
  };
};
