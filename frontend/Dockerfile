FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency files
COPY package.json package-lock.json ./
RUN npm install --legacy-peer-deps

# Copy code
COPY . .

# Set dynamic environment variable during build if needed
ENV NEXT_PUBLIC_API_URL=http://localhost:8000/api

# Build Next.js app
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app ./

EXPOSE 3000

CMD ["npm", "run", "start"]
