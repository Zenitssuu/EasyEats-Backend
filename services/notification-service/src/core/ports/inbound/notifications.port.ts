export type NotificationsServicePort = {
  handleMessage(message: {
    messageId: string;
    body: string;
    eventType?: string;
  }): Promise<'sent' | 'skipped' | 'duplicate' | 'ignored'>;
};
