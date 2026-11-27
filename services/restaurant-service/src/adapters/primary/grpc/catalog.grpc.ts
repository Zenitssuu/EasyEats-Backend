import { create } from '@bufbuild/protobuf';
import { Code, ConnectError, type ConnectRouter } from '@connectrpc/connect';
import { CatalogService, QuoteCartResponseSchema, QuotedLineSchema } from '@easyeats/contracts/restaurant/v1';
import {
  AppError,
  BelowMinimumOrderError,
  InvalidVariantError,
  ItemUnavailableError,
  NotFoundError,
  OutsideDeliveryAreaError,
  RestaurantClosedError,
  ValidationError,
} from '../../../core/domains/errors';
import type { CatalogServicePort } from '../../../core/ports/inbound/catalog.port';
import type { Quote } from '../../../core/domains/quote.domain';

/**
 * Maps domain Quote (number paise) to protobuf QuoteCartResponse (int64 as bigint).
 */
const toResponse = (quote: Quote) =>
  create(QuoteCartResponseSchema, {
    restaurantId: quote.restaurantId,
    ownerId: quote.ownerId,
    restaurantName: quote.restaurantName,
    restaurantPhone: quote.restaurantPhone,
    lines: quote.lines.map((line) =>
      create(QuotedLineSchema, {
        menuItemId: line.menuItemId,
        name: line.name,
        unitPricePaise: BigInt(line.unitPricePaise),
        quantity: line.quantity,
        lineTotalPaise: BigInt(line.lineTotalPaise),
        variantOptionIds: line.variantOptionIds,
      })
    ),
    subtotalPaise: BigInt(quote.subtotalPaise),
    deliveryFeePaise: BigInt(quote.deliveryFeePaise),
    taxPaise: BigInt(quote.taxPaise),
    totalPaise: BigInt(quote.totalPaise),
    estimatedDeliveryMinutes: quote.estimatedDeliveryMinutes,
  });

const mapError = (err: unknown): ConnectError => {
  if (err instanceof ConnectError) return err;
  if (err instanceof NotFoundError) return new ConnectError(err.message, Code.NotFound);
  if (err instanceof ValidationError || err instanceof InvalidVariantError) {
    return new ConnectError(err.message, Code.InvalidArgument);
  }
  if (
    err instanceof RestaurantClosedError ||
    err instanceof OutsideDeliveryAreaError ||
    err instanceof ItemUnavailableError ||
    err instanceof BelowMinimumOrderError
  ) {
    return new ConnectError(err.message, Code.FailedPrecondition);
  }
  if (err instanceof AppError) return new ConnectError(err.message, Code.Internal);
  const message = err instanceof Error ? err.message : 'internal error';
  return new ConnectError(message, Code.Internal);
};

/**
 * Registers CatalogService on a Connect router.
 * CatalogService is imported from @easyeats/contracts/restaurant/v1 (GenService)
 * because the ./connect export is protoc-gen-connect-es v1 and incompatible with
 * @connectrpc/connect v2.
 */
export const registerCatalogGrpc = (router: ConnectRouter, catalog: CatalogServicePort): void => {
  router.service(CatalogService, {
    quoteCart: async (req) => {
      try {
        const quote = await catalog.quoteCart({
          restaurantId: req.restaurantId,
          lines: req.lines.map((line) => ({
            menuItemId: line.menuItemId,
            quantity: line.quantity,
            variantOptionIds: line.variantOptionIds,
          })),
          deliveryLatitude: req.deliveryLatitude,
          deliveryLongitude: req.deliveryLongitude,
        });
        return toResponse(quote);
      } catch (err) {
        throw mapError(err);
      }
    },
  });
};

export const catalogRoutes = (catalog: CatalogServicePort) => (router: ConnectRouter) => {
  registerCatalogGrpc(router, catalog);
};
