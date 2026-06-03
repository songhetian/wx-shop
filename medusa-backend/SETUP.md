# Medusa Backend Setup Guide

This guide will help you set up and run the Medusa backend service for the WeChat Mini-Program Shop.

## Prerequisites

- Node.js 18+ installed
- MySQL 8.0+ running
- Redis 7.0+ running
- Docker and Docker Compose (optional, for containerized setup)

## Quick Start (Docker)

The easiest way to get started is using Docker Compose from the project root:

```bash
# From project root directory
docker-compose up -d mysql redis
docker-compose up medusa-backend
```

This will:
1. Start MySQL and Redis services
2. Build and start the Medusa backend
3. Run database migrations automatically
4. Start the development server on port 9000

## Manual Setup

### 1. Install Dependencies

```bash
cd medusa-backend
npm install
```

### 2. Configure Environment

Ensure the root `.env` file has the correct database and Redis configuration:

```env
# Database Configuration
DATABASE_TYPE=mysql
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_USERNAME=medusa_user
DATABASE_PASSWORD=your_password
DATABASE_NAME=medusa_db

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_URL=redis://localhost:6379

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
COOKIE_SECRET=your-super-secret-cookie-key-change-this-in-production
```

### 3. Run Database Migrations

```bash
npm run migrations:run
```

This will create all necessary database tables.

### 4. Seed Initial Data (Optional)

```bash
npm run seed
```

This will create:
- Default admin user
- Sample product categories
- Test products

### 5. Start Development Server

```bash
npm run dev
```

The server will start on `http://localhost:9000`

## Verify Installation

### Check Health Endpoint

```bash
curl http://localhost:9000/store/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "service": "medusa-backend",
  "version": "1.0.0"
}
```

### Check Database Connection

```bash
# Connect to MySQL
mysql -h localhost -u medusa_user -p medusa_db

# List tables
SHOW TABLES;
```

### Check Redis Connection

```bash
# Connect to Redis
redis-cli

# Test connection
PING
```

## Development Workflow

### Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests
npm run test:integration

# Run property tests
npm run test:property
```

### Building for Production

```bash
# Build TypeScript
npm run build

# Start production server
npm run start
```

### Database Migrations

```bash
# Create a new migration
npm run migrations:create AddCustomerFields

# Run pending migrations
npm run migrations:run

# Revert last migration
npm run migrations:revert
```

## API Documentation

Once the server is running, you can access:

- **Store API**: `http://localhost:9000/store/*`
  - Customer-facing endpoints for mini-program
  - Authentication, products, cart, orders

- **Admin API**: `http://localhost:9000/admin/*`
  - Management endpoints for admin portal
  - Product management, order management, analytics

- **Admin Dashboard**: `http://localhost:7001`
  - Built-in Medusa admin interface

## Troubleshooting

### Port Already in Use

If port 9000 is already in use, change it in `.env`:

```env
PORT=9001
```

### Database Connection Failed

1. Verify MySQL is running:
   ```bash
   docker ps | grep mysql
   ```

2. Check credentials in `.env`

3. Test connection manually:
   ```bash
   mysql -h localhost -u medusa_user -p
   ```

### Redis Connection Failed

1. Verify Redis is running:
   ```bash
   docker ps | grep redis
   ```

2. Test connection:
   ```bash
   redis-cli ping
   ```

### TypeScript Compilation Errors

1. Clean build artifacts:
   ```bash
   npm run clean
   ```

2. Reinstall dependencies:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. Rebuild:
   ```bash
   npm run build
   ```

## Project Structure

```
medusa-backend/
├── src/
│   ├── api/              # API routes and controllers
│   ├── models/           # Data models (TypeORM entities)
│   ├── services/         # Business logic services
│   ├── repositories/     # Data access layer
│   ├── subscribers/      # Event subscribers
│   ├── loaders/          # Application loaders
│   ├── utils/            # Utility functions
│   └── types/            # TypeScript type definitions
├── medusa-config.js      # Medusa configuration
├── tsconfig.json         # TypeScript configuration
├── package.json          # Dependencies and scripts
└── Dockerfile            # Docker image definition
```

## Next Steps

- [ ] Implement user authentication (Task 2.3)
- [ ] Add product management features (Task 3.1)
- [ ] Implement inventory management (Task 3.3)
- [ ] Add order processing (Task 5.3)
- [ ] Integrate WeChat payment (Task 6.1)

## Support

For issues or questions:
1. Check the main project README
2. Review the design document in `.kiro/specs/weixin-shop/design.md`
3. Check the tasks list in `.kiro/specs/weixin-shop/tasks.md`
