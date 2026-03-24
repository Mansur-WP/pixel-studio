# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains the **PixelStudio** photography studio management system — a full-stack React/Express app.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui, PWA-enabled
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: JWT (jsonwebtoken) + bcryptjs; cookie key `ps_token`; token payload `{id, role}`
- **File uploads**: Multer to `artifacts/api-server/uploads/`
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Build**: esbuild (ESM bundle for API), Vite (frontend)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port 8080)
│   │   └── src/routes/     # auth, clients, photos, gallery, invoices, payments, staff, dashboard
│   ├── pixelstudio/        # React/Vite frontend (proxies /api + /uploads → localhost:8080)
│   └── mockup-sandbox/     # Component preview server
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## PixelStudio Features

- **Roles**: ADMIN and STAFF
- **Clients**: Full CRUD, status tracking (Pending/Editing/Ready/Delivered)
- **Photos**: Upload via Multer, stored in `uploads/`, served statically
- **Galleries**: Public sharing via 32-char hex token (no auth required)
- **Invoices**: Auto-numbered INV-0001 format, PDF preview
- **Payments**: Payment tracking (Pending/Partial/Paid)
- **Staff management**: Admin can create/deactivate/manage staff
- **Dashboards**: Role-based views with stat cards and activity feeds
- **PWA**: Offline support via service worker, IndexedDB sync queue

## Database Tables

`users`, `password_reset_sessions`, `clients`, `galleries`, `photos`, `invoices`, `payments`

## Default Credentials

- **Admin**: admin@pixelstudio.com / admin123
- Staff are created by admin via the Manage Staff page

## API Routes

All routes prefixed with `/api`:
- `POST /api/auth/login` — login (role: "admin" | "staff")
- `GET /api/auth/me` — get current user
- `GET/POST/PUT/DELETE /api/clients` — client CRUD
- `POST /api/clients/:clientId/photos` — upload photos
- `DELETE /api/photos/photo/:id` — delete photo
- `GET /api/gallery/:token` — public gallery (no auth)
- `GET/POST /api/invoices` — invoice management
- `GET/POST /api/payments` — payment management
- `GET/POST/PUT/DELETE /api/staff` — staff management (admin only)
- `GET /api/dashboard/admin` — admin stats
- `GET /api/dashboard/staff` — staff stats

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — only emit `.d.ts` files during typecheck

## Key Configuration

- Frontend Vite proxy: `/api` and `/uploads` → `http://localhost:8080`
- API server port: 8080 (set via PORT env var)
- JWT secret: `JWT_SECRET` env var (defaults to dev fallback)
- JWT expiry: 7 days
