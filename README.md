# BookHaven — Editorial Digital Bookstore

A full-stack bookstore starter inspired by the catalogue breadth and Tamil-literature focus of Panuval and CommonFolks. This is an original implementation, not a copy of either site's branding or source code.

## Stack
- Angular 20 standalone application, TypeScript, SCSS, Angular Signals, RxJS, Angular Router
- Spring Boot 3.4 / Java 21 REST API
- PostgreSQL (Docker Compose)
- Spring Security/JWT integration point (demo auth endpoint clearly marked)

## Run locally

### Requirements
- Node.js 20.19+ or 22.12+, npm
- Java 21+, Maven 3.9+
- Docker Desktop (optional, for PostgreSQL)

### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 2. Start the API
```bash
cd backend
mvn spring-boot:run
```
API: http://localhost:8080/api
Health: http://localhost:8080/actuator/health

### 3. Start Angular
```bash
cd frontend
npm install
npm start
```
Open http://localhost:4200

The frontend has a local demo catalogue fallback so the storefront can be explored before the API is running. Set `apiUrl` in `frontend/src/environments/environment.ts` to change the API URL.

## Included screens
- Storefront: home, catalogue/search/filter/sort, book details, cart, sign-in, account, author and publisher discovery
- Admin: dashboard, books, orders, inventory and customers
- Responsive header/footer, reusable product cards, badges, rating, skeleton/loading and empty states

## Demo behaviour vs production requirements
The catalogue and cart are usable with demo data. Checkout creates an order through the API when available; payment is intentionally a provider integration seam. Before production, configure a real identity provider or complete JWT issuance/refresh/revocation, payment gateway webhooks and server-side signature verification, email/SMS delivery, shipping provider, secrets management, rate limits, audit retention, backups, monitoring, privacy/consent and security testing. Never store card details in this application.

## Project structure
```text
bookhaven/
  frontend/  Angular standalone storefront + admin
  backend/   Spring Boot REST API + JPA entities
  docker-compose.yml
```

## Route map

| Route | Screen |
|---|---|
| `/` | Editorial home |
| `/books` and `/search` | Searchable catalogue with filters and sorting |
| `/books/:slug` | Book detail and related titles |
| `/cart` | Reactive shopping bag |
| `/checkout` | Delivery details and order API integration point |
| `/sign-in` | Sign-in UI (auth API not yet implemented) |
| `/account` | Reader account landing |
| `/authors`, `/publishers` | Discovery directories |
| `/admin` | Admin dashboard with illustrative metrics |
| `/admin/books`, `/admin/orders`, `/admin/inventory`, `/admin/customers` | Admin list views with sample rows |

## API implemented
- `GET /api/status`
- `GET /api/books` (optional `q`, `category`, `language` query parameters)
- `GET /api/books/{slug}`
- `POST /api/orders` (validates contact fields, book IDs, quantities and available stock; persists order record)
- `GET /actuator/health`

## Important implementation status
This repository is a production-oriented foundation, not a production-certified deployment. The public catalogue and order creation API are implemented. The sign-in UI and bearer-token interceptor are frontend integration points only: a real user table, password hashing, JWT issuance/refresh/revocation, account endpoints and role enforcement still need to be implemented. The current Spring Security configuration is explicitly a local-development permissive configuration. Do not expose it publicly. The admin UI currently uses illustrative sample data and must be connected to protected admin APIs. Payment is not processed; the order API does not collect money. Add a payment provider, server-side payment-intent creation, signed webhook verification and idempotency before accepting live orders. Also add shipping, transactional email/SMS, observability, database migrations (Flyway/Liquibase), rate limiting, backup/restore, privacy/retention controls and automated security tests.

## Configuration
Copy `backend/.env.example` values into your environment or set the variables directly. Change the local database password for any shared environment. Never commit real credentials.
