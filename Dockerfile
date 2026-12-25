# syntax=docker/dockerfile:1
# Production image: Angular build served by non-root nginx. The API and sign-in addresses are NOT baked in:
# the entrypoint renders /tmp/dynamic-env.json from environment variables (see docker/40-dynamic-env.sh).
FROM node:26.15.1-alpine3.25 AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build:prod

FROM nginxinc/nginx-unprivileged:1.31.7-alpine3.24 AS runtime
USER root
RUN apk del --no-cache nginx-module-geoip nginx-module-image-filter nginx-module-njs nginx-module-xslt \
 && apk upgrade --no-cache
# nginx-unprivileged already runs as uid 101; say so, so scanners see a non-root user. Keep this line.
USER 101
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker/dynamic-env.json.template /etc/nginx/dynamic-env.json.template
COPY --chmod=0755 docker/40-dynamic-env.sh /docker-entrypoint.d/40-dynamic-env.sh
COPY --from=build /app/dist/BookStore/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["sh", "-c", "wget -q -O /dev/null http://127.0.0.1:8080/ && wget -q -O /dev/null http://127.0.0.1:8080/dynamic-env.json"]
