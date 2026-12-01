# Commerce Operations Suite

Commerce Operations Suite is an open-source operations suite for multi-store commerce, covering inventory, orders, customers, payments, and marketplace integrations.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Repository Layout](#repository-layout)
- [Requirements](#requirements)
- [Local Setup](#local-setup)
- [Database Setup](#database-setup)
- [Run the Application](#run-the-application)
- [Shopify Integration](#shopify-integration)
- [Build and Quality Checks](#build-and-quality-checks)
- [Security and Production Notes](#security-and-production-notes)
- [Related Documentation](#related-documentation)
- [License](#license)

## Features

- Role-based sign-in and dashboards for super administrators, administrators, and staff roles.
- Shop and user administration.
- Product catalog, product variants, images, inventory, and stock management.
- Order management, customer records, filtering, and export/print workflows.
- Shopify store connections, product and inventory synchronization, and order integration.
- Shopify and generic webhook handling, event logging, and WebSocket updates.
- Configurable development and production URLs for the role-specific portals.

## Technology

- **Frontend:** React 18, Vite 5, React Router, React Icons
- **Backend:** Node.js, Express 5, WebSocket server
- **Database:** MySQL with `mysql2`
- **Authentication:** JWT and bcrypt
- **Shopify:** Shopify Admin API and webhooks

## Repository Layout

```text
.
├── backend/
│   ├── db/              # Database migrations and feature schemas
│   ├── middleware/      # API authentication middleware
│   ├── routes/          # Auth, customer, order, Shopify, and webhook routes
│   ├── services/        # Integration and order-processing services
│   ├── server.js        # Express and WebSocket server
│   └── package.json     # Backend dependencies and scripts
├── src/
│   ├── components/      # Shared UI and dashboards
│   ├── config/          # Frontend URL configuration
│   ├── context/         # Application and user state
│   ├── features/        # Orders, customers, and webhook features
│   ├── hooks/           # Shared React hooks
│   ├── routes/          # Frontend routing
│   └── utils/           # API client and utilities
├── seller_portal_schema.sql
├── package.json         # Frontend dependencies and scripts
└── vite.config.js
```

Runtime uploads are written under `backend/uploads/`. The directory is intentionally ignored by Git; keep uploaded shop logos and product images out of public commits.

## Requirements

- Node.js 18 or newer and npm
- MySQL 8 or a compatible MySQL server
- A database account with access to the application databases
- A Shopify development store and custom app only if you plan to use the Shopify integration

## Local Setup

1. Clone the repository and install frontend dependencies:

   ```bash
   git clone https://github.com/amirbouguerra/commerce-operations-suite.git
   cd commerce-operations-suite
   npm install
   ```

2. Install backend dependencies:

   ```bash
   cd backend
   npm install
   cd ..
   ```

3. Create a frontend environment file by copying `.env.example` to `.env.local`. Set the local API and portal URLs:

   ```dotenv
   VITE_APP_ENV=development
   VITE_API_URL=http://localhost:5000
   VITE_SUPER_ADMIN_URL=http://sa.localhost:5173
   VITE_ADMIN_URL=http://admin.localhost:5174
   VITE_STAFF_URL=http://staff.localhost:5175
   VITE_WS_URL=ws://localhost:5000
   ```

4. Create `backend/.env` with the database and server settings for your machine:

   ```dotenv
   DB_HOST=localhost
   DB_USER=your_mysql_user
   DB_PASSWORD=replace_with_your_local_password
   DB_DATABASE=auth_system
   DB_NAME=seller_portal

   SELLER_DB_HOST=localhost
   SELLER_DB_USER=your_mysql_user
   SELLER_DB_PASSWORD=replace_with_your_local_password
   SELLER_DB_NAME=seller_portal

   JWT_SECRET=replace_with_a_long_random_secret
   PORT=5000
   API_URL=http://localhost:5000
   ```

   `DB_DATABASE` is used by the main API connection. `DB_NAME` is used by the customer routes. The two seller database variables are used by the main API and integration setup scripts. Use values appropriate to your MySQL installation; do not commit either environment file.

## Database Setup

The application connects to an authentication database (`auth_system`) and a seller portal database (`seller_portal`). The repository does not provide a complete clean-room schema for `auth_system`; provision its base tables using your approved schema before starting the API.

The root `seller_portal_schema.sql` creates the seller portal schema and its core tables. Review it and apply it to a development database before using the application. Shopify and webhook features have additional SQL files under `backend/db/`; apply the migrations required by the features you enable, in the order appropriate to your existing schema.

`fix_database.sql` is a repair/update script for an existing `auth_system` database, not a fresh database installer. Review all SQL and take a backup before applying changes to any database with existing records. Do not run migration or repair scripts against production until they have been reviewed and tested in a separate environment.

## Run the Application

Start the backend from a terminal:

```bash
cd backend
npm run dev
```

Start all three Vite portal instances from a second terminal at the repository root:

```bash
npm run dev:all
```

The frontend scripts and default local URLs are:

| Portal | Command | URL |
| --- | --- | --- |
| Super admin | `npm run dev:sa` | `http://sa.localhost:5173` |
| Admin | `npm run dev:admin` | `http://admin.localhost:5174` |
| Staff | `npm run dev:staff` | `http://staff.localhost:5175` |

The backend listens on port `5000` by default. If the `*.localhost` names do not resolve on your system, add the required local host entries or use the host setup supported by your development environment. The API and WebSocket URLs in the frontend environment file must match the backend address.

## Shopify Integration

Shopify is optional. To connect a development store:

1. Create and install a custom app in the Shopify store.
2. Configure only the API scopes needed by the integration, including the relevant product, order, and inventory permissions.
3. In the application, open the Shopify connection workflow and enter the store domain and credentials.
4. Configure `API_URL` as a publicly reachable HTTPS address when Shopify needs to deliver webhooks. A local-only URL cannot receive Shopify callbacks.
5. Keep Shopify tokens and webhook secrets in the application database or secret manager; never put them in source code or commit them.

See [Shopify Integration Guide](SHOPIFY-INTEGRATION-GUIDE.md), [Shopify Quick Start](README-SHOPIFY.md), and [Webhook Setup](SHOPIFY-WEBHOOKS-SETUP.md) for detailed instructions.

## Build and Quality Checks

From the repository root:

```bash
npm run build
npm run lint
```

To serve the production build locally after building:

```bash
npm run preview
```

The backend package currently provides `start` and `dev` scripts. No automated test script is defined in the root package manifest.

## Security and Production Notes

- Never commit `.env`, `.env.local`, `backend/.env`, database dumps, customer/order exports, or files from `backend/uploads/`.
- Use a unique, high-entropy `JWT_SECRET` and unique credentials for each environment. Rotate any credentials that may have been exposed.
- The current backend CORS middleware accepts requests from any origin. Restrict it to the deployed frontend origins before production use.
- Set `API_URL` to the correct HTTPS endpoint for production webhook delivery and configure TLS at the public edge.
- Review access control, upload handling, database permissions, logging, and all SQL migrations for your deployment before exposing the service publicly.
- Vite is configured to emit source maps for builds. Review whether source maps should be published with your production assets.
- The repository has no `LICENSE` file yet. Add a license before allowing reuse under specific terms.

## Related Documentation

- [Orders and modular features](ORDERS-MODULAR-FEATURE.md)
- [Inventory system](INVENTORY-SYSTEM.md)
- [Generic webhooks](GENERIC-WEBHOOKS-GUIDE.md)
- [Incoming webhooks](INCOMING-WEBHOOKS-SYSTEM.md)
- [Secure image handling](SECURE-IMAGES-IMPLEMENTATION.md)
- [Database troubleshooting](MYSQL-FIX-GUIDE.md)

## License

Licensed under the [MIT License](LICENSE).