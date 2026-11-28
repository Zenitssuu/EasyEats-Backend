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

export class InvalidOrderTransitionError extends AppError {
  constructor(message: string) {
    super(message, 'INVALID_ORDER_TRANSITION');
  }
}

export class IdempotencyKeyReusedError extends AppError {
  constructor(message = 'idempotency key reused with a different request') {
    super(message, 'IDEMPOTENCY_KEY_REUSED');
  }
}

export class CheckoutNotAllowedError extends AppError {
  constructor(message = 'order is not cancellable', code = 'ORDER_NOT_CANCELLABLE') {
    super(message, code);
  }
}

export class DependencyUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 'DEPENDENCY_UNAVAILABLE');
  }
}
