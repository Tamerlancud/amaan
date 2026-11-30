# Prototype: what is simulated and what is real

For the report's "Prototype" section.

## Real (implemented and working)

| Area | What actually runs |
|---|---|
| Event-driven architecture | A real MQTT broker (Aedes) in its own process; the edge simulator and backend are separate MQTT clients; 9 typed topics (`shared/src/topics.ts`). |
| Real-time alerts | Socket.io push to the on-duty teacher's browser, typically about 0.1 s after the edge event (target: under 5 s). |
| Alert routing | Duty-roster lookup by zone and time; security added for urgent types (FIGHT, PERSON_DOWN); admins always informed. |
| Escalation | A timer per alert; if nobody responds within 60 s (20 s in demo mode), security and admins get an ESCALATED alert. |
| Strategy pattern | 3 threshold strategies, configurable per zone at runtime by the admin. |
| State pattern | 9 incident states as classes; invalid transitions are rejected with HTTP 409. |
| Report drafting | Template-based draft from event metadata + teacher notes; the teacher edits and submits; the admin approves. |
| Authentication | Username and password (bcrypt hashes), JWT bearer tokens (8 h). |
| Role-based access control | Permission matrix enforced on every backend route (HTTP 403) + "own incident" / "own child" scope checks. |
| Audit log | Append-only table: login, failed login, view incident, view clip, confirm/dismiss, edit/submit/approve report, tag student, notify parent, settings changes, access denied, retention deletions. |
| Retention | Background job deletes events older than 7 days and expired clips (every 30 s, or 15 s in demo mode). |
| Privacy validation | The backend rejects edge messages containing any field other than the 6 metadata fields. |
| Parent portal | Text-only messages, filtered to the parent's own child and approved incidents only. |
| Dashboard | Statistics computed from the database: by zone, by type, by hour, average response time, false-alarm rate. |
| Persistence | SQLite database (15 tables), seeded on first start. |

## Simulated / out of scope

| Area | In the prototype | In a real deployment |
|---|---|---|
| Cameras and edge AI | Buttons on the edge simulator page publish detection metadata with a chosen confidence. | Edge devices (e.g. Jetson or a smart camera) run a pose or behaviour model on the video stream locally. No model is trained in this project. |
| Video clips | A generated **blurred placeholder** SVG. No video exists anywhere. | A short, blurred clip stored on the edge device or in encrypted storage, deleted automatically after the retention period. |
| SMS / email to parents | An in-app parent portal message with a live push. | SMS or email gateway (text only). |
| Duty roster | Seeded full-day shifts for 2 teachers; the admin can reassign zones. | Integration with the school timetable / HR system, with real shift times. |
| "Nearest" teacher | The teacher rostered for the zone. | Indoor location or a zone-adjacency graph. |
| Retention period | 7 days, but the job runs every 15–30 s, and old data is pre-seeded so deletion is visible. | Runs nightly. |
| Deployment | One command starts 4 processes on one laptop; backend services share one host process (modular monolith). | Services in separate containers, managed MQTT broker with TLS and per-device credentials, PostgreSQL, HTTPS. |
| Security hardening | Demo JWT secret, demo passwords, no rate limiting, no HTTPS. | Secrets management, SSO for staff, MFA for admins, TLS everywhere, rate limiting. |
| Historical data | About 30 seeded incidents from the past 6 days for the charts. | Real incidents. |
| Pose estimation (stretch goal) | Not implemented; the button simulator covers the use cases. | Off-the-shelf model (e.g. MediaPipe Pose) on the edge device, emitting the same metadata event. |

## Measured during testing

- Edge event → teacher's browser alert: **about 100–150 ms** on one laptop.
- Both use cases pass end to end in an automated browser test (Playwright), including the 403 privilege check, the escalation after the configured timeout, and parent message delivery.
