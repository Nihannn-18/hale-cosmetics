# The website as a container image: install, build, and run `next start`. NEXT_PUBLIC_API_BASE_URL is baked into the pages at
# build time (the browser calls the API directly), so it is a build argument: the compose passes the site's own address, because
# in production the same proxy serves the site and the API on one domain.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# The whole install is kept, not only the production packages: Next reads next.config.ts, and that needs TypeScript at start.
COPY --from=build /app/package.json /app/package-lock.json /app/next.config.ts /app/tsconfig.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/.next .next
COPY --from=build /app/public public
USER node
EXPOSE 3000
# API_BASE_URL (where the website's server reaches the API) comes from the compose at run time.
CMD ["npx", "next", "start", "-p", "3000"]
