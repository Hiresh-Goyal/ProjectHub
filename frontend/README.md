# ProjectHub: frontend

A React + TypeScript single-page app for the [ProjectHub](../README.md) Spring Boot backend: projects, tasks, company workspaces, and a global admin console, with a public landing page in front.

It talks to the real REST API under `/api/v1`. Nothing is mocked in the app: every number on screen is computed from API responses, and every action calls an endpoint that exists.

## What you can do

| Area | Details |
|---|---|
| **Landing** | The product told as a scroll: a sample board that the cursor turns into the assistant's view, a three-dimensional walk through the real screens, an assistant demo that builds itself as you scroll, a switch that shows what each role can do, and a closing panel that opens out. Phones and anyone who asks for less motion get a plain, unpinned version. Light and dark theme. |
| **Auth** | Register, sign in, sign out. Short-lived access token plus a refresh cookie: a reload or a new tab keeps you signed in, sign-out reaches every tab, and a session the server has ended returns to sign-in with an explanation. |
| **Onboarding** | Create a company (the invitation code is shown once, with copy) or join one with a code. |
| **Dashboard** | Counts, due-this-week, overdue, completion, status and priority breakdowns, upcoming deadlines, latest projects. |
| **Projects** | Grid or list, search, status filter, sort, create / edit / delete with confirmation. |
| **Project detail** | Overview, task board and list, member management, task assignment. |
| **Tasks** | Kanban board with drag and drop (mouse, touch, keyboard), list view, filters and sort kept in the URL, create / edit / delete, due dates, overdue markers. |
| **My tasks** | What is assigned to you, plus every task you can see. |
| **Assistant** | Ask about your projects and tasks. The page is the board of one project with the chat in a panel beside it (two tabs, Board and Chat, on a smaller screen). Ask what to work on next and the tasks it picks light up on the board with a number and its reason while the rest turn grey. Ask it to break work into tasks and the new ones appear as dashed *Suggested* cards in To Do, each with **Add to project** and **Review first**; an added one turns into a real card in the same place. Saved chats are behind a **History** button, and choosing an older answer's **Show on board** brings its picture back. |
| **Team** | People in your company (company admins and project owners); rotate the invitation code; transfer the company-admin role. |
| **Settings** | Profile, email, password, theme, sign out, leave the company. |
| **Admin console** | Global admins only: users (global administrators are marked), promotion, deletion, and a card for every company. |
| **Company pages** | Global admins only: click a company to see everything about it in one place, with Overview, People, Projects and Tasks tabs. Built from existing endpoints (see API facts). |

## Stack

React 19 · TypeScript (strict) · Vite 7 · Tailwind CSS v4 · Radix primitives with shadcn-style components · Motion for React · React Router 7 · TanStack Query 5 · React Hook Form + Zod 4 · dnd-kit · Lucide · Vitest · Playwright (e2e).

## Run it locally

You need **Node 20.19 or newer** and the backend running (by default on `http://localhost:8080`).

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

Open it as **`localhost`**, not `127.0.0.1`. The backend only accepts sign-ins from the addresses in its `FRONTEND_URL` setting, which defaults to `http://localhost:5173`; from any other address sign-in fails with "The server doesn’t accept sign-ins from this web address".

In development the app calls `/api/v1` on its own origin and the Vite dev server proxies it to the backend, so there is no CORS to configure. If your backend is not on port 8080:

```bash
DEV_PROXY_TARGET=http://localhost:9090 npm run dev
```

The backend needs `JWT_SECRET` (Base64, at least 32 bytes) to start; see the [root README](../README.md).

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | build time | Base URL of the API **including `/api/v1`**. Defaults to `/api/v1` (dev proxy). A production build that doesn't set it shows a clear configuration error; set it to the full `https://…` URL, or to `/api/v1` when your host forwards that path to the backend (see Deploy). |
| `VITE_SERVER_TIME_ZONE` | build time | IANA time zone of the machine the backend runs on, for “5 minutes ago” labels (the API sends times without a zone). Default `UTC`. |
| `DEV_PROXY_TARGET` | shell, dev server only | Where the dev proxy forwards `/api/v1`. Default `http://localhost:8080`. |
| `DEV_HOST` | shell, dev server only | Address the dev server listens on. Default `localhost`; the backend's `FRONTEND_URL` has to list whatever you open. |

On Vercel, add `VITE_API_BASE_URL` (and `VITE_SERVER_TIME_ZONE`, if your backend's clock isn't UTC) under **Project → Settings → Environment Variables**, then redeploy. Locally the defaults are enough, so no `.env` file is needed, and `.env` files are left out of git.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the API proxy. |
| `npm run build` | Type-check, then production build to `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run typecheck` | `tsc` for app and tooling configs. |
| `npm run lint` | ESLint (including the React Compiler rules). |
| `npm test` | Unit tests (Vitest). |
| `npm run e2e` | Browser end-to-end suites against a mock backend. See [Testing](#testing). |

## Deploy to Vercel

1. Import the repository and set **Root Directory** to `frontend`. Vite is detected; [`vercel.json`](vercel.json) adds the SPA fallback so deep links work.
2. Decide where the sign-in cookie lives, because it decides whether people stay signed in after a reload:
   - **Same address (recommended).** Set `VITE_API_BASE_URL=/api/v1` and forward that path to the backend by adding a rewrite **above** the existing one in `vercel.json`:

     ```json
     {
       "rewrites": [
         { "source": "/api/v1/:path*", "destination": "https://your-backend.onrender.com/api/v1/:path*" },
         { "source": "/(.*)", "destination": "/index.html" }
       ]
     }
     ```

     The browser only ever talks to your Vercel address, so the refresh cookie belongs to that site and every browser accepts it. On the backend set `COOKIE_SECURE=true` and keep `COOKIE_SAME_SITE=Lax`.
   - **Different addresses.** Set `VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1`, and on the backend `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=None`. Sign-in works, but the cookie is now set by a different site, which some browsers refuse (Safari always, others in private windows or with strict privacy settings). Where it is refused, the session lasts until the page is reloaded.
3. On the backend set `FRONTEND_URL` to the address people open (for example `https://your-app.vercel.app`, no trailing slash; several addresses can be separated by commas). It allows CORS **and** is checked on sign-in, refresh and sign-out, so a mismatch shows "The server doesn’t accept sign-ins from this web address".
4. Redeploy after changing `VITE_API_BASE_URL` (it is read at build time).

The same-address option relies on Vercel passing the backend's `Set-Cookie` header (and the browser's cookie and `Origin` headers) through its rewrite. Vercel's documentation doesn't spell that out and it has not been tried against a live deployment here, so check after the first deploy that a reload keeps you signed in. If it doesn't, use the "different addresses" setup above. For long assistant answers: Vercel gives a forwarded request 120 seconds to start answering on every plan ([changelog, May 2025](https://vercel.com/changelog/cdn-origin-timeout-increased-to-two-minutes)), far more than the assistant needs.

## How it talks to the backend

**Authentication.** `POST /auth/login` returns a short-lived access token (15 minutes) and sets a **refresh token in an HttpOnly cookie** that scripts cannot read. The app keeps the access token **in memory only** and sends it as `Authorization: Bearer …`; no token or password is ever written to `localStorage` or `sessionStorage`. The cookie is only sent to `/auth/*`.

- **Renewing.** A request that meets an expired token gets a `401` with no body. The app then calls `POST /auth/refresh`, which trades the cookie for a new token and rotates the cookie, and repeats the request. Requests that expire together share **one** refresh, and a Web Lock makes tabs take turns, because the server treats a refresh token used twice as theft and ends that sign-in everywhere.
- **A 401 is not always the end of the session.** If a brand-new token is refused too, the app asks `GET /users/me` before it gives up. When the server still knows the token, only that one request was refused: a Spring Boot server can send a refusal as a 401 (this backend did for `GET /admin`, before its access-denied reply was added), so the call fails as the 403 it really is and nobody is signed out. When the server doesn't know the token either, the session is over.
- **Reload or new tab.** A small “signed in” hint in `localStorage` (it holds no secret) says a session is worth restoring. Behind a short "Restoring your session" screen the cookie is traded for a token and `GET /users/me` loads the profile, so protected pages never flash and nobody is bounced to sign-in by a reload. Without the hint the app doesn't try, so a reload after signing out stays signed out and visitors who never signed in cause no failed requests.
- **Signing out.** `POST /auth/logout` revokes the refresh token and clears the cookie. The hint is removed first, so signing out sticks even if that call can't be made (offline, say), and other tabs sign out too.
- **How long it lasts.** A sign-in lasts at most 7 days: the server keeps the original expiry when it rotates the cookie. After that, or when the server ends a session for any reason, the app returns to sign-in with an explanation and brings you back to the page you were on. A screen that has somehow lost its session says "You're signed out" with a **Sign in** button that does the same.
- **When the server can't be reached** while restoring (offline, 5xx, timeout, or a web address the server doesn't accept) the session is **kept**: you get *Try again* or *Sign out instead*, never a silent sign-out.
- **Changing your email.** The access token names the old address, so the next request is refused; the app renews the token and carries on. **Changing your password** makes the server revoke every refresh token you have, this device's included: the app signs in again with the new password so this device keeps going, and your other devices have to sign in again.
- **Security trade-offs.** Cross-site request forgery against the cookie endpoints is stopped by the server's origin check (`FRONTEND_URL`). A script injected into the page (XSS) can't read the refresh cookie, but could use the access token while the page is open, which is why the token is short-lived and never stored.

**Roles.** Company roles (`COMPANY_ADMIN`, `COMPANY_MEMBER`) are separate from global administrators. Global admin status is detected by probing `GET /admin` (200 or 403, and a 401 that the server sends for a refusal counts as a 403), since no user field exposes it. The UI mirrors the backend's rules so people only see actions that will work; the server remains the authority and every refusal is shown with its reason.

| Action | Who |
|---|---|
| See a project and its tasks | Owner, member, company admin, global admin |
| Change a task's status | Project owner, company admin, global admin, or a **member who is assigned to that task** |
| Create a project | Any user with a company |
| Edit/delete a project; create/edit/delete tasks; add/remove members; assign tasks | Project owner, company admin, global admin |
| Rotate invitation code; transfer admin role | Company admin |
| Admin console | Global admin |

**API facts that shape the interface.** These are limits of the current API, handled rather than hidden:

- There is no per-project task endpoint. The app loads `GET /tasks` once, shares it through the query cache, and filters by project on the client. Assignees need one `GET /tasks/{id}/assignees` per task.
- `GET /users` is scoped by role: global admins get everyone, company admins and **project owners** their own company, and everyone else `403`. So anyone who can manage a project picks members from a searchable list; entering a user ID is only the fallback when the server refuses the list (and a failed load shows a retry instead of an empty list).
- Different endpoints take different IDs: members use a **user ID**, assigning a task uses a **project-member ID**, and unassigning uses the **assignment ID**. These are separate branded types in the code so they can't be mixed up.
- There is no "list companies" or "get company by id" endpoint. A global admin does receive every user, project and task, and each says which company it belongs to, so a company page is assembled from those three lists (`lib/companies.ts`, unit-tested). Its numbers are the same ones the rest of the app shows, and one company's data never appears on another's page. The invitation code is stored hashed and isn't shown.
- `GET /admin/getGlobalAdmins` (global admins only) lists who holds the role, so the admin console marks them and doesn't offer to promote someone twice. If that route is missing or fails, the console still works and says the list is unavailable. There is no endpoint to revoke the role.
- Tasks have no manual order; the board sorts within a column by the chosen sort (due date by default). Only status is stored.
- The invitation code is stored hashed. It is shown once, when created or rotated.

Task status changes are optimistic: the card moves immediately, and if the server refuses, it moves back with a message. Cards a person can't move (a member looking at a task that isn't theirs) have no drag grip or menu, and the task's details say who can change the status. If the assignment changed while the page was open, the server's refusal is shown and the controls update.

Saved assistant conversations are deleted by the server when a person is removed from a company, leaves it, or is deleted, and the dialogs for those actions say so.

**The assistant's board.** An assistant answer that recommends tasks or proposes new ones always belongs to one project (the backend refuses anything else), so the page draws it on that project's board (`lib/ai-lens.ts`, unit-tested):

- *Recommendations* become numbered picks. The number is simply the order the backend listed them in (it sends no score), and the reason is the backend's own text. Completed tasks are never recommended.
- *Proposals* become dashed cards in To Do. **Add to project** calls the backend's accept route; **Review first** opens the normal task form filled in. Either way the card turns into the real task in the same place. Only the project owner, a company admin or a global admin can add; a member sees the suggestions and is told why there are no buttons.
- One answer carries at most 5 picks and 10 suggestions. An older answer that was only text has no project saved with it, so it has no picture to bring back. A picked or added task that was deleted since is counted ("1 picked task is no longer in your list.") instead of drawn.
- The board follows the project chosen in the message box (remembered in this browser), or the project of the answer you pick with **Show on board**.

## Project structure

```text
src/
├── api/          typed client, endpoint functions, error parsing, query client
├── auth/         session (token in memory, refresh cookie), restore on load, route guards
├── components/
│   ├── ui/       design-system primitives (button, dialog, select, …)
│   ├── tasks/    board, cards, list, forms, detail dialog
│   ├── projects/ company/ domain/ feedback/ layout/ brand/
│   ├── assistant/ chat thread, message box, saved-chat list, and the board the answers are drawn on
├── hooks/        TanStack Query hooks and URL-state hooks
├── lib/          permissions, filters, stats, companies, formatting, motion constants
├── pages/        one folder per route (landing, auth, dashboard, projects, …)
├── styles/       globals.css: tokens and base styles
└── theme/        light / dark / system provider
e2e/              mock backend and Playwright suites
```

Rules worth knowing: permissions live in one place (`lib/permissions.ts`) and are unit-tested; all request code goes through `api/client.ts`; query keys are namespaced by resource so a mutation invalidates only what it changed.

## Testing

```bash
npm test             # 273 unit tests: API client and session persistence, the admin check, error parsing and messages, permissions, filters, formatting, assistant conversations, what the assistant's answers mark on a board, company pages, the roles list
npm run e2e          # ~335 browser checks across twelve suites
```

The e2e command starts a **mock backend** (`e2e/mock-server.mjs`, port 8099) and a dev server (port 5199), runs the suites, and shuts both down. It never touches port 8080 or 5173. The first time, install the browser with `npx playwright install chromium`.

The mock is a test double written from the API reference and the backend's service rules; it is not the real server. The suites cover the whole app in a real browser: sign-in and registration, onboarding, every project and task flow including drag and drop and rollback, member and assignment rules, role-based UI for member / company admin / global admin, settings (email and password changes keep the session alive, also across a reload), session restore after a reload (including a rejected or unreachable server), the project-owner people list, the global-administrator list, per-company pages for administrators, expired sessions, a server that answers a refusal with a bare 401, a screen that has lost its session and its Sign in button, mobile layouts at 390px with no horizontal overflow, reduced motion, the landing page's scroll-driven sections (the demo, the screen walk, the closing panel) at chosen scroll positions, and an axe-core accessibility scan of every main page in light and dark.

Run the real backend for any manual or integration checking.

## Accessibility, motion, performance

- Semantic landmarks, labelled controls, visible focus, and WCAG AA contrast in both themes (checked by axe in the e2e run).
- Drag and drop has a keyboard path (focus the grip, Space, arrow keys, Space) and a menu alternative on every card; touch uses long-press or the menu.
- Motion respects `prefers-reduced-motion`: movement and scaling are removed; simple fades remain.
- Routes are code-split; the largest chunk is about 100 kB gzipped, and the landing page is its own 14 kB chunk plus eight screenshots that load lazily. Fonts are self-hosted.

See [DESIGN.md](DESIGN.md) for the design system.
