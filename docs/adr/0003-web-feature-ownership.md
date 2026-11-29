# Keep page-specific client behavior with its route

Each route owns its page composition, client state, and page-specific behavior. `apps/web/src/ui/` holds reusable design-system primitives; promote a route's component there only when another feature needs it. This keeps page behavior close to its route and avoids abstractions for hypothetical consumers. Server code is organized separately, by feature ([ADR 0005](0005-server-feature-folders.md)).
