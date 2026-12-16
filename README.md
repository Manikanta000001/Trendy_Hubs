# Trendy Hubs

Trendy Hubs is a fashion storefront and admin catalog application. The React/Vite frontend reads catalog data from the Express API backed by MongoDB. The admin area uses the same API for catalog and store operations.

## What is integrated

- Storefront routes and the existing admin panel are served by React Router (`/` and `/admin/*`).
- The storefront loads products, product details, categories, brands, and active banners from the backend. Product data is adapted to the existing storefront UI; there are no hardcoded demo product or brand lists.
- Cart and wishlist state remain in browser `localStorage`.
- Admin login, session restore, refresh, and logout use the backend. Access tokens are held in memory and refresh tokens use an HTTP-only cookie.
- Admin catalog tools use the API for products, categories, brands, variants/inventory, inventory logs, banners, dashboard/analytics, admin profile, and store settings.
- Product image upload and deletion are wired to Cloudinary through backend endpoints.
- Backend startup validates required configuration, connects to MongoDB, and provides `/api/health`.
- SPA fallback configuration is included in `frontend/public/_redirects` for static hosts that support Netlify-style redirects.

## Technology

- Frontend: React, React Router, Vite, Tailwind CSS, GSAP
- Backend: Node.js, Express, Mongoose, JWT, bcryptjs
- Data and media: MongoDB and optional Cloudinary

## Requirements

- Node.js and npm
- A MongoDB database the backend can connect to
- Cloudinary credentials if you want to use admin image uploads

## Local setup

Install each app's dependencies from its own folder:

```bash
cd backend
npm install
```

```bash
cd frontend
npm install
```

Create local environment files by copying the examples:

```text
backend/.env.example  -> backend/.env
frontend/.env.example -> frontend/.env
```

Set the backend values in `backend/.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000`. |
| `NODE_ENV` | No | Use `development` locally. |
| `MONGODB_URI` | Yes | MongoDB connection string. |
| `JWT_ACCESS_SECRET` | Yes | Secret used to sign access tokens. |
| `JWT_REFRESH_SECRET` | Yes | Secret used to sign refresh tokens. |
| `CLIENT_ORIGINS` | Yes for local browser access | Comma-separated allowed frontend origins; local default is `http://localhost:5173`. |
| `CLOUDINARY_CLOUD_NAME` | For image management | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | For image management | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | For image management | Cloudinary API secret. |
| `MANI_ADMIN_PASSWORD` | To seed first admin | Password for the `Mani` super-admin account created by the seed script. |
| `ADMIN_PASSWORD` | To seed second admin | Password for the `Admin` account created by the seed script. |

Use unique, strong JWT secrets. In production each must be at least 32 characters. Keep `.env` files private and do not commit credentials. The frontend example points `VITE_API_BASE_URL` to `http://localhost:5000/api/v1`; change it for a different API address.

### Create admin accounts

The seed script creates the `Mani` (`super_admin`) and `Admin` (`admin`) users if they do not already exist. Set both password variables in `backend/.env`, then run:

```bash
cd backend
npm run seed:admins
```

Existing users are skipped; the script does not reset their passwords. If these accounts already exist in your database, use the existing credentials or update passwords through your established secure admin process.

### Seed a starter catalog

To add starter catalog data for an initially empty store, run:

```bash
cd backend
npm run seed:products
```

This creates 12 sample active products with stock variants, hosted Unsplash image URLs, and any missing categories/brands. It is safe to run again: existing categories, brands, and product slugs are left as-is. Added products carry the `demo-seed` tag so you can identify and archive them in the admin panel. The script does not delete or overwrite catalog records.

### Start the apps

Run each process in its own terminal:

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The admin panel is at `http://localhost:5173/admin`. Backend health is at `http://localhost:5000/api/health`.

## Useful commands

Run from the corresponding folder:

```bash
# frontend
npm run build
npm run lint
npm run preview

# backend
npm run start
npm run dev
npm run seed:admins
```

## API areas

The API base path is `/api/v1`:

- `/auth`: admin login, refresh, and logout
- `/products`: public product list/details and protected admin product/image operations
- `/categories` and `/brands`: public catalog lists and protected admin management
- `/inventory`: protected inventory summary, adjustments, and logs
- `/banners`: active public banners and protected admin banner management
- `/dashboard`: protected overview and catalog analytics
- `/admin`: protected profile, password, and store settings
- `/uploads/image`: protected Cloudinary upload for banners, categories, and brands

Admin endpoints require an authenticated admin session. Public requests should not need a token.

## Things to check before release

### Configuration and accounts

- [ ] Set the correct MongoDB URI and confirm the backend connects to the intended database.
- [ ] Set unique JWT secrets; use secrets of at least 32 characters in production.
- [ ] Set `CLIENT_ORIGINS` to the exact deployed storefront origin(s), without allowing origins you do not control.
- [ ] Seed or verify an admin account, then confirm login with its actual credentials.
- [ ] Configure Cloudinary and check upload/delete if image management is needed.
- [ ] Set the production `VITE_API_BASE_URL` at frontend build time and configure the hosting platform to serve the SPA fallback for `/admin` routes.

### Storefront

- [ ] Confirm the public product list, product details, categories, brands, and active banners match the MongoDB data.
- [ ] Check product cards and detail pages when records have missing/optional images or fields.
- [ ] Check search/filter/sort and responsive layouts with the real catalog.
- [ ] Confirm cart and wishlist persist after reload and behave as expected when catalog items are archived.

### Admin and protected actions

- [ ] Test login, page reload/session restore, token refresh after access-token expiry, and logout.
- [ ] Create, edit, and archive a product; verify changes in both admin and storefront.
- [ ] Create/update/deactivate categories and brands and verify storefront filtering.
- [ ] Adjust variant stock and confirm inventory logs record the changes accurately.
- [ ] Create, edit, activate/deactivate, and delete banners; verify only active/in-date banners appear publicly.
- [ ] Check dashboard counts and analytics against the current database contents.
- [ ] Update profile/password and store settings, then verify persistence after reload.
- [ ] Try invalid inputs and unauthorized requests; confirm helpful validation errors and that protected endpoints still return 401/403 where appropriate.
- [ ] If configured, upload and delete a product image and verify the Cloudinary asset and product record stay in sync.

### Current scope and limits

- Checkout, payments, order management, customer management, and discount APIs are not implemented in this integration. Do not treat the admin's legacy screens for those areas as connected to live backend data.
- Cart and wishlist are browser-local; they are not synchronized to customer accounts or a server.
- End-to-end authenticated mutation and Cloudinary checks remain to be performed with a dedicated test admin account and configured credentials. Public API, health, unauthenticated protection, frontend build/lint, and server startup checks were performed during integration.
- No database migration is required for this work. New optional fields support catalog and store-setting values; existing records should remain intact.

## Project layout

```text
backend/
  src/controllers/   API handlers
  src/models/        Mongoose schemas
  src/routes/        API routes
  src/services/      Cloudinary service
  src/scripts/       Admin seeding script
frontend/
  components/        Storefront and admin UI
  src/services/      API, auth, and store clients
  public/            Static assets and SPA redirect rules
```
