# Part D: Written Responses

## D1. Two managers approve the same last spot at the same moment

My approve flow does two separate atomic database updates instead of one "read, check, write" step:

1. `Slot.findOneAndUpdate({ _id, approvedCount: { $lt: headcountRequired } }, { $inc: { approvedCount: 1 } })` — this only succeeds if there is still room, and MongoDB guarantees this check-and-increment is atomic even under concurrent requests.
2. If that succeeds, `Signup.findOneAndUpdate({ _id, status: 'pending' }, { status: 'approved' })` — this only succeeds if the signup is still pending (handles the double-click case, where the same request effectively fires twice).

If either step fails, the other is rolled back and the manager gets a 409 ("This slot is already full" or "This signup has already been decided"). So for two managers approving the last spot on the *same* slot, exactly one wins and the other gets a clear rejection — no overselling.

The gap I know about: the overlap check (BR-5) and weekly-cap check (BR-6) happen as a *read* before the atomic increment, not inside it. If the same employee is being approved for two *different* overlapping slots at the exact same instant by two different managers, both reads could pass before either write lands, and both could be approved. This is a narrow race and I did not fully close it in the time available.

What I would change: wrap the whole decision (overlap check + cap check + increment + signup update) in a MongoDB transaction with a session, or add a per-employee advisory lock (e.g. a short-lived "employee is being decided on" document) so a second concurrent approval for the same employee waits instead of racing. I used 409 (not 422) for all of these rejections because the request itself is well-formed — the problem is that server-side state changed between when the manager saw the signup and when they clicked approve, which is the textbook case for 409 Conflict. I reserved 422 for the slot's own data being impossible (e.g. end time before start time).

## D2. Scaling to 50,000 employees and 5 million signups

The things that would break first:

1. **Weekly-cap and overlap checks load all of an employee's approved signups into Node and sum them in JavaScript** (`getApprovedWeeklyHours`, `hasOverlap` in `signupService.js`). This is fine for a handful of signups per employee but would not stay fast if signup history grows unbounded. Fix: keep these queries bounded by always filtering on `employee` + `status: 'approved'` with the existing `{ employee, status }` index, and additionally maintain a small per-employee-per-week running-total document that is updated atomically alongside the approval, so the cap check becomes a single document read instead of a scan.
2. **The audit log grows forever** and the admin audit screen does an unindexed-feeling full table unless the `createdAt` index is used well. At this scale I would add a retention/archival job (e.g. move anything older than N months to cold storage) and keep the live collection smaller.
3. **The monthly report aggregation pipeline scans all approved signups for a month.** At 5 million signups this still works because MongoDB can use the `(status, startAt)`-shaped indexes and aggregation is server-side, but I would add a compound index tailored to the report's `$match` stages (department + startAt) and consider precomputing monthly totals in a summary collection if the report is requested often.
4. **A single `Slot` document's `approvedCount` field is a hot write target** when a very popular slot (large headcount) gets many simultaneous approvals — MongoDB handles document-level write serialization fine, but at extreme concurrency this becomes a bottleneck. I would shard by department (which is already a natural partition in this domain) if this ever became a real limit.
5. **JWT-based auth and the REST API itself scale horizontally without change** since there's no server-side session state — I would just run more Node instances behind a load balancer.

## D3. Remaining security risks, most serious first

1. **No token revocation.** A stolen JWT stays valid until it expires (8 hours) because there is no server-side blacklist or refresh-token rotation. Fix: short-lived access tokens plus refresh tokens in httpOnly cookies (listed as a bonus item I did not build), or a Redis-backed revocation list for emergencies.
2. **Login rate limiting is per IP, not per account.** A distributed attacker using many IPs could still brute-force one account's password. Fix: add a per-account failed-attempt counter with exponential backoff or temporary lockout, in addition to the IP-based limiter already in place.
3. **No multi-factor authentication for Admin accounts.** Admin can create users and change caps; a single compromised password is a full compromise. Fix: add MFA (TOTP) for the admin role at minimum.
4. **The audit log can be altered by anyone with direct database access** (there's no cryptographic chaining or write-once storage). Fix: write audit entries to an append-only/write-once collection or external log store.
5. **No HTTPS enforcement inside the app itself** — I'm relying on a reverse proxy/load balancer to terminate TLS in a real deployment. Fix: add HSTS headers and refuse plain HTTP in production config.
6. **No per-field output filtering beyond removing the password hash** — if a new field with sensitive data were added to `User` later, it would be returned by default. Fix: move to explicit DTOs/serializers for every response instead of relying on `delete`.

## D4. Assumptions made and what was cut

Assumptions:
- Everything happens in a single plant, so one fixed IST offset is used everywhere.
- A manager belongs to exactly one department and that is set once at user creation (no "move manager to another department" screen).
- I denormalized `approvedCount` onto the `Slot` document instead of counting `Signup` documents on every read, specifically to make the headcount check atomic (see D1). The trade-off is that this counter must always be changed through the service layer, never by editing a slot or signup directly.
- I chose React Context (not Redux/Zustand/React Query) for global state because the only truly global state in this app is "who is logged in" — everything else is page-local `useEffect` + `useState`, which is simpler to reason about and explain for an app this size.

What I cut because of time:
- An "Edit Slot" screen on the frontend. The backend `PATCH /api/slots/:id` endpoint exists and enforces BR-8, but I only wired up Create, List, Detail (with Approve/Reject) and Cancel in the UI.
- All of the bonus items: Docker Compose, refresh tokens with httpOnly cookies, email/mocked notifications, a calendar view, optimistic UI updates, and a CI workflow.
- Frontend automated tests (explicitly marked optional in the brief).

What I would build next with two more days:
- Close the D1 concurrency gap with a transaction or per-employee lock.
- Add the Edit Slot screen and a simple calendar view of slots.
- Add refresh tokens and at least a mocked notification on approval/rejection.
- Add a GitHub Actions workflow that runs the Jest suite on every push.

## D5. A second plant in a different time zone

Right now `IST_OFFSET_MINUTES` (`server/src/utils/dateUtils.js`) is a single hardcoded constant used every time a slot's date + time string is converted into a UTC instant, and the same constant defines the "working week" boundary (Monday 00:00 to Sunday 23:59). This assumes the whole company runs on one clock.

To support a second plant in another time zone I would:
1. Add a `timezone` field (an IANA zone name, e.g. `"Asia/Kolkata"` or `"America/New_York"`) to whatever models a plant/department belongs to.
2. Replace the fixed-offset math in `combineDateTimeIST` and `getISTWeekRange` with a real time zone library (e.g. `luxon` or `date-fns-tz`), because unlike IST, many real time zones observe daylight saving time and a fixed offset would silently give wrong answers twice a year.
3. Make every place that currently calls `combineDateTimeIST(date, time)` instead resolve the correct zone for the slot's department/plant first, so BR-1 (future/duration checks), BR-6 (weekly cap window) and the monthly report's month boundaries are all computed in that plant's local time, not IST.
4. On the frontend, continue collecting plain date/time strings (no change needed there), but the report's month picker and any "today" labels would need to make clear which plant's calendar they refer to.
