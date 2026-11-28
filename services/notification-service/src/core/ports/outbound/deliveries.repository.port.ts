import type { TemplateKey } from '../../domains/notification.domain';

export type DeliveriesRepositoryPort = {
  hasSent(sourceEventId: string, templateKey: TemplateKey, recipientEmail: string): Promise<boolean>;
  recordSent(input: {
    id: string;
    sourceEventId: string;
    templateKey: TemplateKey;
    recipientEmail: string;
    sentAt: Date;
  }): Promise<void>;
};
