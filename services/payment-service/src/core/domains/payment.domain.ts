import { ConflictError, InvalidPaymentTransitionError, PaymentNotRefundableError, ValidationError } from './errors';

export type PaymentProvider = 'STRIPE' | 'RAZORPAY';

export type PaymentStatus = 'INITIATED' | 'SUCCEEDED' | 'FAILED' | 'REFUND_INITIATED' | 'REFUNDED';

export type Payment = {
  id: string;
  orderId: string;
  customerId: string;
  provider: PaymentProvider;
  providerSessionId: string | null;
  providerPaymentRef: string | null;
  providerRefundId: string | null;
  amountPaise: number;
  currency: 'INR';
  status: PaymentStatus;
  checkoutUrl: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

export const PaymentEvents = {
  succeeded: 'payment.succeeded.v1',
  failed: 'payment.failed.v1',
  refunded: 'payment.refunded.v1',
} as const;

export const newPayment = ({
  id,
  orderId,
  customerId,
  amountPaise,
  provider,
  now,
}: {
  id: string;
  orderId: string;
  customerId: string;
  amountPaise: number;
  provider: PaymentProvider;
  now: Date;
}): Payment => {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new ValidationError('amountPaise must be a positive integer');
  }

  return {
    id,
    orderId,
    customerId,
    provider,
    providerSessionId: null,
    providerPaymentRef: null,
    providerRefundId: null,
    amountPaise,
    currency: 'INR',
    status: 'INITIATED',
    checkoutUrl: null,
    failureReason: null,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
};

export const attachCheckout = (
  payment: Payment,
  input: { providerSessionId: string; checkoutUrl: string },
  now: Date
): Payment => {
  if (payment.providerSessionId === input.providerSessionId && payment.checkoutUrl === input.checkoutUrl) {
    return payment;
  }

  if (payment.status !== 'INITIATED') {
    throw new InvalidPaymentTransitionError(`cannot attach checkout while payment is ${payment.status}`);
  }

  if (payment.providerSessionId !== null && payment.providerSessionId !== input.providerSessionId) {
    throw new ConflictError('checkout session already attached');
  }

  return {
    ...payment,
    providerSessionId: input.providerSessionId,
    checkoutUrl: input.checkoutUrl,
    updatedAt: now,
    version: payment.version + 1,
  };
};

export const markSucceeded = (
  payment: Payment,
  input: { providerPaymentRef: string; amountPaise: number },
  now: Date
): Payment => {
  if (payment.status === 'SUCCEEDED' || payment.status === 'REFUNDED') {
    return payment;
  }

  if (payment.status !== 'INITIATED') {
    throw new InvalidPaymentTransitionError(`cannot mark succeeded while payment is ${payment.status}`);
  }

  if (input.amountPaise !== payment.amountPaise) {
    return {
      ...payment,
      status: 'FAILED',
      failureReason: 'amount mismatch',
      providerPaymentRef: input.providerPaymentRef,
      updatedAt: now,
      version: payment.version + 1,
    };
  }

  return {
    ...payment,
    status: 'SUCCEEDED',
    providerPaymentRef: input.providerPaymentRef,
    failureReason: null,
    updatedAt: now,
    version: payment.version + 1,
  };
};

export const markFailed = (payment: Payment, reason: string, now: Date): Payment => {
  if (payment.status === 'FAILED') {
    return payment;
  }

  if (payment.status !== 'INITIATED') {
    throw new InvalidPaymentTransitionError(`cannot mark failed while payment is ${payment.status}`);
  }

  return {
    ...payment,
    status: 'FAILED',
    failureReason: reason,
    updatedAt: now,
    version: payment.version + 1,
  };
};

export const startRefund = (payment: Payment, now: Date): Payment => {
  if (payment.status === 'REFUND_INITIATED' || payment.status === 'REFUNDED') {
    return payment;
  }

  if (payment.status !== 'SUCCEEDED') {
    throw new PaymentNotRefundableError(`payment status ${payment.status} is not refundable`);
  }

  return {
    ...payment,
    status: 'REFUND_INITIATED',
    updatedAt: now,
    version: payment.version + 1,
  };
};

export const completeRefund = (payment: Payment, input: { providerRefundId: string }, now: Date): Payment => {
  if (payment.status === 'REFUNDED' && payment.providerRefundId === input.providerRefundId) {
    return payment;
  }

  if (payment.status !== 'REFUND_INITIATED') {
    throw new InvalidPaymentTransitionError(`cannot complete refund while payment is ${payment.status}`);
  }

  return {
    ...payment,
    status: 'REFUNDED',
    providerRefundId: input.providerRefundId,
    updatedAt: now,
    version: payment.version + 1,
  };
};
