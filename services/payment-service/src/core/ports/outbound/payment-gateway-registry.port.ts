import type { PaymentProvider } from '../../domains/payment.domain';
import type { PaymentGatewayPort } from './payment-gateway.port';

export type PaymentGatewayRegistryPort = {
  get(provider: PaymentProvider): PaymentGatewayPort;
};
