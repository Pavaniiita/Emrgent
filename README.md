# Hearth & Co — AI-Powered Smart Co-Living & Roommate Matching Platform

**Find the right place. Find the right people. Live better together.**

A full-stack, multipage co-living and roommate matching web application featuring a calm, understated neutral UI, weighted lifestyle compatibility scoring, graph-based multi-person group matching, location intelligence & virtual tours, shared expense & chore management, verified reviews, and hardened API security.

---

## Architecture & Multipage Structure

- **Frontend (`client/`)**: React 19 + TypeScript + React Router + Vite, organized into modular pages (`HomePage`, `DemoPage`, `DiscoverPage`, `PropertiesPage`, `GroupsPage`, `AssistantPage`, `ExpensesPage`, `ChoresPage`, `ReviewsPage`, `ProfilePage`, `SecurityPage`, `AuthPage`) with a muted neutral color palette.
- **Backend (`server/`)**: Express + TypeScript + Node built-in `node:sqlite` (`DatabaseSync` with WAL mode & foreign keys) serving both `/api/*` endpoints and the production client bundle.

### Core Modules
1. **Interactive User Flow & Live Notification Demo (`/demo`)**: Visualizes the 6-step user journey and provides a live two-user match notification & mutual chat walkthrough.
2. **Roommate Discovery & Mutual Matching (`/discover`)**: 7-factor weighted lifestyle compatibility, explainable strengths/differences/dealbreakers, live persistent notifications, mutual-match acceptance gating before private messaging, user blocking, and requirement posts.
3. **Location Intelligence & Virtual Tours (`/properties`)**: Property search with commute time, transit/essentials map, resident-consent preference visibility, 360° interactive pan room views, floorplan dimensions, and live walkthrough scheduling.
4. **Multi-Person Group Compatibility (`/groups`)**: Graph-based pairwise analysis that highlights the weakest edge (preventing hidden conflict inside 3–4+ person groups) and recommends compatible additions/replacements.
5. **Agentic AI Accommodation Assistant (`/assistant`)**: Multi-turn tool-calling agent (`search_properties`, `find_compatible_roommates`, `evaluate_group_graph`, `estimate_living_costs`) with persistent SQLite session memory, clarification prompts when city/budget is missing, full execution trace inspection, and optional `GEMINI_API_KEY` function-calling mode with deterministic fallback.
6. **Shared Expenses & Responsibilities (`/living/expenses`, `/living/chores`)**: Equal/custom expense splits, minimum-transfer debt settlement, recurring reminders, and rotating chore calendars.
7. **Verified Reviews & Moderation (`/reviews`)**: 8-category ratings restricted to verified stays, right-of-reply responses, review appeals, and private moderated disturbance reporting.
8. **Privacy & Security Center (`/profile`, `/security`)**: Consent-gated matching, visibility controls, security audit log, JSON data export, password rotation (invalidating older tokens), and permanent account deletion.

---

## CI/CD & Automation

- **GitHub Actions CI (`.github/workflows/ci.yml`)**: Automatically runs `npm run install:all`, `npm run typecheck`, `npm test`, `npm run build`, a live production `/api/health` + SPA smoke check, and a `docker build` check on every push and pull request.

---

## Security Controls

- **Password Security**: Per-user 16-byte random salt + `crypto.scryptSync` + `crypto.timingSafeEqual`.
- **Sessions**: HMAC-SHA256 signed JWT stored in `HttpOnly`, `SameSite=Lax` (and `Secure` in production) cookies, with `token_version` revocation on password change.
- **CSRF Protection**: `X-Requested-With: coliving-client` header verification + strict `Origin` check on all state-changing API requests.
- **Browser & API Hardening**: `helmet` (CSP, `X-Frame-Options: DENY`, `Referrer-Policy`), tiered `express-rate-limit`, `128kb` JSON body limit, strict Zod input validation, parameterized SQL queries, and output sanitization.
- **Production Guardrail**: Server refuses to boot in `NODE_ENV=production` if `SESSION_SECRET` is unset or a placeholder.

---

## Local Development

```bash
# 1. Install dependencies for server & client
npm run install:all

# 2. Run backend (port 4000) and Vite dev server (port 5173)
npm run dev
```

### Demo Accounts
All seeded resident accounts share the password `CoLiving@2026!`:
- `aarav.mehta@example.com` (Bengaluru · Whitefield)
- `ananya.rao@example.com` (Bengaluru · Whitefield)
- `diya.nair@example.com` (Hyderabad · Hitech City)

---

## Testing & Verification

```bash
# Typecheck server and client
npm run typecheck

# Run unit & security integration tests
npm test

# Build production bundle
npm run build
```

---

## Deployment

### Option A: Docker / Docker Compose
```bash
export SESSION_SECRET=$(openssl rand -hex 32)
docker compose up -d --build
```
Healthcheck endpoint: `GET /api/health`

### Option B: Node.js / Render / Railway / VPS
Set environment variables (see `.env.example`):
- `NODE_ENV=production`
- `PORT=4000`
- `SESSION_SECRET=<strong-random-64-char-secret>`
- `CORS_ORIGIN=https://your-domain.com`
- `DB_PATH=./data/coliving.db`

Then run:
```bash
npm run install:all
npm run build
npm start
```
