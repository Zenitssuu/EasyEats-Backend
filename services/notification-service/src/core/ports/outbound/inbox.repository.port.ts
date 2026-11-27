export type InboxRepositoryPort = {
  isProcessed(consumer: string, messageId: string): Promise<boolean>;
  markProcessed(consumer: string, messageId: string, at: Date): Promise<void>;
};
