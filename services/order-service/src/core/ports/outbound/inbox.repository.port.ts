export type InboxRepositoryPort = {
  /** Returns false when the message was already processed (duplicate). */
  markProcessed(consumer: string, messageId: string, at: Date): Promise<boolean>;
};
