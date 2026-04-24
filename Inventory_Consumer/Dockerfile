# Install dependencies only when needed
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM node:20-alpine AS builder
WORKDIR /app

# Next.js inlines NEXT_PUBLIC_* vars into the JS bundle at build time.
# These are public client-side keys (protected by Supabase RLS).
ENV NEXT_PUBLIC_SUPABASE_URL=https://sxfcdxtpwiidhjyjwcdn.supabase.co
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN4ZmNkeHRwd2lpZGhqeWp3Y2RuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1NDg3NzAsImV4cCI6MjA5MjEyNDc3MH0.2wofPcHC5jUkfSYeVoQDCq6fIbHOXlm_4ip-RynuG2I

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production image, copy all the files and run next
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_PUBLIC_SUPABASE_URL=https://sxfcdxtpwiidhjyjwcdn.supabase.co
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN4ZmNkeHRwd2lpZGhqeWp3Y2RuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1NDg3NzAsImV4cCI6MjA5MjEyNDc3MH0.2wofPcHC5jUkfSYeVoQDCq6fIbHOXlm_4ip-RynuG2I

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/data ./data

USER nextjs

EXPOSE 3000

ENV PORT=3000

CMD ["npm", "start"]

