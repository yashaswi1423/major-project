"""One-time DB migration — adds missing columns to existing civicai.db"""
import sqlite3, os

# Same location rules as app.py: CIVICAI_DATA_DIR > D:\civicai-data > backend/data
_d_drive = r'D:\civicai-data'
DATA_DIR = (os.environ.get('CIVICAI_DATA_DIR')
            or (_d_drive if os.path.isdir(_d_drive)
                else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')))
DB_PATH = os.path.join(DATA_DIR, 'civicai.db')
print("DB:", DB_PATH)
conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()

# Get existing columns for each table
def columns(table):
    cur.execute(f"PRAGMA table_info({table})")
    return [r[1] for r in cur.fetchall()]

# ── documents table ───────────────────────────────────────────────────────────
doc_cols = columns('documents')
print("documents columns:", doc_cols)
for col, ddl in [('extracted_text', "TEXT DEFAULT ''"), ('password_hash', "TEXT DEFAULT ''"),
                 ('text_checked', "INTEGER DEFAULT 0")]:
    if col not in doc_cols:
        cur.execute(f"ALTER TABLE documents ADD COLUMN {col} {ddl}")
        print(f"  + added {col}")

# ── users table ───────────────────────────────────────────────────────────────
user_cols = columns('users')
print("users columns:", user_cols)
for col, defval in [('phone', "''"), ('state', "''"), ('category', "'General'"), ('dob', "''")]:
    if col not in user_cols:
        cur.execute(f"ALTER TABLE users ADD COLUMN {col} TEXT DEFAULT {defval}")
        print(f"  + added {col}")

# ── Create missing tables if they don't exist ─────────────────────────────────
cur.executescript("""
CREATE TABLE IF NOT EXISTS eligibility_checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    input TEXT,
    result TEXT,
    timestamp TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS saved_schemes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    scheme_name TEXT NOT NULL,
    scheme_data TEXT,
    saved_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    email TEXT NOT NULL,
    otp TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER DEFAULT 0
);
""")
if 'attempts' not in columns('password_reset_tokens'):
    cur.execute("ALTER TABLE password_reset_tokens ADD COLUMN attempts INTEGER DEFAULT 0")
    print("  + added attempts")

conn.commit()
conn.close()
print("DB migration complete.")
