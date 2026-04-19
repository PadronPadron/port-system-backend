# Port System Backend

Backend API for river port and terminal operations with an API-first and integration-ready architecture.

This project is built to support both:
- internal port operations
- external integrations with ERP, TOS, partner, and client-facing systems

The current product direction is a river-port platform for Paraguay that can handle:
- barge operations
- truck visits
- slot planning for barges and trucks
- cargo readiness
- document workflows
- client self-service access
- audit logging
- outbound webhooks

## Product Positioning

The goal is not only to run a local dispatch process.

The goal is to build a backend that a strategic buyer could plug into a wider logistics stack without rewriting the whole system.

That is why the platform is centered around:
- modular business domains
- explicit workflow states
- API-first access
- machine-readable events
- role-scoped access
- client-scoped access keys
- company-scoped portal access
- auditable operational changes

## Current Modules

- `operations`
  Barge and terminal operation workflow
- `truck-visits`
  Truck request, scheduling, arrival, gate, loading, and completion flow
- `slots`
  Shared slot engine for `BARGE` and `TRUCK` resources
- `documents`
  Operation document tracking and readiness
- `warehouse`
  Cargo item readiness and warehouse-linked flow
- `clients`
  Global company master data
- `vessel-types`
  Vessel and barge type reference data
- `reference-data`
  Aggregated lookup data for UI and integrations
- `audit`
  Business event history
- `webhooks`
  Outbound event delivery to external systems
- `auth`
  API client management, company representative access, and onboarding
- `client-portal`
  Company-scoped endpoints for self-service access

## Main Domain Model

The current Prisma model covers:
- `Operation`
  Main barge handling entity
- `TruckVisit`
  Truck-specific terminal workflow entity
- `Slot`
  Shared time/resource reservation entity with `BARGE` and `TRUCK` slot types
- `OperationDocument`
  Attached and reviewed documents
- `OperationCargoItem`
  Cargo readiness records
- `ApiClient`
  API consumer identity and role assignment
- `CompanyPortAccess`
  Company-to-port access, tariff, and user-limit record
- `ClientUser`
  Representative of a client company who signs in with login and password
- `ClientPortalSession`
  Active session for a company representative with selected port context
- `AuditLog`
  Immutable event history
- `WebhookEndpoint`
  Registered outbound subscriber
- `WebhookDelivery`
  Delivery log for outbound events

The schema is here:
[schema.prisma](/Users/oleksandrshyshko/projects/port-system-backend/prisma/schema.prisma:1)

## Workflow Model

### Barge Operations

Main operation statuses:
- `DRAFT`
- `PLANNED`
- `READY_FOR_QUEUE`
- `IN_PROGRESS`
- `COMPLETED`
- `ON_HOLD`

Supporting readiness states:
- cargo readiness
- document readiness
- arrival status

### Truck Visits

Truck visit statuses:
- `REQUESTED`
- `SCHEDULED`
- `ARRIVED`
- `AT_GATE`
- `LOADING`
- `COMPLETED`
- `CANCELLED`

This gives the platform a clearer integration model because barges and trucks are treated as related but different workflows.

## API Overview

Base path:

```text
/api/v1
```

Swagger:

```text
/api/docs
```

Main endpoint groups:
- `/operations`
- `/truck-visits`
- `/slots`
- `/documents`
- `/warehouse`
- `/clients`
- `/vessel-types`
- `/reference-data`
- `/webhooks`
- `/auth/api-clients`
- `/client-portal`

Examples of platform actions already exposed through API:
- create and manage barge operations
- assign and release slots
- create truck visits
- assign a truck slot to a visit
- update arrival and loading states
- manage document and cargo readiness
- expose client-specific dashboards and data
- register and retry webhooks

## Authentication and Access

The platform now uses API client keys.

Requests use:
- `x-api-key`

The caller does not send the role manually anymore.
The role is resolved on the server from the stored API client record.

Example:

```bash
curl -H "x-api-key: psk_your_real_key_here" \
  http://localhost:3000/api/v1/operations
```

Admin endpoints for API clients:
- `POST /api/v1/auth/api-clients`
- `GET /api/v1/auth/api-clients`

Current roles:
- `admin`
- `port_supervisor`
- `port_dispatcher`
- `terminal_operator`
- `gate_operator`
- `yard_operator`
- `documents_officer`
- `client`
- `viewer`

Notes:
- `client` keys can be linked to a specific client company
- internal operational keys should be scoped to a single `portId`
- the old environment fallback key still exists for bootstrap access
- legacy role names are normalized internally for compatibility

For humans, the preferred access model is now:
- `Client` = legal entity or company
- `ClientUser` = representative of that company
- representatives sign in with `login/password`
- the backend returns a bearer token for portal access

## Companies, Ports, And Portal Access

The backend now uses a multi-port model:
- `Client` = global legal entity / company
- `Port` = isolated operational tenant
- `CompanyPortAccess` = the contract/access layer that connects a company to one or more ports

This means the same cargo owner or logistics company can work across several ports under one company account.

Client portal endpoints:
- `GET /api/v1/client-portal/ports`
- `GET /api/v1/client-portal/dashboard`
- `GET /api/v1/client-portal/operations`
- `GET /api/v1/client-portal/truck-visits`
- `GET /api/v1/client-portal/documents`
- `GET /api/v1/client-portal/slots`
- `POST /api/v1/client-portal/truck-visits/request`

What this means:
- a company representative sees only that company's operations, truck visits, documents, and slots
- all portal data is filtered by both `clientId` and active `portId`
- if a company has several ports, the frontend should either send `x-port-id` or call the select-port endpoint first
- a company representative can create a truck visit request without full internal-system access
- dispatch can later schedule that request onto a real truck slot

Representative access endpoints:
- `POST /api/v1/auth/client-login`
- `POST /api/v1/auth/client/change-password`
- `POST /api/v1/auth/client/logout`
- `POST /api/v1/auth/client/select-port/:portId`
- `POST /api/v1/auth/client-users`
- `PATCH /api/v1/auth/client-users/:id/deactivate`
- `PATCH /api/v1/auth/client-users/:id/reactivate`
- `POST /api/v1/auth/client-companies/onboard`
- `POST /api/v1/auth/client-companies/port-access`
- `GET /api/v1/auth/client-companies/port-access`
- `PATCH /api/v1/auth/client-companies/port-access/:id/deactivate`
- `PATCH /api/v1/auth/client-companies/port-access/:id/reactivate`

Onboarding now accepts multiple `portIds`, so one company can be connected to several ports during the initial setup.

For portal requests with multiple available ports, use:

```bash
curl -H "Authorization: Bearer CLIENT_TOKEN" \
  -H "x-port-id: PORT_ID" \
  http://localhost:3000/api/v1/client-portal/dashboard
```

## Slots

Slots are now split by transport context:
- `BARGE`
- `TRUCK`

This matters because:
- a truck visit cannot take a barge slot
- a barge operation cannot take a truck slot
- the same platform can support berth planning and gate/yard scheduling without mixing workflows

Examples:
- barge resource: `BERTH_1`
- truck resource: `TRUCK_GATE_1`

## Webhooks

The platform supports outbound event notifications to external systems.

Current capabilities:
- per-endpoint event subscriptions
- optional secret per endpoint
- HMAC SHA-256 signature
- timeout per endpoint
- delivery history
- response code and body capture
- stored request headers
- manual retry of previous deliveries

Current operation events:
- `OPERATION_CREATED`
- `OPERATION_UPDATED`
- `OPERATION_STARTED`
- `OPERATION_COMPLETED`
- `OPERATION_ON_HOLD`
- `OPERATION_RESUMED`

Headers sent to receivers:
- `x-webhook-id`
- `x-webhook-event`
- `x-webhook-timestamp`
- `x-webhook-signature` when a secret exists

Key endpoints:
- `POST /api/v1/webhooks/endpoints`
- `POST /api/v1/webhooks/deliveries/:deliveryId/retry`

## Local Development

### Requirements

- Node.js
- npm
- PostgreSQL

### Install

```bash
npm install
```

### Environment

Current local environment file:
[.env](/Users/oleksandrshyshko/projects/port-system-backend/.env:1)

Important variables:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/portdb"
API_ACCESS_KEY="change-me-before-production"
API_ACCESS_ROLE="admin"
```

### Run

Development mode:

```bash
npm run start:dev
```

Build:

```bash
npm run build
```

Production start:

```bash
npm run start:prod
```

## Docker Database Workflow

In the current local setup PostgreSQL runs in Docker.

Example container:

```text
port-postgres
```

Manual SQL files created for the current evolution of the project:
- [20260419_enhance_webhooks_integration.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_enhance_webhooks_integration.sql:1)
- [20260419_add_api_clients_auth.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_add_api_clients_auth.sql:1)
- [20260419_extend_api_client_roles.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_extend_api_client_roles.sql:1)
- [20260419_extend_api_client_for_client_portal.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_extend_api_client_for_client_portal.sql:1)
- [20260419_add_transport_and_slot_types.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_add_transport_and_slot_types.sql:1)
- [20260419_add_truck_visits.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_add_truck_visits.sql:1)
- [20260419_add_operation_hold_resume.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_add_operation_hold_resume.sql:1)
- [20260419_add_client_portal_users.sql](/Users/oleksandrshyshko/projects/port-system-backend/prisma/manual-migrations/20260419_add_client_portal_users.sql:1)

Example command pattern:

```bash
docker exec -i port-postgres psql -U postgres -d portdb < /absolute/path/to/file.sql
```

## Prisma

Generate Prisma client:

```bash
npx prisma generate
```

Seed database:

```bash
npx prisma db seed
```

Important note:

The local database currently has schema drift relative to the migration history, so use caution with `prisma migrate dev`. For this project state, manual SQL has been the safer way to roll out schema changes without resetting live data.

## Testing and Verification

Build verification:

```bash
npm run build
```

Unit tests:

```bash
npm test
```

Current status:
- build is passing
- parts of the test suite still need cleanup and better dependency mocking

## Why This Can Matter To a Strategic Buyer

The value is not just that the backend manages a local workflow.

The value is that it already shows the shape of a platform that can be extended into:
- river port operations software
- inland terminal workflow software
- truck and barge coordination
- warehouse-linked cargo orchestration
- integration middleware for ERP and TOS ecosystems

The most important strengths today are:
- explicit domain boundaries
- API coverage across the operational flow
- machine-readable statuses
- company-scoped portal access
- event propagation through webhooks
- growing support for self-service workflows

## Immediate Next Steps

High-value next steps for productization:

1. add pagination, sorting, and tighter integration filters
2. finish more truck-specific dispatch actions
3. expand client portal from read-only plus requests into full request tracking
4. stabilize tests and add e2e coverage for the main workflows
5. add deployment documentation and environment profiles
6. introduce stronger user and credential lifecycle management

## Project Structure

```text
src/
  audit/
  auth/
  client-portal/
  clients/
  documents/
  operations/
  reference-data/
  slots/
  truck-visits/
  vessel-types/
  warehouse/
  webhooks/
prisma/
  schema.prisma
  seed.ts
  manual-migrations/
test/
```
