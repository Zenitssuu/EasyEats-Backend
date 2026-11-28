import type { TemplateKey } from '../../../core/domains/notification.domain';
import type { TemplateRendererPort } from '../../../core/ports/outbound/template-renderer.port';
import { templates } from './templates';

export const templateRenderer = (): TemplateRendererPort => ({
  render: (templateKey: TemplateKey, data) => {
    const template = templates[templateKey];
    const { html, text } = template.render(data);
    return {
      subject: template.subject(data),
      html,
      text,
    };
  },
});
