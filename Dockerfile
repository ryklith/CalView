# Build stage
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Serve stage: one image for every calendar. Configuration comes from
# CALVIEW_* environment variables, turned into config.js on container start.
FROM nginx:alpine

RUN apk add --no-cache jq

COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
COPY conf.d/default.conf /etc/nginx/conf.d/default.conf
COPY docker/write-config.sh /docker-entrypoint.d/40-calview-config.sh

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
