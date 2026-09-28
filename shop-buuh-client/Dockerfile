# syntax=docker/dockerfile:1

# ---- Stage 1: build ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# NEXT_PUBLIC_* se inlinea en el bundle del cliente EN BUILD TIME, no en runtime.
# Por eso va como build-arg y no como variable de entorno del contenedor final.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# URL pública del sitio (spec 015): canónicas, sitemap y Open Graph. Sin ella
# el sitio no se indexa (robots.txt bloquea todo). Se incrusta en el build.
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

RUN npm run build

# ---- Stage 2: runtime ----
# next.config.ts tiene output: 'standalone', así que .next/standalone ya trae
# un server.js mínimo con solo las dependencias que realmente usa el build.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

USER node

EXPOSE 3002
ENV PORT=3002
CMD ["node", "server.js"]
