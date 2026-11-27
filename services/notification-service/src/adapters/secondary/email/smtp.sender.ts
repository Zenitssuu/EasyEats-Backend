import type { Transporter } from 'nodemailer';
import { EmailDeliveryError } from '../../../core/domains/errors';
import type { EmailSenderPort } from '../../../core/ports/outbound/email-sender.port';

export const smtpEmailSender = ({
  transporter,
  from,
}: {
  transporter: Transporter;
  from: string;
}): EmailSenderPort => ({
  send: async ({ to, subject, html, text }) => {
    try {
      const info = await transporter.sendMail({ from, to, subject, html, text });
      const messageId = info.messageId;
      if (!messageId) throw new EmailDeliveryError('SMTP returned no messageId');
      return { messageId: String(messageId) };
    } catch (err) {
      if (err instanceof EmailDeliveryError) throw err;
      throw new EmailDeliveryError(err instanceof Error ? err.message : 'SMTP send failed');
    }
  },
});
