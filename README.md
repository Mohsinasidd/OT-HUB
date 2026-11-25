# OT Hub

OT Hub is a small full-stack web app for Sundar Precision Works (a fictional manufacturing plant) to manage overtime (OT) slots, instead of doing it over WhatsApp and Excel.

There are three kinds of users:

- **Employee** — sees open OT slots for their own department, can say "I'm available", can withdraw, and can see their own OT history and this week's total against their personal weekly cap.
- **Manager** — creates OT slots for their own department, reviews who signed up, approves or rejects them, and can see a monthly report for their department.
- **Admin (HR)** — creates user accounts, sets each employee's weekly OT cap, and can see reports for every department plus the full audit log.

This document explains how to run the project, how it is built, and the decisions behind it, written so that someone with about a year of MERN experience can follow it end to end.

## 1. Tech stack

Kept intentionally simple — nothing here needs a very senior background to understand:

- **Backend:** Node.js, Express, MongoDB with Mongoose, JWT for login, bcrypt for password hashing, Zod for request validation, Helmet + CORS + rate limiting + Mongo sanitization for basic security.
- **Frontend:** React (Vite), React Router for pages, plain `axios` for API calls, React Context for the one piece of state that is actually global (who is logged in). No Redux/Zustand/React Query — explained in section 6.
- **Styling:** one plain CSS file, no UI framework, so there is nothing extra to learn to read the markup.
- **Testing:** Jest + Supertest against an in-memory MongoDB (`mongodb-memory-server`), so tests never touch your real database.

## 2. Project structure

```
/server              Express API
  /src
    config/          MongoDB connection
    models/          Mongoose schemas (User, Slot, Signup, AuditLog)
    middleware/       auth, error handling, rate limiting
    validators/       Zod schemas + a small "validate" middleware
    services/        all business rules live here (not in routes, not in the client)
    controllers/      thin — just call a service and send the response
    routes/           maps HTTP method + path to a controller
    app.js            builds the Express app (used by both server.js and the tests)
    server.js         actually starts listening
  seed.js             creates demo users, slots and signups
  tests/              Jest + Supertest tests
  api.http            a REST Client collection you can run in VS Code

/client               React app (Vite)
  /src
    api/              one file per resource, all axios calls live here
    context/          AuthContext (login state)
    components/       shared UI pieces (buttons, badges, tables, etc. are just plain elements + CSS, these are the few genuinely reusable ones)
    pages/            one folder per role (employee / manager / admin) plus shared pages
    utils/            small date/CSV helpers

README.md             this file
WRITTEN.md            answers to the "Part D" questions
TIME_LOG.md           template to fill in with your actual time spent
```

## 3. Running it locally

### 3.1 Requirements

- Node.js 18 or newer
- A MongoDB instance — either installed locally, or a free MongoDB Atlas cluster

### 3.2 Backend

```bash
cd server
cp .env.example .env     # then edit .env if your MongoDB URL is different
npm install
npm run seed              # creates demo users, slots and signups
npm run dev                # starts the API on http://localhost:5000
```

### 3.3 Frontend

In a second terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev                # starts the UI on http://localhost:5173
```

Open `http://localhost:5173` in your browser.

### 3.4 Running the backend tests

```bash
cd server
npm test
```

These spin up an in-memory MongoDB automatically, so you don't need a database running to run the tests.

## 4. Environment variables

**server/.env**

| Variable         | Meaning                                              |
| ----------------- | ----------------------------------------------------- |
| `PORT`             | Port the API listens on                               |
| `MONGO_URI`        | MongoDB connection string                              |
| `JWT_SECRET`       | Secret used to sign login tokens — change this in real use |
| `JWT_EXPIRES_IN`   | How long a login token stays valid (e.g. `8h`)         |
| `CLIENT_ORIGIN`    | The frontend's URL, used for the CORS allow-list       |

**client/.env**

| Variable         | Meaning                        |
| ----------------- | -------------------------------- |
| `VITE_API_URL`     | Base URL of the backend API      |

## 5. Seeded accounts

After `npm run seed`, every account below uses the password **`Password@123`**.

| Role                   | Email                            |
| ----------------------- | --------------------------------- |
| Admin (HR)              | `admin@othub.com`                 |
| Manager — Machining      | `manager.machining@othub.com`     |
| Manager — Assembly       | `manager.assembly@othub.com`      |
| Employee — Machining      | `ravi@othub.com`, `suresh@othub.com`, `amit@othub.com`, `vikram@othub.com` |
| Employee — Assembly       | `priya@othub.com`, `neha@othub.com`, `sanjay@othub.com`, `pooja@othub.com` |

The seed script deliberately sets up **Ravi Kumar** so you can see the weekly cap rule (BR-6) in action: he already has 10 approved hours this coming week (4h + 6h), and there is a *pending* 4-hour Friday slot waiting for a manager to approve. If you log in as the Machining manager and try to approve that pending signup, you will get a 409 response explaining that approving it would push Ravi to 14 hours against his 12-hour cap — this matches the worked example in the assignment document exactly.

The seed script also creates a slot that is already full, a slot that was cancelled (so you can see its signup was automatically withdrawn), and a couple of pending signups in the Assembly department so the manager screen has something to approve or reject right away.

## 6. Key decisions (and why)

**Why business rules live in a "service" layer, not in routes.** Every BR-1 to BR-9 rule is implemented in `server/src/services/*.js`, never inside a controller or inside React. Controllers are intentionally thin — they just call a service function and send back whatever it returns. This is what the assignment calls for (A5), and it also means the same rule can never accidentally be skipped by a different route or client.

**Why I used 409 for most business-rule rejections, and 422 for slot shape problems.** The worked example in the brief explicitly says either 409 or 422 is acceptable, as long as I explain the choice. I used **422 Unprocessable Entity** only when the *data itself* is impossible regardless of anything else in the database — e.g. a slot whose end time is before its start time, or a slot longer than 6 hours. I used **409 Conflict** for every rule where the problem is that something else in the current database state collides with this request — the slot is already full, the employee is already approved for an overlapping slot, approving would breach the weekly cap, or the signup was already decided by someone else. These are all "the world changed under you" situations, which is exactly what 409 is for.

**Why `approvedCount` is stored directly on the `Slot` document.** Rather than counting `Signup` documents every time I need to know if a slot is full, I keep a running `approvedCount` field on the slot itself and update it with `$inc` inside the same atomic `findOneAndUpdate` that checks the headcount limit. This is what makes the "two managers click Approve on the last spot at the same time" case (see `WRITTEN.md`, D1) actually safe — the increment and the capacity check happen as one atomic database operation, so MongoDB — not my application code — decides who wins the race.

**Why a partial unique index enforces "one active signup per slot" (BR-3).** `Signup` has a unique index on `(slot, employee)` that only applies when `status` is `pending` or `approved` (a MongoDB partial index). This means the database itself refuses a second active signup, instead of relying on an application-level check that could race. A withdrawn or rejected signup doesn't count, so an employee can sign up again later for the same slot if they previously withdrew.

**Why dates/times are stored both as readable strings and as UTC instants.** Each `Slot` stores `date` ("YYYY-MM-DD") and `startTime`/`endTime` ("HH:mm") exactly as the manager typed them (for easy display and for the date-range filter), **and** `startAt`/`endAt` as real UTC `Date` instants computed from those strings assuming Asia/Kolkata (IST, UTC+5:30). All business-rule comparisons (future check, overlap, duration, weekly window) use the UTC instants, never string comparison.

**Why state management is just React Context + local `useEffect`/`useState` (B7).** The only state that is genuinely shared across the whole app is "who is currently logged in," which is exactly what `AuthContext` holds. Every page fetches and owns its own data with `useEffect` + `useState`. For an app this size, pulling in Redux Toolkit, Zustand or React Query would add real complexity (actions, stores, query caching) to solve a problem this app doesn't have yet. If the app grew to need shared server-state caching across many pages, React Query would be the first thing I'd reach for.

**Indexes, and why.** `Slot` is indexed on `(department, status, startAt)` because almost every slot list query filters by department and status and sorts by start time. `Signup` is indexed on `(employee, status)` because the weekly-cap and overlap checks always look up "this employee's approved signups." `AuditLog` is indexed on `createdAt` (descending) for the paginated audit screen, and on `(targetType, targetId)` in case you ever want "show me the history of this one slot."

## 7. Known limitations

These are the honest gaps — see `WRITTEN.md` for the longer discussion of several of these.

- The overlap and weekly-cap checks are safe against two people clicking Approve on the *same* signup or the *same* slot at the same time, but not perfectly safe against the same employee being approved for two *different* overlapping slots at the exact same instant by two different managers (a narrow race — see `WRITTEN.md`, D1).
- There is no refresh-token flow — the JWT is a single access token stored in `localStorage` with a fixed expiry, and logging out just removes it client-side. A stolen token stays valid until it expires. This is listed as a bonus item in the brief and was not built.
- There's a backend `PATCH /api/slots/:id` endpoint and it's tested, but there's no "Edit Slot" screen in the frontend — only Create, List, Detail (with Approve/Reject), and Cancel.
- Everything assumes one time zone (Asia/Kolkata) across the whole company — see `WRITTEN.md`, D5, for what would need to change for a second plant in a different time zone.
- Frontend automated tests were not written (explicitly optional in the brief).

## 8. API summary

See `server/api.http` for a ready-to-run collection (works directly with the VS Code "REST Client" extension, or you can read it as plain documentation). All endpoints are under `/api`.

| Method | Path | Who | What it does |
| --- | --- | --- | --- |
| POST | /auth/login | Public | Log in, get a JWT |
| GET | /auth/me | Any logged-in user | Current profile |
| POST | /users | Admin | Create a user |
| GET | /users | Admin, Manager | List users (manager sees only their department) |
| PATCH | /users/:id/ot-cap | Admin | Change an employee's weekly OT cap |
| POST | /slots | Manager | Create a slot in their own department |
| GET | /slots | Any user | List slots, scoped by role, filterable by status/date |
| GET | /slots/:id | Any user | Get one slot |
| PATCH | /slots/:id | Manager | Edit a slot (blocked once it has approved signups) |
| POST | /slots/:id/cancel | Manager | Cancel a slot and withdraw all its signups |
| POST | /slots/:id/signups | Employee | Mark availability for a slot |
| GET | /slots/:id/signups | Manager | List who signed up for a slot |
| PATCH | /signups/:id/decision | Manager | Approve or reject a signup |
| DELETE | /signups/:id | Employee | Withdraw a signup |
| GET | /me/signups | Employee | Own signup history |
| GET | /me/weekly-summary | Employee | This week's approved hours vs. cap |
| GET | /reports/monthly?month=YYYY-MM | Admin, Manager | Approved OT hours per employee for a month |
| GET | /audit-logs | Admin | Paginated audit trail |

Every error response has the same shape: `{ "error": { "message": "...", "details": ... } }`.

## 9. How I tested this

I ran the full flow end-to-end against a real local MongoDB (not just the automated tests) while building this: logged in as each seeded account, created and cancelled slots, signed up and withdrew as an employee, approved and rejected signups as a manager (including reproducing the exact "would bring weekly OT to 14h, cap is 12h" scenario from the assignment's worked example), created a user and changed an OT cap as admin, and read the paginated audit log and the monthly aggregation report. The automated backend test suite (`npm test` in `/server`) covers login failure, wrong-role access, headcount-limit rejection, overlap rejection, weekly-cap rejection, and the one-signup-per-slot rule.
