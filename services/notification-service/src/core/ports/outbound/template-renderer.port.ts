import type { TemplateKey } from '../../domains/notification.domain';

export type TemplateRendererPort = {
  render(
    templateKey: TemplateKey,
    data: Record<string, string | number>
  ): { subject: string; html: string; text: string };
};
