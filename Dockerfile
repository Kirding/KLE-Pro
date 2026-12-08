# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=false \
    npm ci
COPY . .
RUN npm run build

FROM golang:1.25-bookworm AS kad
WORKDIR /src
RUN git clone --depth 1 https://github.com/swill/kad.git .
ENV CGO_ENABLED=0
RUN go build -o /out/kad ./cmd/kad

FROM node:22-bookworm-slim AS production
WORKDIR /app
RUN groupadd --system appgroup && useradd --system --gid appgroup --home /app appuser
COPY --from=web --chown=appuser:appgroup /app/dist ./dist
COPY --from=web --chown=appuser:appgroup /app/server.mjs ./server.mjs
COPY --from=kad --chown=appuser:appgroup /out/kad ./kad
USER appuser
ENV PORT=8080 \
    KAD_BIN=/app/kad
EXPOSE 8080
CMD ["node", "server.mjs"]
