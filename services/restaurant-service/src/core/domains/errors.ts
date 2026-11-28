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

export class RestaurantClosedError extends AppError {
  constructor(message = 'restaurant is not accepting orders') {
    super(message, 'RESTAURANT_CLOSED');
  }
}

export class OutsideDeliveryAreaError extends AppError {
  constructor(message = 'delivery point is outside the restaurant delivery area') {
    super(message, 'OUTSIDE_DELIVERY_AREA');
  }
}

export class ItemUnavailableError extends AppError {
  constructor(message = 'menu item is unavailable') {
    super(message, 'ITEM_UNAVAILABLE');
  }
}

export class InvalidVariantError extends AppError {
  constructor(message = 'invalid variant selection') {
    super(message, 'INVALID_VARIANT');
  }
}

export class BelowMinimumOrderError extends AppError {
  constructor(message = 'order subtotal is below the restaurant minimum') {
    super(message, 'BELOW_MINIMUM_ORDER');
  }
}
