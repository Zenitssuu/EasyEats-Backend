export type OrderEventsPort = {
  handleOrderPlaced(input: {
    orderId: string;
    customerId: string;
    totalPaise: number;
    messageId?: string;
  }): Promise<void>;

  handleRefundRequested(input: {
    orderId: string;
    paymentId: string;
    amountPaise: number;
    reason: string;
    messageId?: string;
  }): Promise<void>;
};
