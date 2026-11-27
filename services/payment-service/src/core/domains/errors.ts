export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(what: string) {
    super(`${what} not found`, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'CONFLICT');
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string) {
    super(message, 'FORBIDDEN');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION');
  }
}

export class InvalidPaymentTransitionError extends AppError {
  constructor(message: string) {
    super(message, 'INVALID_PAYMENT_TRANSITION');
  }
}

export class WebhookSignatureError extends AppError {
  constructor(message = 'webhook signature invalid') {
    super(message, 'WEBHOOK_SIGNATURE_INVALID');
  }
}

export class PaymentNotRefundableError extends AppError {
  constructor(message = 'payment is not refundable') {
    super(message, 'PAYMENT_NOT_REFUNDABLE');
  }
}

export class DependencyUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 'DEPENDENCY_UNAVAILABLE');
  }
}
