# ---- build the React app ----
FROM node:22-alpine AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# commit SHA from CI, so open tabs can tell a new build was deployed
ARG GIT_SHA=""
RUN GIT_SHA="$GIT_SHA" npm run build

# ---- PocketBase serves the API, the admin UI (/_/) and the built app ----
FROM alpine:3.22
ARG PB_VERSION=0.40.6
ARG TARGETARCH
RUN apk add --no-cache ca-certificates tzdata unzip wget \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH:-amd64}.zip" -O /tmp/pb.zip \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip \
 && apk del unzip
WORKDIR /pb
COPY pb_migrations ./pb_migrations
COPY --from=web /app/dist ./pb_public
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
VOLUME /pb/pb_data
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
ENTRYPOINT ["/entrypoint.sh"]
