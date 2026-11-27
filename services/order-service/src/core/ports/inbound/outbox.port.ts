export type OutboxServicePort = {
  relayBatch(): Promise<number>;
};
