# Amaan demo script (3–4 minutes)

## Before you present (5 min earlier)

1. `cd amaan`, then `npm run reset`, then `npm run start:demo` (escalation after 20 s).
2. Open **four browser windows** (Ctrl+N, not tabs of the same window, so each keeps its own login) and arrange them:

| Window | URL | Log in as |
|---|---|---|
| A: Edge simulator | http://localhost:4001 | (no login) |
| B: Teacher | http://localhost:5173 | **Teacher on duty** |
| C: Admin | http://localhost:5173 | **Administrator** (Dashboard tab) |
| D: Parent | http://localhost:5173 | **Parent** |

3. Keep the terminal with the colour-coded logs visible or one Alt+Tab away: it shows the events moving through the broker.
4. Click once anywhere in window B, so the browser allows the alert beep.

---

## 0:00–0:20 · Intro (show window C: Admin dashboard)

> "Amaan turns existing school cameras into short alerts for teachers. The camera analyses video on the device; only metadata (zone, type, confidence, time) reaches our system. No video, no face recognition. Here is the admin dashboard: incidents by zone, type and time of day, average response time and the false-alarm rate."

## 0:20–1:30 · Use case 1: detection → alert → confirm → report

1. **Window A (Edge simulator).** Point at the payload panel: *"This is everything a camera sends. Six fields, no image."*
   - (Optional, 10 s) Drag confidence to **0.75** and click **Simulate crowding in Canteen**. Nothing reaches the teacher: *"The Canteen uses the STRICT threshold strategy, so crowding needs 90%. The admin's Live activity shows it was filtered."* Drag it back to **0.87**.
   - Click **Simulate fight in Canteen**.
2. **Window B (Teacher).** The red alert banner appears with a beep: *"Delivered 0.1 s after detection; security was also notified because a fight is urgent."*
   - Click **I'm responding**. *"The state moves to UNDER_REVIEW and the escalation timer stops."* Point at the lifecycle stepper.
   - Type a note: *"Two Grade 7 students pushing near the food queue. Separated them, nobody hurt."*
   - Click **✓ Confirm incident**. After about a second the **report draft** appears, filled from the event metadata and the note.
   - Click **View event clip**: *"Only a blurred placeholder exists, and this view is written to the audit log."*

## 1:30–1:50 · Privilege check (403), still window B

- Scroll to the dashed **Approve report** button and click it.
- The red toast **"403 Forbidden: refused by the server"** appears: *"The button is shown on purpose. The backend checks the role on every request, so hiding buttons is not our security."*
- Click **Submit report**.

## 1:50–3:00 · Use case 2: admin review → approve → tag → notify → parent

1. **Window C (Admin).** The *Open now* KPI went up. Click the incident under **Open incidents**, which opens the Incidents tab.
   - Read the submitted report and click **✓ Approve report**.
   - Under *Students involved*, select **Daniyar Karimov (7B)** and click **Tag student**: *"Staff decide who was involved. The system never identifies anyone."*
   - The text-only message to the parent appears and can be edited. Click **✉ Send notification**.
2. **Window D (Parent).** The message arrives live: *"Parents get text only, only for their own child, and only after approval. There is no clip and no other student's name."*

## 3:00–3:40 · Accountability and privacy (window C)

1. **Audit log** tab: show `ACCESS_DENIED` (the teacher's 403, in red), `VIEW_CLIP`, `APPROVE_REPORT`, `TAG_STUDENT`, `NOTIFY_PARENT`, and `RETENTION_DELETE` by *system*.
2. **Zones & roster** tab: the threshold strategy per zone (Strategy pattern), the duty roster, and *Data retention: deleted 3 events, 3 clips* older than 7 days.

## Optional extra (if time allows, about 25 s): escalation

- Window A: **Simulate person down in Gate**. Teacher 2 (not logged in) is on duty there, so nobody responds.
- After 20 s, an **ESCALATED** banner appears in window C (admin; security would get it too).

## Closing line

> "Two use cases end to end: event-driven through an MQTT broker, a State-pattern incident lifecycle, Strategy-pattern thresholds, role-based access enforced on the server, and privacy by design: metadata only, no faces, retention and a full audit trail."

---

### If something goes wrong

| Problem | Fix |
|---|---|
| No banner in window B | Check that the topbar says **● Live**; reload the window. Make sure confidence is ≥ 0.80 for the Canteen. |
| Banner went to the wrong person | Window B must be `teacher` (on duty for Canteen + Main Corridor). |
| Stale data from rehearsal | Ctrl+C, then `npm run reset`, then `npm run start:demo`, then log in again. |
