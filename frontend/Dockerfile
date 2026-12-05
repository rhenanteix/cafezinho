# Web Cafezinho — Next.js 16 (App Router)
FROM node:24-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . ./

# A origem da API é lida em build (rewrites) e em runtime.
ARG API_ORIGIN=http://localhost:3333
ENV API_ORIGIN=${API_ORIGIN}

RUN npm run build

FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/.next ./.next
COPY --from=build /app/next.config.ts ./next.config.ts

EXPOSE 3000
CMD ["npm", "start"]
