export type QuoteLineInput = {
  menuItemId: string;
  quantity: number;
  variantOptionIds: string[];
};

export type QuotedLine = {
  menuItemId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  variantOptionIds: string[];
};

export type Quote = {
  restaurantId: string;
  ownerId: string;
  restaurantName: string;
  restaurantPhone: string;
  lines: QuotedLine[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  estimatedDeliveryMinutes: number;
};

export type CatalogGatewayPort = {
  quoteCart(input: {
    restaurantId: string;
    lines: QuoteLineInput[];
    deliveryLatitude: number;
    deliveryLongitude: number;
  }): Promise<Quote>;
};
