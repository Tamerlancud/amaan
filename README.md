# Amaan: privacy-first school safety assistant (BCS 305 demo MVP)

Amaan turns existing school cameras into short, real-time alerts for teachers.
The camera's edge device analyses video **locally** and sends only event
metadata (zone, camera, type, confidence, time). It never sends video. The
on-duty teacher is alerted within about a second, confirms or dismisses the
incident, and Amaan drafts the incident report. The administrator approves it,
tags the student involved by hand, and sends the parent a text-only message.
**There is no face recognition.**

---

## 1. Run it (one command)

Requirements: **Node.js 20 or newer** (`node -v`). Nothing else: no Docker and no database server.

```bash
cd amaan
npm install
npm start
```

`npm install` also installs the web app (`web/`). `npm start` runs four processes in one terminal, each with colour-coded logs:

| Process | URL | What it is |
|---|---|---|
| broker | `mqtt://localhost:1883` | MQTT message broker (Aedes) |
| edge | http://localhost:4001 | Edge simulator control page ("Simulate fight in Canteen") |
| api | http://localhost:4000 | API gateway + all backend services + WebSocket |
| web | **http://localhost:5173** | Web app (Teacher, Admin, Parent views) |

For the live presentation, use **`npm run start:demo`** instead. It is the same
system, but escalation triggers after **20 s** instead of 60 s, and the retention
job runs every 15 s.

Other commands:

```bash
npm run reset       # delete the database; it is re-seeded on the next start
npm run typecheck   # TypeScript check of the backend
```

Settings can be overridden with environment variables: `API_PORT`, `BROKER_URL`,
`ESCALATION_SECONDS`, `RETENTION_DAYS`, `RETENTION_INTERVAL_SECONDS`, `JWT_SECRET`.

> **Tip:** logins are kept per browser **window** (sessionStorage), so you can open
> one window per role side by side: Teacher, Admin, Parent and the Edge simulator.

## 2. Demo users

All passwords are **`demo123`**. The login page also has one-click buttons for each role.

| Username | Role | Name | Notes |
|---|---|---|---|
| `teacher` | Teacher | Ms. Aigerim Bekova | On duty: **Canteen + Main Corridor** |
| `teacher2` | Teacher | Mr. Nurlan Seitov | On duty: **Yard + Gate** (shows routing by zone) |
| `security` | Security | Security Desk (Arman) | Urgent alerts (fight, person down) + escalations |
| `admin` | Admin | Dr. Saule Admin | Dashboard, approval, tagging, notifications, audit log |
| `parent` | Parent | Mrs. Gulnara Karimova | Parent of **Daniyar Karimov (7B)** |

Seed data: 4 zones (Canteen, Main Corridor, Yard, Gate), 4 cameras (CAM-01 to CAM-04),
the duty roster, 2 students (Daniyar Karimov 7B, Madina Seitkali 8A), about 30 closed
historical incidents for the dashboard charts, and 3 events older than 7 days. The
retention job deletes those 3 old events on its first run.

## 3. Architecture: component to folder mapping

| Component (component diagram) | Folder | Key files |
|---|---|---|
| Camera Edge Device | `edge-simulator/` | `src/publisher.ts` (metadata only), `public/index.html` (control page) |
| Message Broker | `broker/` | `src/index.ts` (MQTT broker), `src/eventBus.ts` (`EventBus` interface + MQTT adapter) |
| Shared contracts | `shared/` | `topics.ts` (event catalogue), `events.ts` (payload + privacy validator), `roles.ts` (RBAC matrix), `incidentStates.ts` |
| Alert Service | `alert-service/` | `thresholds/*` (**Strategy pattern**), `dutyRoster.ts`, `escalation.ts`, `index.ts` |
| Incident Service | `incident-service/` | `states/*` (**State pattern**), `Incident.ts`, `repository.ts`, `routes.ts`, `stats.ts`, `clip.ts` |
| Report Service | `report-service/` | `templates.ts`, `drafter.ts`, `routes.ts` |
| Notification Service | `notification-service/` | `index.ts` (text-only parent messages), `routes.ts` |
| Audit Log | `audit-log/` | `index.ts` (append-only log), `routes.ts` |
| Retention Job | `retention-job/` | `index.ts` (auto-delete events and clips) |
| API Gateway / Auth / RBAC | `api-gateway/` | `auth/jwt.ts`, `auth/rbac.ts`, `auth/login.ts`, `socket.ts`, `db/schema.sql`, `db/seed.ts` |
| Web App (Teacher / Admin / Parent) | `web/` | `pages/StaffView.tsx`, `pages/AdminApp.tsx`, `pages/ParentPortal.tsx`, `components/*` |
| Database | `data/amaan.db` | SQLite, created and seeded on first start |

### Event flow (use case 1)

```mermaid
sequenceDiagram
  participant Edge as edge-simulator
  participant B as broker (MQTT)
  participant A as alert-service
  participant I as incident-service
  participant R as report-service
  participant W as web (Socket.io)
  Edge->>B: amaan/edge/detection {zone, cameraId, type, confidence, timestamp}
  B->>A: detection
  A->>A: validate (metadata only) + zone ThresholdStrategy
  A->>B: amaan/alert/event-accepted
  B->>I: event-accepted → Incident DETECTED (+ blurred clip placeholder)
  I->>B: amaan/incident/created
  B->>A: incident created → pick on-duty teacher (+ security if urgent)
  A->>W: alert:new (WebSocket push, ~0.1 s after detection)
  A->>B: amaan/alert/sent (+ start 60 s escalation timer)
  B->>I: alert sent → ALERTED
  W->>I: POST /review, /confirm (REST via gateway) → UNDER_REVIEW → CONFIRMED
  I->>B: amaan/incident/state-changed (CONFIRMED)
  B->>R: draft report from template + teacher notes
  R->>B: amaan/report/drafted
  B->>I: → REPORT_DRAFTED
```

**Commands vs events.** Browser actions are *commands*: synchronous REST calls
through the API gateway, so the user gets an immediate yes, 403 or 409. Everything
that *happens as a consequence* is an *event* on the broker (see `shared/src/topics.ts`).
For example, nobody calls the report service directly: it reacts to `incident/state-changed`.

**Deployment simplification.** `broker`, `edge-simulator`, the API process and
`web` are separate processes. The backend services (alert, incident, report,
notification, audit, retention) are separate modules that are **hosted in one
API process** to keep the demo to a single command (a *modular monolith*). They
communicate through broker topics, so any of them could be moved into its own
process by giving it its own `MqttEventBus` connection.

### Broker trade-off (why MQTT)

| Option | Pros | Cons |
|---|---|---|
| In-process event bus | Simplest | Edge device can't be a separate process, so "metadata over the network" would be pretend |
| Redis pub/sub | Industry standard, fast | Needs Docker or a Redis install on every demo laptop |
| **MQTT (Aedes)**, chosen | Real broker in its own process; MQTT is the standard protocol for IoT and edge cameras; pure Node.js, no install | Topics are untyped, so we added `shared/` contracts and a runtime validator |

Swapping transports means writing one class that implements `EventBus` (`broker/src/eventBus.ts`).

### Design patterns

- **State pattern** (`incident-service/src/states/`). Each lifecycle state is a class that only overrides the actions it accepts; every other action falls through to the base class and throws `InvalidTransitionError` (HTTP **409**).
  `DETECTED → ALERTED → UNDER_REVIEW → CONFIRMED | DISMISSED → REPORT_DRAFTED → APPROVED → PARENT_NOTIFIED → CLOSED`
- **Strategy pattern** (`alert-service/src/thresholds/`). `StandardStrategy` (70%), `StrictStrategy` (Canteen: crowding 90%, others 80%), `SensitiveStrategy` (Gate: 50–55%). Admins switch the strategy per zone at runtime on the *Zones & roster* page.
- **Observer / publish-subscribe** through the broker, **Repository** (`incident-service/src/repository.ts`) and **Adapter** (`MqttEventBus` behind the `EventBus` interface).

## 4. Roles and privileges (enforced on the backend)

The matrix lives in `shared/src/roles.ts`. Every route is guarded by
`requirePermission(...)` (`api-gateway/src/auth/rbac.ts`), which returns **403** and
writes an `ACCESS_DENIED` audit entry. Scope rules ("own incidents", "own child")
are checked inside the services and return 403 too.

| Action | Teacher | Security | Admin | Parent |
|---|---|---|---|---|
| Receive alerts for own zones | yes | urgent only | yes | no |
| Confirm / dismiss incident | yes (own) | yes (own) | yes | no |
| Draft / edit report | own incidents | no | yes | no |
| Approve report / tag student / notify parent | no | no | yes | no |
| Dashboard, settings, audit log | no | no | yes | no |
| View clip (blurred placeholder) | own incidents | own incidents | yes | never |
| View notifications about own child | no | no | no | text only |

"Own incidents" means incidents the user was alerted about (`incident_recipients`).

Try it from a terminal (the API runs on port 4000):

```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'content-type: application/json' -d '{"username":"teacher","password":"demo123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
```

```bash
curl -i -X POST localhost:4000/api/incidents/1/approve -H "authorization: Bearer $TOKEN"
```

The second command returns `HTTP/1.1 403 Forbidden` with "Role TEACHER does not have permission APPROVE_REPORT".

## 5. Privacy rules and where they are in the code

| Rule | Where |
|---|---|
| Edge sends metadata only, never video | `edge-simulator/src/publisher.ts` builds a fixed 6-field object; `shared/src/events.ts` `validateDetectionEvent` **rejects any extra field** (e.g. `frame`, `image`) |
| "Clip" is only a blurred placeholder | `incident-service/src/clip.ts` generates an SVG on request; the database has no media column |
| No face recognition, no automatic identification | No such code exists; students are linked only via `POST /incidents/:id/students` (admin, audited) |
| Retention (7 days) with automatic deletion | `retention-job/src/index.ts` deletes old `events` and expired `clips`, and writes a `RETENTION_DELETE` audit entry |
| Parents: text only, own child, approved incidents only | `notification-service/src/index.ts` `forParent()` filters by parent link and incident state; one message per child, naming only that child |
| Every clip view and approval is audited | `VIEW_CLIP`, `APPROVE_REPORT` and others in `audit-log/` (plus `LOGIN`, `VIEW_INCIDENT`, `TAG_STUDENT`, `NOTIFY_PARENT`, `ACCESS_DENIED`) |

## 6. REST API summary

| Method | Path | Permission |
|---|---|---|
| POST | `/api/auth/login` | public |
| GET | `/api/incidents`, `/api/incidents/:id` | VIEW_INCIDENTS (+ own) |
| GET | `/api/incidents/:id/clip` | VIEW_CLIP (+ own) |
| POST | `/api/incidents/:id/review` · `/confirm` · `/dismiss` | CONFIRM_INCIDENT (+ own) |
| GET / PUT | `/api/reports/:id` | VIEW_INCIDENTS / EDIT_REPORT (+ own) |
| POST | `/api/incidents/:id/approve` · `/close` | APPROVE_REPORT |
| POST / DELETE | `/api/incidents/:id/students` | TAG_STUDENT |
| GET / POST | `/api/incidents/:id/notification-preview` · `/notify` | NOTIFY_PARENT |
| GET | `/api/parent/notifications` | VIEW_OWN_CHILD_NOTIFICATIONS |
| GET | `/api/stats` | VIEW_DASHBOARD |
| GET / PUT | `/api/admin/*` | MANAGE_SETTINGS |
| GET | `/api/audit` | VIEW_AUDIT_LOG |

## 7. Troubleshooting

- **Port already in use** (`EADDRINUSE`): another copy is still running. Stop it with Ctrl+C, or change `API_PORT` / `EDGE_PORT`.
- **`better-sqlite3` fails to install**: use Node 20 or 22 LTS, which have prebuilt binaries for Windows, macOS and Linux.
- **No alert appears**: check that the confidence slider on the edge page is above the zone's threshold (Canteen is STRICT). Filtered events appear under *Live activity* on the admin dashboard.
- **Start from a clean state** before presenting: `npm run reset`, then `npm run start:demo`.

See also: [`docs/demo-script.md`](docs/demo-script.md) and [`docs/prototype-notes.md`](docs/prototype-notes.md).
