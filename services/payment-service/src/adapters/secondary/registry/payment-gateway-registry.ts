import { DependencyUnavailableError } from '../../../core/domains/errors';
import type { PaymentProvider } from '../../../core/domains/payment.domain';
import type { PaymentGatewayPort } from '../../../core/ports/outbound/payment-gateway.port';
import type { PaymentGatewayRegistryPort } from '../../../core/ports/outbound/payment-gateway-registry.port';

export const paymentGatewayRegistry = (gateways: PaymentGatewayPort[]): PaymentGatewayRegistryPort => {
  const byProvider = new Map<PaymentProvider, PaymentGatewayPort>();
  for (const gateway of gateways) {
    byProvider.set(gateway.provider, gateway);
  }

  return {
    get: (provider) => {
      const gateway = byProvider.get(provider);
      if (!gateway) {
        throw new DependencyUnavailableError(`payment provider ${provider} is not configured`);
      }
      return gateway;
    },
  };
};
