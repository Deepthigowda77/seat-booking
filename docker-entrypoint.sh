#!/bin/sh
set -e
bun run db:push
bun run db:seed
exec bun run server/index.ts