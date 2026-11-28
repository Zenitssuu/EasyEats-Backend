# EasyEats Backend

Hexagonal TypeScript microservices for the EasyEats food-ordering platform. Bun workspaces, Postgres per service, SNS/SQS for async workflows, and ConnectRPC between order and restaurant.

## Services

| Service                | Programs                     | Responsibility                                       |
| ---------------------- | ---------------------------- | ---------------------------------------------------- |
| `user-service`         | api, relay                   | Profiles, addresses, admin users; user-events outbox |
| `restaurant-service`   | api, grpc                    | Catalog, owner management, media, QuoteCart gRPC     |
| `order-service`        | api, relay, consumer, expiry | Carts/orders saga; consumes payment-events           |
| `payment-service`      | api, relay, consumer         | Stripe checkout/webhooks; consumes order-events      |
| `notification-service` | api, consumer                | Email via SES/SMTP from user/order/payment events    |

## Architecture

```mermaid
flowchart LR
  Client[Client] --> ALB[ALB]
  ALB --> UserAPI[user-api]
  ALB --> RestAPI[restaurant-api]
  ALB --> OrderAPI[order-api]
  ALB --> PayAPI[payment-api]
  OrderAPI -->|"Service Connect gRPC"| RestGRPC[restaurant-grpc]
  UserAPI --> UserSNS[user-events]
  OrderAPI --> OrderSNS[order-events]
  PayAPI --> PaySNS[payment-events]
  OrderSNS --> PayConsumer[payment-consumer]
  PaySNS --> OrderConsumer[order-consumer]
  UserSNS --> NotifConsumer[notification-consumer]
  OrderSNS --> NotifConsumer
  PaySNS --> NotifConsumer
```

## Order saga

```mermaid
sequenceDiagram
  participant C as Customer
  participant O as order-service
  participant R as restaurant-service
  participant P as payment-service
  participant N as notification-service
  C->>O: Place order
  O->>R: QuoteCart gRPC
  R-->>O: Quote
  C->>P: Checkout session
  P-->>C: Stripe redirect
  Note over P: Stripe webhook
  P->>P: payment.succeeded
  P-->>O: payment-events SQS
  O->>O: order.confirmed
  O-->>N: order-events
  N-->>C: Email
```

## Run locally

Prerequisites: Bun `>= 1.4.4`, Docker.

```bash
bun install
bun run infra:up

# one-time (and after schema changes), per service:
export DATABASE_URL='postgresql://easyeats:easyeats@localhost:5432/user_db'
bun run --cwd services/user-service migrate:up
# repeat for restaurant_db, order_db, payment_db, notification_db

# copy/adapt each service's .env.example, then start programs, e.g.:
bun run --cwd services/user-service start:api
bun run --cwd services/user-service start:relay
bun run --cwd services/restaurant-service start:api
bun run --cwd services/restaurant-service start:grpc
bun run --cwd services/order-service start:api
# …relay / consumer / expiry as needed
bun run --cwd services/payment-service start:api
bun run --cwd services/notification-service start:consumer
```

Local compose brings up Postgres 16 + PostGIS, Redis, LocalStack (SNS/SQS/S3/SES), Mailpit, and Jaeger. Messaging topology matches production (`infra/local/localstack/01-messaging.sh`).

Quality gates: `bun run check` (type-check, eslint, depcruise, prettier).

## Deploy

AWS infra is Terraform under [`infra/terraform/`](infra/terraform/README.md). Images build from repo-root context:

```bash
docker build -f services/user-service/Dockerfile .
```

CI on `main` / `feat/**` runs type-check, lint, arch-lint, and format. Deploy workflow (OIDC → ECR → ECS) lives in `.github/workflows/deploy.yml` and calls `scripts/deploy-service.sh`. Migrations run as one-off ECS tasks (`bun run db/migrate.ts up`) before each service rollout — not on container start.

ECS uses `config.ecs.yaml` per service (no LocalStack endpoints). Order talks to restaurant over Service Connect at `http://restaurant.easyeats.internal:50052`.
