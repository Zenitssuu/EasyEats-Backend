export type EmailSenderPort = {
  send(input: { to: string; subject: string; html: string; text: string }): Promise<{ messageId: string }>;
};
