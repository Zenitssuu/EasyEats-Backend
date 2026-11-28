export type OrderExpiryServicePort = {
  expireStale(): Promise<number>;
};
