ARG DOCKERHUB_MIRROR=

# Stage 1: Build frontend static assets into /src/server/frontend/dist
FROM --platform=$BUILDPLATFORM ${DOCKERHUB_MIRROR}node:24-alpine AS frontend
ARG NPM_REGISTRY=
WORKDIR /src/web

RUN corepack enable && \
    if [ -n "$NPM_REGISTRY" ]; then \
      export COREPACK_NPM_REGISTRY="$NPM_REGISTRY" npm_config_registry="$NPM_REGISTRY"; \
    fi && \
    corepack prepare pnpm@11.0.1 --activate

COPY web/package.json web/pnpm-lock.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    if [ -n "$NPM_REGISTRY" ]; then \
      pnpm config set registry "$NPM_REGISTRY"; \
    fi && \
    pnpm install --frozen-lockfile

COPY web/ ./
RUN pnpm release

# Stage 2: Build static Go backend binary embedding frontend assets
FROM --platform=$BUILDPLATFORM ${DOCKERHUB_MIRROR}golang:1.27.4-alpine AS backend
ARG ALPINE_MIRROR=
ARG GOPROXY=
WORKDIR /backend-build

RUN if [ -n "$ALPINE_MIRROR" ]; then \
      sed -i "s#dl-cdn.alpinelinux.org#${ALPINE_MIRROR}#g" /etc/apk/repositories; \
    fi && \
    apk add --no-cache git ca-certificates

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    if [ -n "$GOPROXY" ]; then export GOPROXY="$GOPROXY"; fi && \
    go mod download

COPY . .
COPY --from=frontend /src/server/frontend/dist ./server/frontend/dist

ARG TARGETOS TARGETARCH VERSION COMMIT=unknown
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    : "${VERSION:?Pass VERSION from scripts/release_version.sh development-version or a release tag}" && \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build \
      -trimpath \
      -ldflags="-s -w -X github.com/usememos/memos/internal/version.Version=${VERSION} -X github.com/usememos/memos/internal/version.Commit=${COMMIT} -extldflags '-static'" \
      -tags netgo,osusergo \
      -o memos \
      ./cmd/memos

# Stage 3: Minimal Alpine runtime
FROM ${DOCKERHUB_MIRROR}alpine:3.21 AS monolithic
ARG ALPINE_MIRROR=

RUN if [ -n "$ALPINE_MIRROR" ]; then \
      cp /etc/apk/repositories /etc/apk/repositories.orig && \
      sed -i "s#dl-cdn.alpinelinux.org#${ALPINE_MIRROR}#g" /etc/apk/repositories; \
    fi && \
    apk add --no-cache tzdata ca-certificates su-exec && \
    if [ -f /etc/apk/repositories.orig ]; then \
      mv /etc/apk/repositories.orig /etc/apk/repositories; \
    fi && \
    addgroup -g 10001 -S nonroot && \
    adduser -u 10001 -S -G nonroot -h /var/opt/memos nonroot && \
    mkdir -p /var/opt/memos /usr/local/memos && \
    chown -R nonroot:nonroot /var/opt/memos

COPY --from=backend /backend-build/memos /usr/local/memos/memos
COPY --from=backend --chmod=755 /backend-build/scripts/entrypoint.sh /usr/local/memos/entrypoint.sh

USER root
WORKDIR /var/opt/memos
VOLUME /var/opt/memos

ENV TZ="UTC" \
    MEMOS_PORT="5230"

EXPOSE 5230

ENTRYPOINT ["/usr/local/memos/entrypoint.sh", "/usr/local/memos/memos"]
