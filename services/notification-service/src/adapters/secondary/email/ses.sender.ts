import { SendEmailCommand, type SESv2Client } from '@aws-sdk/client-sesv2';
import { EmailDeliveryError } from '../../../core/domains/errors';
import type { EmailSenderPort } from '../../../core/ports/outbound/email-sender.port';

export const sesEmailSender = ({ client, from }: { client: SESv2Client; from: string }): EmailSenderPort => ({
  send: async ({ to, subject, html, text }) => {
    try {
      const result = await client.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [to] },
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: 'UTF-8' },
              Body: {
                Html: { Data: html, Charset: 'UTF-8' },
                Text: { Data: text, Charset: 'UTF-8' },
              },
            },
          },
        })
      );
      const messageId = result.MessageId;
      if (!messageId) throw new EmailDeliveryError('SES returned no MessageId');
      return { messageId };
    } catch (err) {
      if (err instanceof EmailDeliveryError) throw err;
      throw new EmailDeliveryError(err instanceof Error ? err.message : 'SES send failed');
    }
  },
});
