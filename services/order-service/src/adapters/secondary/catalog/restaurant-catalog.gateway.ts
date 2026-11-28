import { createClient, Code, ConnectError, type Transport } from '@connectrpc/connect';
import { CatalogService } from '@easyeats/contracts/restaurant/v1';
import {
  CheckoutNotAllowedError,
  DependencyUnavailableError,
  NotFoundError,
  ValidationError,
} from '../../../core/domains/errors';
import type { CatalogGatewayPort, Quote } from '../../../core/ports/outbound/catalog.gateway.port';

const toSafeNumber = (value: bigint, field: string): number => {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new DependencyUnavailableError(`${field} exceeds safe integer range`);
  }
  return Number(value);
};

const mapConnectError = (err: unknown): Error => {
  if (!(err instanceof ConnectError)) {
    return new DependencyUnavailableError(err instanceof Error ? err.message : 'catalog unavailable');
  }
  switch (err.code) {
    case Code.FailedPrecondition:
      return new CheckoutNotAllowedError(err.message, 'VALIDATION');
    case Code.NotFound:
      return new NotFoundError('restaurant');
    case Code.InvalidArgument:
      return new ValidationError(err.message);
    default:
      return new DependencyUnavailableError(err.message);
  }
};

export const restaurantCatalogGateway = ({ transport }: { transport: Transport }): CatalogGatewayPort => {
  const client = createClient(CatalogService, transport);

  return {
    quoteCart: async (input) => {
      try {
        const response = await client.quoteCart(
          {
            restaurantId: input.restaurantId,
            lines: input.lines.map((line) => ({
              menuItemId: line.menuItemId,
              quantity: line.quantity,
              variantOptionIds: line.variantOptionIds,
            })),
            deliveryLatitude: input.deliveryLatitude,
            deliveryLongitude: input.deliveryLongitude,
          },
          { signal: AbortSignal.timeout(3000) }
        );

        const quote: Quote = {
          restaurantId: response.restaurantId,
          ownerId: response.ownerId,
          restaurantName: response.restaurantName,
          restaurantPhone: response.restaurantPhone,
          lines: response.lines.map((line) => ({
            menuItemId: line.menuItemId,
            name: line.name,
            unitPricePaise: toSafeNumber(line.unitPricePaise, 'unitPricePaise'),
            quantity: line.quantity,
            lineTotalPaise: toSafeNumber(line.lineTotalPaise, 'lineTotalPaise'),
            variantOptionIds: [...line.variantOptionIds],
          })),
          subtotalPaise: toSafeNumber(response.subtotalPaise, 'subtotalPaise'),
          deliveryFeePaise: toSafeNumber(response.deliveryFeePaise, 'deliveryFeePaise'),
          taxPaise: toSafeNumber(response.taxPaise, 'taxPaise'),
          totalPaise: toSafeNumber(response.totalPaise, 'totalPaise'),
          estimatedDeliveryMinutes: response.estimatedDeliveryMinutes,
        };
        return quote;
      } catch (err) {
        throw mapConnectError(err);
      }
    },
  };
};
