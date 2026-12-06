PRAGMA foreign_keys = ON;

-- Constituency CRM: collect only information voluntarily supplied for service,
-- event and volunteer coordination. Do not use these records for political profiling.
CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  community TEXT,
  enquiry_type TEXT NOT NULL DEFAULT 'general',
  message TEXT,
  consent_contact INTEGER NOT NULL DEFAULT 0 CHECK (consent_contact IN (0,1)),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','assigned','in_progress','resolved','archived')),
  assigned_to TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS crm_volunteers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  community TEXT,
  availability TEXT,
  interests TEXT,
  consent_contact INTEGER NOT NULL DEFAULT 0 CHECK (consent_contact IN (0,1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','inactive','declined')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS crm_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  venue TEXT,
  community TEXT,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','completed','cancelled')),
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS crm_event_registrations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES crm_events(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  consent_contact INTEGER NOT NULL DEFAULT 0 CHECK (consent_contact IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(event_id, phone)
);

CREATE TABLE IF NOT EXISTS broadcast_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  live_input_uid TEXT,
  playback_uid TEXT,
  customer_subdomain TEXT,
  title TEXT NOT NULL DEFAULT 'BABS Live',
  description TEXT NOT NULL DEFAULT 'Live updates and public programmes',
  scheduled_at TEXT,
  updated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO broadcast_settings (id, enabled, title, description)
VALUES (1, 0, 'BABS Live', 'Live updates and public programmes');

CREATE INDEX IF NOT EXISTS idx_crm_contacts_status ON crm_contacts(status, created_at);
CREATE INDEX IF NOT EXISTS idx_crm_volunteers_status ON crm_volunteers(status, created_at);
CREATE INDEX IF NOT EXISTS idx_crm_events_status_date ON crm_events(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_crm_registrations_event ON crm_event_registrations(event_id, created_at);
