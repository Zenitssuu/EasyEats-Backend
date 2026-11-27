export type OrderPaymentEventsPort = {
  handlePaymentSucceeded(input: {
    paymentId: string;
    orderId: string;
    amountPaise: number;
    messageId?: string;
  }): Promise<void>;

  handlePaymentFailed(input: { paymentId: string; orderId: string; reason: string; messageId?: string }): Promise<void>;

  handlePaymentRefunded(input: {
    paymentId: string;
    orderId: string;
    refundId: string;
    amountPaise: number;
    messageId?: string;
  }): Promise<void>;
};
