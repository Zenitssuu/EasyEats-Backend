# Migrations run as a separate one-off ECS task (`bun run db/migrate.ts up`), not on container start.
# HEALTHCHECK probes the default --program=api HTTP server on /healthz. Non-api ECS tasks
# (consumer) do not rely on this Dockerfile HEALTHCHECK; ECS uses task-definition / ALB checks only.
FROM oven/bun:1.4 AS deps
WORKDIR /app

COPY package.json bun.lock tsconfig.base.json ./
COPY packages/kit/package.json packages/kit/
COPY packages/contracts/package.json packages/contracts/
COPY services/user-service/package.json services/user-service/
COPY services/restaurant-service/package.json services/restaurant-service/
COPY services/order-service/package.json services/order-service/
COPY services/payment-service/package.json services/payment-service/
COPY services/notification-service/package.json services/notification-service/

RUN bun install --frozen-lockfile --production --ignore-scripts

FROM deps AS app
COPY packages/kit packages/kit
COPY packages/contracts packages/contracts
COPY services/notification-service services/notification-service
WORKDIR /app/services/notification-service

FROM app
LABEL org.opencontainers.image.title="notification-service"
ENV NODE_ENV=production
USER bun
EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:3005/healthz').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["bun", "run", "entrypoint.ts"]
CMD ["--program=api"]
