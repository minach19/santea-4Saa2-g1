FROM node:22-alpine
WORKDIR /app
COPY santea-frontend/package.json santea-frontend/package-lock.json ./
RUN npm ci
COPY santea-frontend/ ./
EXPOSE 4200
CMD ["npx", "ng", "serve", "--host", "0.0.0.0"]

