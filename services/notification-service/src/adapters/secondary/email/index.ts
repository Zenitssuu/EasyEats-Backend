import { SESv2Client } from '@aws-sdk/client-sesv2';
import nodemailer from 'nodemailer';
import type { EmailSenderPort } from '../../../core/ports/outbound/email-sender.port';
import { sesEmailSender } from './ses.sender';
import { smtpEmailSender } from './smtp.sender';

export type EmailTransportConfig =
  | { transport: 'ses'; from: string; ses: { region: string; client?: SESv2Client } }
  | { transport: 'smtp'; from: string; smtp: { host: string; port: number } };

export const createEmailSender = (config: EmailTransportConfig): EmailSenderPort => {
  if (config.transport === 'ses') {
    const client = config.ses.client ?? new SESv2Client({ region: config.ses.region });
    return sesEmailSender({ client, from: config.from });
  }

  const transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: false,
  });
  return smtpEmailSender({ transporter, from: config.from });
};
