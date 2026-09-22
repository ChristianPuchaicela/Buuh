# syntax=docker/dockerfile:1

# ---- Stage 1: build ----
# Compila TypeScript -> dist/ con todas las devDependencies disponibles.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: runtime ----
# Imagen final: solo dependencias de producción + el dist/ ya compilado.
# Sin devDependencies, sin @nestjs/cli, sin código fuente TypeScript.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# La imagen oficial de Node ya trae un usuario "node" (uid 1000) sin privilegios.
USER node

EXPOSE 3000
CMD ["node", "dist/main.js"]
