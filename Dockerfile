FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt NODE_USE_SYSTEM_CA=1 npm ci --no-audit --no-fund
COPY . .
ARG VITE_SESSION_RENEWAL=false
RUN npm run build

FROM nginx:stable-alpine
COPY --chmod=644 nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /srv/web/
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
