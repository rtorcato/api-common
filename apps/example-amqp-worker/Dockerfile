FROM node:26-alpine
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY patches/ ./patches/
COPY packages/ ./packages/
COPY apps/example-amqp-worker/ ./apps/example-amqp-worker/

RUN pnpm install

# Build workspace packages before starting the app
RUN pnpm -r --filter './packages/**' build

WORKDIR /app/apps/example-amqp-worker

CMD ["pnpm", "dev"]
