#!/bin/sh
set -e
echo "Applying database migrations..."
/cli/node_modules/.bin/prisma migrate deploy --schema /app/prisma/schema.prisma
echo "Checking starting data..."
node /app/prisma/seed.mjs
echo "Starting app on port ${PORT}..."
exec node /app/server.js
