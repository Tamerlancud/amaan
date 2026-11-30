-- Amaan database. Note what is NOT here: no video, no images, no face embeddings.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('TEACHER','SECURITY','ADMIN','PARENT'))
);

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,               -- e.g. 'canteen'
  name TEXT NOT NULL,
  threshold_strategy TEXT NOT NULL   -- STANDARD | STRICT | SENSITIVE (alert-service Strategy)
);

CREATE TABLE IF NOT EXISTS cameras (
  id TEXT PRIMARY KEY,               -- e.g. 'CAM-01'
  zone_id TEXT NOT NULL REFERENCES zones(id),
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS duty_roster (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  zone_id TEXT NOT NULL REFERENCES zones(id),
  start_time TEXT NOT NULL,          -- 'HH:MM' local time
  end_time TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  grade TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS parent_students (
  parent_user_id INTEGER NOT NULL REFERENCES users(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  PRIMARY KEY (parent_user_id, student_id)
);

-- Raw detection metadata from the edge. Subject to retention.
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  camera_id TEXT NOT NULL,
  zone_id TEXT NOT NULL,
  type TEXT NOT NULL,
  confidence REAL NOT NULL,
  detected_at INTEGER NOT NULL,      -- epoch ms
  received_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY,
  event_id TEXT,                     -- NULL once the event is purged by retention
  zone_id TEXT NOT NULL,
  camera_id TEXT NOT NULL,
  type TEXT NOT NULL,
  confidence REAL NOT NULL,
  state TEXT NOT NULL,
  assigned_user_id INTEGER REFERENCES users(id),
  detected_at INTEGER NOT NULL,
  alerted_at INTEGER,
  reviewed_at INTEGER,
  resolved_at INTEGER,               -- confirmed or dismissed
  resolved_by INTEGER REFERENCES users(id),
  outcome TEXT,                      -- CONFIRMED | DISMISSED (for false-alarm rate)
  escalated_at INTEGER,
  closed_at INTEGER,
  teacher_notes TEXT NOT NULL DEFAULT ''
);

-- Who was alerted about an incident. Defines "own incidents" for teachers/security.
CREATE TABLE IF NOT EXISTS incident_recipients (
  incident_id INTEGER NOT NULL REFERENCES incidents(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,              -- ON_DUTY | URGENT | ESCALATION | ADMIN
  PRIMARY KEY (incident_id, user_id)
);

CREATE TABLE IF NOT EXISTS incident_history (
  id INTEGER PRIMARY KEY,
  incident_id INTEGER NOT NULL REFERENCES incidents(id),
  from_state TEXT,
  to_state TEXT NOT NULL,
  user_id INTEGER,
  at INTEGER NOT NULL
);

-- A "clip" is only a blurred placeholder reference. Subject to retention.
CREATE TABLE IF NOT EXISTS clips (
  id INTEGER PRIMARY KEY,
  incident_id INTEGER NOT NULL REFERENCES incidents(id),
  kind TEXT NOT NULL DEFAULT 'BLURRED_PLACEHOLDER',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  incident_id INTEGER PRIMARY KEY REFERENCES incidents(id),
  body TEXT NOT NULL,
  author_id INTEGER REFERENCES users(id),
  drafted_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  submitted_at INTEGER,
  approved_by INTEGER REFERENCES users(id),
  approved_at INTEGER
);

-- Students are linked to incidents ONLY manually, by an admin.
CREATE TABLE IF NOT EXISTS incident_students (
  incident_id INTEGER NOT NULL REFERENCES incidents(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  tagged_by INTEGER NOT NULL REFERENCES users(id),
  tagged_at INTEGER NOT NULL,
  PRIMARY KEY (incident_id, student_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  incident_id INTEGER NOT NULL REFERENCES incidents(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  parent_user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,             -- text only
  sent_by INTEGER NOT NULL REFERENCES users(id),
  sent_at INTEGER NOT NULL,
  read_at INTEGER
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  user_id INTEGER,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  at INTEGER NOT NULL
);
