-- LEGACY FILE - NOT USED.
-- CivicAI now uses a local SQLite database; backend/app.py creates and migrates
-- all tables automatically on startup. Kept only for reference.
--
-- Run these in Supabase SQL Editor to create tables needed for new features

-- 1. Saved / Bookmarked Schemes
CREATE TABLE IF NOT EXISTS saved_schemes (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  scheme_data TEXT,
  saved_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_saved_schemes_user ON saved_schemes(user_id);

-- 2. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  type       TEXT DEFAULT 'info',   -- 'deadline' | 'tip' | 'scheme' | 'info'
  title      TEXT,
  message    TEXT,
  read       BOOLEAN DEFAULT FALSE,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- 3. extracted_text column on documents (if not already added)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS extracted_text TEXT;

-- Verify existing tables
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 4. Password Reset Tokens (for forgot-password OTP flow)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  email      TEXT NOT NULL,
  otp        TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used       BOOLEAN DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_prt_email   ON password_reset_tokens(email);
CREATE INDEX IF NOT EXISTS idx_prt_user_id ON password_reset_tokens(user_id);
