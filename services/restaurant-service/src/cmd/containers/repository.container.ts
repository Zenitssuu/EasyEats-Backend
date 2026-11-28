import { menuRepository } from '../../adapters/secondary/postgres/menu.repository';
import { restaurantRepository } from '../../adapters/secondary/postgres/restaurant.repository';
import { transaction } from '../../adapters/secondary/postgres/transaction';
import { redisCache } from '../../adapters/secondary/redis/cache.adapter';
import { s3MediaStorage } from '../../adapters/secondary/s3/media-storage.adapter';
import type { CachePort } from '../../core/ports/outbound/cache.port';
import type { MediaStoragePort } from '../../core/ports/outbound/media-storage.port';
import type { MenuRepositoryPort } from '../../core/ports/outbound/menu.repository.port';
import type { RestaurantRepositoryPort } from '../../core/ports/outbound/restaurant.repository.port';
import type { TransactionPort } from '../../core/ports/outbound/transaction.port';
import type { Config } from '../config/schema';
import type { InfrastructureContainer } from './infrastructure.container';
import { lazy } from './lazy';

export type RepositoryContainer = {
  getRestaurantRepository: () => RestaurantRepositoryPort;
  getMenuRepository: () => MenuRepositoryPort;
  getTransaction: () => TransactionPort;
  getCache: () => CachePort;
  getMediaStorage: () => MediaStoragePort;
};

export const createRepositoryContainer = ({
  config,
  infra,
}: {
  config: Config;
  infra: InfrastructureContainer;
}): RepositoryContainer => {
  const getRestaurantRepository = lazy(() => restaurantRepository({ db: infra.getDb() }));
  const getMenuRepository = lazy(() => menuRepository({ db: infra.getDb() }));
  const getTransaction = lazy(() => transaction({ db: infra.getDb() }));
  const getCache = lazy(() =>
    redisCache({
      client: infra.getRedis().client,
      logger: infra.getLogger(),
    })
  );
  const getMediaStorage = lazy(() =>
    s3MediaStorage({
      client: infra.getS3Client(),
      bucket: config.s3.bucket,
      publicBaseUrl: config.s3.publicBaseUrl,
    })
  );

  return {
    getRestaurantRepository,
    getMenuRepository,
    getTransaction,
    getCache,
    getMediaStorage,
  };
};
