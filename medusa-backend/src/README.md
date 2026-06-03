# Medusa Backend Source Code

This directory contains the source code for the WeChat Mini-Program Shop Medusa backend.

## Directory Structure

```
src/
├── api/                    # API routes and controllers
│   ├── routes/            # Route definitions
│   │   ├── store/        # Customer-facing routes
│   │   ├── admin/        # Admin portal routes
│   │   └── custom/       # Custom/webhook routes
│   └── middlewares/       # Custom middleware
│       ├── error-handler.ts
│       ├── logger.ts
│       └── rate-limiter.ts
│
├── models/                 # Data models (TypeORM entities)
│   └── index.ts
│
├── services/               # Business logic services
│   └── index.ts
│
├── repositories/           # Data access layer
│   └── index.ts
│
├── subscribers/            # Event subscribers
│   └── index.ts
│
├── loaders/                # Application loaders
│   └── index.ts
│
├── utils/                  # Utility functions
│   ├── config.ts          # Configuration parsing
│   ├── validators.ts      # Validation functions
│   └── formatters.ts      # Formatting functions
│
├── types/                  # TypeScript type definitions
│   └── index.ts
│
└── index.ts                # Main entry point
```

## Development Guidelines

### Adding New Routes

1. Create route file in `api/routes/store/` or `api/routes/admin/`
2. Export router from the route file
3. Import and register in the respective index file

### Adding New Services

1. Create service file in `services/`
2. Extend Medusa's `TransactionBaseService`
3. Export from `services/index.ts`

### Adding New Models

1. Create model file in `models/`
2. Extend Medusa's base entity
3. Add TypeORM decorators
4. Export from `models/index.ts`
5. Create migration: `npm run migrations:create AddCustomerFields`

### Adding New Repositories

1. Create repository file in `repositories/`
2. Extend TypeORM's `Repository`
3. Export from `repositories/index.ts`

## Testing

- Unit tests: `*.spec.ts`
- Integration tests: `*.integration.spec.ts`
- Property tests: `*.property.spec.ts`

Run tests:
```bash
npm run test:unit
npm run test:integration
npm run test:property
```

## Configuration

Configuration is loaded from environment variables defined in the root `.env` file.
See `utils/config.ts` for configuration parsing logic.

## Error Handling

All errors are caught by the global error handler middleware (`api/middlewares/error-handler.ts`).
Use Medusa's `MedusaError` class for consistent error handling.

## Logging

Request logging is handled by the logger middleware (`api/middlewares/logger.ts`).
Use the injected `logger` service for application logging.
