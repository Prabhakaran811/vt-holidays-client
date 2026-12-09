# VT Holidays Transport Management

React and Vite application for VT Holidays — Tours and Travels. Use Node.js 22.13 or newer.

```powershell
cd web
npm ci
Copy-Item .env.example .env.development.local
npm run dev
```

Open http://localhost:5173. Start the existing backend separately. Set VITE_API_BASE_URL to its complete /api/v1 URL. The example uses http://localhost:5000/api/v1. Configure the backend allowlist for the exact frontend origin. In production, serve web and API on the same HTTPS site for the SameSite refresh cookie. A same-origin deployment can use /api/v1. Configure the static host to return index.html for client routes. Frontend environment variables are public configuration and must contain no credentials.

## Cloudflare Workers with the Render backend

Run `npm run build` from the web directory. The tracked `.env.production`
sets `VITE_API_BASE_URL=/api/v1`. If Cloudflare has a build variable with that
name, set it to `/api/v1` or remove it so Vite uses the file. Build variables
override Vite's environment files and are embedded in the compiled assets.
Deploy using `web/wrangler.jsonc` as the Worker configuration. The Worker serves the SPA
and proxies `/api/v1/*` to the Render origin configured in that file. This
keeps browser API calls and the refresh cookie on the same host. In the Render
service environment, set `NODE_ENV=production` and add
`https://vt-holidays-client.veyon.workers.dev` to the comma-separated
`CORS_ORIGINS` value without a trailing slash.

Before signing in, check `/api/v1/health` on the Worker URL for JSON. A
refresh request from the app with no session should return 401 JSON.

## Commands

| Command           | Purpose                                                    |
| ----------------- | ---------------------------------------------------------- |
| npm run dev       | Vite development server on port 5173                       |
| npm run build     | Strict TypeScript check and production bundle in dist/     |
| npm run preview   | Serve the compiled bundle locally                          |
| npm run typecheck | TypeScript only                                            |
| npm run lint      | ESLint                                                     |
| npm run format    | Prettier                                                   |
| npm test          | Vitest and React Testing Library with mocked HTTP requests |

## Stack and layout

- src/api holds HTTP contracts, an RTK Query API and Redux Toolkit store, and in-memory session state.
- src/ui contains the Material UI theme, responsive shell, shared components and CSS.
- src/features contains authentication, the API-driven dashboard, and fleet pages, forms and tables.
- tests contains component and API contract tests. No application database is used by these tests.

The application uses React Router, MUI X Data Grid Community, React Hook Form with Zod validation, Recharts, Lucide React and Sonner. The original logo is supplied as public/branding/vt-holidays-logo.jpeg. Display cropping is applied in CSS. The source asset is preserved.

## Authentication

Browser login sends transport web, X-TMS-Client: web, and includes credentials. Access tokens and identity are held in Redux memory with Redux DevTools disabled. The backend owns the HttpOnly refresh cookie. Protected 401 responses share one refresh request within the app. Web Locks serialize refresh requests across tabs where supported. Backend role and resource checks remain authoritative. Password change revokes sessions and returns the user to login. Save, delete and assignment operations use the existing routes and response envelope and refresh affected caches.

For permissions, workflows, routes and dashboard limits, see the [web application guide](../docs/WEB_APPLICATION_GUIDE.md).
