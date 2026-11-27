export type OutboxEvent = {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  occurredAt: Date;
  attempts: number;
};

export type NewOutboxEvent = {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  occurredAt: Date;
};

export type OutboxRepositoryPort = {
  append(event: NewOutboxEvent): Promise<void>;
  claimBatch(input: { limit: number; now: Date; leaseSeconds: number }): Promise<OutboxEvent[]>;
  markPublished(id: string, at: Date): Promise<void>;
  markFailed(id: string, input: { error: string; retryAt: Date | null }): Promise<void>;
};
