from flask import Flask, request, jsonify, send_file, g
from flask_cors import CORS
import json, os, re, uuid, sqlite3, secrets, hmac, time, mimetypes
from datetime import datetime, timedelta
from functools import wraps
from collections import defaultdict, deque
from threading import Lock
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from contextlib import contextmanager

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env'))
except ImportError:
    pass

import nlp_engine
from nlp_engine import get_response_with_docs, get_apply_guide, get_scheme_comparison

try:
    from apscheduler.schedulers.background import BackgroundScheduler
    _scheduler_available = True
except ImportError:
    _scheduler_available = False

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR      = os.path.dirname(os.path.abspath(__file__))
_LOCAL_DATA   = os.path.join(BASE_DIR, 'data')
_D_DRIVE_DATA = r'D:\civicai-data'   # used on this machine to save C: drive space
# Priority: CIVICAI_DATA_DIR env var > D:\civicai-data (if it exists) > backend/data
DATA_DIR      = (os.environ.get('CIVICAI_DATA_DIR')
                 or (_D_DRIVE_DATA if os.path.isdir(_D_DRIVE_DATA) else _LOCAL_DATA))
DB_PATH       = os.path.join(DATA_DIR, 'civicai.db')
SCHEMES_PATH  = os.path.join(DATA_DIR, 'schemes.json')
if not os.path.exists(SCHEMES_PATH):          # schemes.json ships with the code
    SCHEMES_PATH = os.path.join(_LOCAL_DATA, 'schemes.json')
UPLOAD_FOLDER = os.path.join(DATA_DIR, 'uploads')
ALLOWED_EXT   = {'pdf', 'jpg', 'jpeg', 'png'}
MAX_UPLOAD_MB = 10
MAX_CHAT_CHARS = 2000

USER_TOKEN_DAYS   = 7       # user sessions
ADMIN_TOKEN_HOURS = 8       # admin sessions
DOC_VIEW_MINUTES  = 10      # one-time document view links
OTP_MINUTES       = 15
OTP_MAX_ATTEMPTS  = 5
# No email/SMS service is configured, so the OTP is shown in the UI (demo mode).
DEMO_SHOW_OTP = os.environ.get('DEMO_SHOW_OTP', 'true').lower() in ('1', 'true', 'yes')

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
print(f"[Config] Data directory: {DATA_DIR}")

def _load_secret_key():
    """SECRET_KEY from env, otherwise a random key persisted next to the DB."""
    key = os.environ.get('SECRET_KEY')
    if key:
        return key
    path = os.path.join(DATA_DIR, '.secret_key')
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            return f.read().strip()
    key = secrets.token_hex(32)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(key)
    return key

SECRET_KEY = _load_secret_key()
_user_signer  = URLSafeTimedSerializer(SECRET_KEY, salt='civicai-user')
_admin_signer = URLSafeTimedSerializer(SECRET_KEY, salt='civicai-admin')
_doc_signer   = URLSafeTimedSerializer(SECRET_KEY, salt='civicai-doc-view')

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = (MAX_UPLOAD_MB + 1) * 1024 * 1024
# The frontend talks to the API through the Vite proxy (same origin); CORS is only
# needed if the frontend is served from another origin.
_origins = [o.strip() for o in os.environ.get(
    'FRONTEND_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173').split(',') if o.strip()]
CORS(app, origins=_origins, expose_headers=['X-Auth-Expired'])

def body():
    """JSON request body as a dict, even when it is missing or malformed."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}

def text_field(data, key, default='', limit=200):
    return str(data.get(key) or default).strip()[:limit]

@app.errorhandler(413)
def too_large(_e):
    return jsonify({'error': f'File too large. Max {MAX_UPLOAD_MB} MB.'}), 413

@app.errorhandler(404)
def not_found(_e):
    return jsonify({'error': 'Not found'}), 404

@app.errorhandler(405)
def method_not_allowed(_e):
    return jsonify({'error': 'Method not allowed'}), 405

@app.errorhandler(500)
def server_error(_e):
    return jsonify({'error': 'Internal server error. Please try again.'}), 500

# ── Admin credentials ─────────────────────────────────────────────────────────
_ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "admin")
_ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
if not _ADMIN_PASSWORD:
    _ADMIN_PASSWORD = "civicai2026"
    print("[Config] WARNING: ADMIN_PASSWORD not set in .env - using the default demo password")
_ADMIN_PW_HASH = generate_password_hash(_ADMIN_PASSWORD, method='pbkdf2:sha256', salt_length=16)

# ── Simple in-memory rate limiting (login / OTP) ──────────────────────────────
_attempts = defaultdict(deque)
_attempts_lock = Lock()

def too_many_attempts(key, limit=5, window=600):
    """True if `key` already failed `limit` times within `window` seconds."""
    nowt = time.time()
    with _attempts_lock:
        q = _attempts[key]
        while q and nowt - q[0] > window:
            q.popleft()
        return len(q) >= limit

def record_failure(key):
    with _attempts_lock:
        _attempts[key].append(time.time())

def clear_failures(key):
    with _attempts_lock:
        _attempts.pop(key, None)

def client_ip():
    return request.remote_addr or 'unknown'

# ── SQLite helpers ────────────────────────────────────────────────────────────
@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def _add_column(db, table, column, ddl):
    cols = [r[1] for r in db.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        db.execute(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")
        print(f"[DB] Added column {table}.{column}")

def init_db():
    with get_db() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            phone TEXT DEFAULT '',
            state TEXT DEFAULT '',
            category TEXT DEFAULT 'General',
            dob TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            role TEXT NOT NULL,
            message TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            filename TEXT NOT NULL,
            size INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending',
            timestamp TEXT NOT NULL,
            extracted_text TEXT DEFAULT ''
        );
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
        CREATE INDEX IF NOT EXISTS idx_chat_user    ON chat_history(user_id);
        CREATE INDEX IF NOT EXISTS idx_docs_user    ON documents(user_id);
        CREATE INDEX IF NOT EXISTS idx_elig_user    ON eligibility_checks(user_id);
        CREATE INDEX IF NOT EXISTS idx_saved_user   ON saved_schemes(user_id);
        CREATE INDEX IF NOT EXISTS idx_notif_user   ON notifications(user_id);
        """)
        # migrations for databases created by older versions
        _add_column(db, 'documents', 'password_hash', "TEXT DEFAULT ''")
        _add_column(db, 'documents', 'text_checked', "INTEGER DEFAULT 0")
        _add_column(db, 'password_reset_tokens', 'attempts', "INTEGER DEFAULT 0")

init_db()

# ── Utilities ─────────────────────────────────────────────────────────────────
def now():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')

_schemes_cache = {'mtime': None, 'data': []}

def load_schemes():
    """schemes.json, re-read only when the file changes."""
    mtime = os.path.getmtime(SCHEMES_PATH)
    if _schemes_cache['mtime'] != mtime:
        with open(SCHEMES_PATH, encoding='utf-8') as f:
            _schemes_cache['data'] = json.load(f)
        _schemes_cache['mtime'] = mtime
    return _schemes_cache['data']

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXT

_MAGIC = {
    'pdf':  (b'%PDF',),
    'png':  (b'\x89PNG\r\n\x1a\n',),
    'jpg':  (b'\xff\xd8\xff',),
    'jpeg': (b'\xff\xd8\xff',),
}

def content_matches_extension(file_storage, ext):
    head = file_storage.stream.read(8)
    file_storage.stream.seek(0)
    return any(head.startswith(m) for m in _MAGIC.get(ext, ()))

def row_to_dict(row):
    return dict(row) if row else None

def rows_to_list(rows):
    return [dict(r) for r in rows]

def public_user(user, token=None):
    data = {'success': True, 'user_id': user['id'], 'name': user['name'], 'email': user['email'],
            'phone': user['phone'], 'state': user['state'], 'category': user['category'],
            'dob': user['dob'], 'created_at': user['created_at']}
    if token:
        data['token'] = token
    return data

def hash_password(pw):
    return generate_password_hash(pw, method='pbkdf2:sha256', salt_length=16)

# ── Auth tokens ───────────────────────────────────────────────────────────────
def _pw_version(password_hash):
    # part of the password hash: changing the password invalidates old tokens
    return password_hash[-12:]

def issue_user_token(user):
    return _user_signer.dumps({'uid': user['id'], 'pv': _pw_version(user['password'])})

def _request_token():
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        return auth[7:].strip()
    return request.args.get('token', '')

def _auth_error(msg='Your session has expired. Please sign in again.'):
    resp = jsonify({'error': msg})
    resp.status_code = 401
    resp.headers['X-Auth-Expired'] = '1'
    return resp

def require_user(fn):
    """Route decorator: authenticates the user from the session token -> g.user_id."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _request_token()
        if not token:
            return _auth_error('Please sign in to continue.')
        try:
            payload = _user_signer.loads(token, max_age=USER_TOKEN_DAYS * 86400)
        except (BadSignature, SignatureExpired):
            return _auth_error()
        with get_db() as db:
            user = row_to_dict(db.execute("SELECT * FROM users WHERE id=?", (payload.get('uid'),)).fetchone())
        if not user or payload.get('pv') != _pw_version(user['password']):
            return _auth_error()
        g.user_id = user['id']
        g.user = user
        return fn(*args, **kwargs)
    return wrapper

def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.headers.get('X-Admin-Token', '') or request.args.get('token', '')
        try:
            _admin_signer.loads(token, max_age=ADMIN_TOKEN_HOURS * 3600)
        except (BadSignature, SignatureExpired):
            return _auth_error('Admin session expired. Please log in again.')
        return fn(*args, **kwargs)
    return wrapper

# ── Document text extraction ──────────────────────────────────────────────────
def extract_text_from_file(filepath):
    ext = filepath.rsplit('.', 1)[-1].lower()
    text = ''
    if ext == 'pdf':
        try:
            from PyPDF2 import PdfReader
            reader = PdfReader(filepath)
            for page in reader.pages:
                t = page.extract_text()
                if t: text += t + '\n'
        except Exception as e:
            print(f"[PDF error] {e}")
    elif ext in ('jpg', 'jpeg', 'png'):
        try:
            import pytesseract
            from PIL import Image as PILImage
            img = PILImage.open(filepath)
            try:
                text = pytesseract.image_to_string(img, lang='eng+hin+tel+kan')
            except pytesseract.TesseractError:
                # Indic language packs not installed -> English only
                text = pytesseract.image_to_string(img, lang='eng')
        except Exception as e:
            print(f"[OCR unavailable] {e}")
            text = ''
    return text.strip()

def get_user_documents_text(user_id):
    """Document names + extracted text from the DB (no disk re-read on every message)."""
    with get_db() as db:
        rows = rows_to_list(db.execute(
            "SELECT id, name, filename, extracted_text, text_checked FROM documents WHERE user_id=?",
            (user_id,)).fetchall())
        parts = []
        for row in rows:
            text = row['extracted_text'] or ''
            # Rows from older versions were stored without text: extract once and remember
            if not text and not row['text_checked']:
                filepath = os.path.join(UPLOAD_FOLDER, row['filename'])
                if os.path.exists(filepath):
                    text = extract_text_from_file(filepath)
                db.execute("UPDATE documents SET extracted_text=?, text_checked=1 WHERE id=?",
                           (text[:5000], row['id']))
            if text:
                parts.append(f"Document: {row['name']}\nExtracted content:\n{text[:2500]}")
            else:
                parts.append(f"Document uploaded: {row['name']} (text not extractable)")
    return '\n\n---\n\n'.join(parts)

def profile_context(user):
    if not user:
        return ''
    return (f"Name={user.get('name','')}, Category={user.get('category','')}, "
            f"State={user.get('state','')}, DOB={user.get('dob','')}")

def delete_user_data(db, user_id):
    """Delete a user and everything they own, including uploaded files."""
    for row in db.execute("SELECT filename FROM documents WHERE user_id=?", (user_id,)).fetchall():
        path = os.path.join(UPLOAD_FOLDER, row['filename'])
        try:
            if os.path.exists(path):
                os.remove(path)
        except OSError as e:
            print(f"[Delete file error] {e}")
    for table in ('chat_history', 'eligibility_checks', 'documents', 'saved_schemes',
                  'notifications', 'password_reset_tokens'):
        db.execute(f"DELETE FROM {table} WHERE user_id=?", (user_id,))
    db.execute("DELETE FROM users WHERE id=?", (user_id,))

# ── Auth ──────────────────────────────────────────────────────────────────────
EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
CATEGORIES = {'General', 'OBC', 'SC', 'ST'}

def clean_category(value):
    v = str(value or 'General').strip()
    return {c.lower(): c for c in CATEGORIES}.get(v.lower(), 'General')

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = body()
    name     = text_field(data, 'name', limit=100)
    email    = text_field(data, 'email', limit=254).lower()
    password = text_field(data, 'password', limit=200)
    phone    = text_field(data, 'phone', limit=20)
    state    = text_field(data, 'state', limit=60)
    category = clean_category(data.get('category'))
    dob      = text_field(data, 'dob', limit=10)

    if not name or not email or not password:
        return jsonify({'success': False, 'error': 'Name, email and password are required'}), 400
    if not EMAIL_RE.match(email):
        return jsonify({'success': False, 'error': 'Please enter a valid email address'}), 400
    if len(password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

    with get_db() as db:
        if db.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone():
            return jsonify({'success': False, 'error': 'An account with this email already exists'}), 409
        user_id = str(uuid.uuid4())
        db.execute(
            "INSERT INTO users (id,name,email,password,phone,state,category,dob,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (user_id, name, email, hash_password(password), phone, state, category, dob, now()))
        user = row_to_dict(db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone())
    return jsonify(public_user(user, issue_user_token(user)))

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = body()
    email    = text_field(data, 'email', limit=254).lower()
    password = text_field(data, 'password', limit=200)
    if not email or not password:
        return jsonify({'success': False, 'error': 'Email and password are required'}), 400
    key = f"login:{email}:{client_ip()}"
    if too_many_attempts(key):
        return jsonify({'success': False, 'error': 'Too many failed attempts. Try again in 10 minutes.'}), 429
    with get_db() as db:
        user = row_to_dict(db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone())
    if not user or not check_password_hash(user['password'], password):
        record_failure(key)
        return jsonify({'success': False, 'error': 'Incorrect email or password'}), 401
    clear_failures(key)
    return jsonify(public_user(user, issue_user_token(user)))

@app.route('/api/auth/profile', methods=['GET'])
@require_user
def get_profile():
    return jsonify(public_user(g.user))

@app.route('/api/auth/profile', methods=['PUT'])
@require_user
def update_profile():
    data = body()
    name = text_field(data, 'name', limit=100)
    if not name:
        return jsonify({'error': 'Name cannot be empty'}), 400
    with get_db() as db:
        db.execute("UPDATE users SET name=?,phone=?,state=?,category=?,dob=? WHERE id=?",
                   (name, text_field(data, 'phone', limit=20), text_field(data, 'state', limit=60),
                    clean_category(data.get('category')), text_field(data, 'dob', limit=10), g.user_id))
        user = row_to_dict(db.execute("SELECT * FROM users WHERE id=?", (g.user_id,)).fetchone())
    return jsonify(public_user(user))

@app.route('/api/auth/forgot-password', methods=['POST'])
def forgot_password():
    email = text_field(body(), 'email', limit=254).lower()
    if not email:
        return jsonify({'error': 'Email is required'}), 400
    key = f"otp-request:{client_ip()}"
    if too_many_attempts(key, limit=10, window=3600):
        return jsonify({'error': 'Too many OTP requests. Try again later.'}), 429
    record_failure(key)
    generic = {'success': True, 'message': 'If this email is registered, an OTP has been generated.'}
    with get_db() as db:
        user = row_to_dict(db.execute("SELECT id,name FROM users WHERE email=?", (email,)).fetchone())
        if not user:
            return jsonify(generic)
        otp    = f"{secrets.randbelow(10**6):06d}"
        expiry = (datetime.now() + timedelta(minutes=OTP_MINUTES)).strftime('%Y-%m-%d %H:%M:%S')
        db.execute("DELETE FROM password_reset_tokens WHERE user_id=?", (user['id'],))
        db.execute("INSERT INTO password_reset_tokens (id,user_id,email,otp,expires_at,used,attempts) "
                   "VALUES (?,?,?,?,?,0,0)",
                   (str(uuid.uuid4()), user['id'], email, hash_password(otp), expiry))
    if DEMO_SHOW_OTP:
        # Demo mode: no email service is configured, so the OTP is returned to the UI
        return jsonify({**generic, 'otp': otp, 'name': user['name'],
                        'message': f'OTP generated. Valid for {OTP_MINUTES} minutes.'})
    print(f"[OTP] {email}: {otp}")
    return jsonify(generic)

@app.route('/api/auth/reset-password', methods=['POST'])
def reset_password():
    data         = body()
    email        = text_field(data, 'email', limit=254).lower()
    otp          = text_field(data, 'otp', limit=10)
    new_password = text_field(data, 'new_password', limit=200)
    if not email or not otp or not new_password:
        return jsonify({'error': 'Email, OTP and new password are required'}), 400
    if len(new_password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    with get_db() as db:
        token = row_to_dict(db.execute(
            "SELECT * FROM password_reset_tokens WHERE email=? AND used=0", (email,)).fetchone())
        if not token:
            return jsonify({'error': 'Invalid OTP. Please request a new one.'}), 400
        if datetime.now() > datetime.strptime(token['expires_at'], '%Y-%m-%d %H:%M:%S'):
            return jsonify({'error': 'OTP has expired. Please request a new one.'}), 400
        if (token['attempts'] or 0) >= OTP_MAX_ATTEMPTS:
            return jsonify({'error': 'Too many wrong attempts. Please request a new OTP.'}), 400
        stored = token['otp']
        valid = (check_password_hash(stored, otp) if stored.startswith('pbkdf2:')
                 else hmac.compare_digest(stored, otp))
        if not valid:
            db.execute("UPDATE password_reset_tokens SET attempts=attempts+1 WHERE id=?", (token['id'],))
            left = OTP_MAX_ATTEMPTS - (token['attempts'] or 0) - 1
            return jsonify({'error': f'Incorrect OTP. {left} attempt(s) left.'}), 400
        db.execute("UPDATE users SET password=? WHERE id=?", (hash_password(new_password), token['user_id']))
        db.execute("UPDATE password_reset_tokens SET used=1 WHERE id=?", (token['id'],))
    return jsonify({'success': True, 'message': 'Password reset successfully. You can now sign in.'})

@app.route('/api/auth/change_password', methods=['POST'])
@require_user
def change_password():
    data         = body()
    old_password = text_field(data, 'old_password', limit=200)
    new_password = text_field(data, 'new_password', limit=200)
    if not old_password or not new_password:
        return jsonify({'error': 'Current and new password are required'}), 400
    if len(new_password) < 6:
        return jsonify({'error': 'New password must be at least 6 characters'}), 400
    if not check_password_hash(g.user['password'], old_password):
        return jsonify({'error': 'Current password is incorrect'}), 401
    with get_db() as db:
        db.execute("UPDATE users SET password=? WHERE id=?", (hash_password(new_password), g.user_id))
        user = row_to_dict(db.execute("SELECT * FROM users WHERE id=?", (g.user_id,)).fetchone())
    # old sessions are now invalid; give this session a fresh token
    return jsonify({'success': True, 'token': issue_user_token(user)})

@app.route('/api/auth/account', methods=['DELETE'])
@require_user
def delete_account():
    password = text_field(body(), 'password', limit=200)
    if not password or not check_password_hash(g.user['password'], password):
        return jsonify({'error': 'Password is incorrect'}), 401
    with get_db() as db:
        delete_user_data(db, g.user_id)
    return jsonify({'success': True})

# ── Chat ──────────────────────────────────────────────────────────────────────
@app.route('/api/chat', methods=['POST'])
@require_user
def chat():
    data    = body()
    message = str(data.get('message') or '').strip()
    lang    = text_field(data, 'lang', 'en', limit=5)
    if not message:
        return jsonify({'error': 'Empty message'}), 400
    if len(message) > MAX_CHAT_CHARS:
        return jsonify({'error': f'Message is too long (max {MAX_CHAT_CHARS} characters).'}), 400

    doc_text = get_user_documents_text(g.user_id)
    with get_db() as db:
        history = rows_to_list(db.execute(
            "SELECT role,message FROM chat_history WHERE user_id=? ORDER BY id DESC LIMIT 10",
            (g.user_id,)).fetchall())
    history.reverse()

    try:
        response = get_response_with_docs(message=message, lang=lang, doc_text=doc_text,
                                          profile_context="User profile: " + profile_context(g.user),
                                          history=history)
    except Exception as e:
        print(f"[Chat error] {e}")
        response = "I'm experiencing high demand right now. Please try again in a moment."

    with get_db() as db:
        ts = now()
        db.execute("INSERT INTO chat_history (user_id,role,message,timestamp) VALUES (?,?,?,?)",
                   (g.user_id, 'user', message, ts))
        db.execute("INSERT INTO chat_history (user_id,role,message,timestamp) VALUES (?,?,?,?)",
                   (g.user_id, 'ai', response, ts))
    return jsonify({'response': response})

@app.route('/api/chat/history', methods=['GET'])
@require_user
def chat_history():
    with get_db() as db:
        rows = rows_to_list(db.execute(
            "SELECT role,message,timestamp FROM chat_history WHERE user_id=? ORDER BY id DESC LIMIT 50",
            (g.user_id,)).fetchall())
    return jsonify(list(reversed(rows)))

# ── Scheme Apply Guide ────────────────────────────────────────────────────────
@app.route('/api/scheme/apply-guide', methods=['POST'])
@require_user
def scheme_apply_guide():
    data        = body()
    scheme_name = text_field(data, 'scheme_name', limit=200)
    lang        = text_field(data, 'lang', 'en', limit=5)
    if not scheme_name:
        return jsonify({'error': 'scheme_name required'}), 400
    scheme = next((s for s in load_schemes() if s['name'] == scheme_name), None)
    scheme_details = json.dumps(scheme, ensure_ascii=False) if scheme else scheme_name
    with get_db() as db:
        doc_names = [r['name'] for r in db.execute(
            "SELECT name FROM documents WHERE user_id=?", (g.user_id,)).fetchall()]
    guide = get_apply_guide(scheme_name=scheme_name, scheme_details=scheme_details,
                            profile_context=profile_context(g.user),
                            doc_text=get_user_documents_text(g.user_id), lang=lang,
                            scheme=scheme, doc_names=doc_names)
    return jsonify({'guide': guide})

# ── Eligibility ───────────────────────────────────────────────────────────────
def get_user_context(user_id):
    ctx = {'has_aadhaar': False, 'has_income_cert': False, 'has_caste_cert': False,
           'has_land_docs': False, 'has_bank_passbook': False, 'has_ration_card': False,
           'doc_names': [], 'profile': {}}
    with get_db() as db:
        u = row_to_dict(db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone())
        if u: ctx['profile'] = u
        docs = rows_to_list(db.execute("SELECT name FROM documents WHERE user_id=?", (user_id,)).fetchall())
    for d in docs:
        n = d['name'].lower()
        ctx['doc_names'].append(d['name'])
        words = set(re.split(r'[^a-z0-9]+', n))
        # short keys ('sc', 'st', 'uid', ...) must match a whole word, otherwise
        # 'scan.pdf' or 'statement.pdf' would count as a caste certificate
        def has(keys):
            return any((k in words) if len(k) <= 3 else (k in n) for k in keys)
        if has(['aadhaar','aadhar','uid']):            ctx['has_aadhaar'] = True
        if has(['income','salary']):                   ctx['has_income_cert'] = True
        if has(['caste','community','obc','sc','st']): ctx['has_caste_cert'] = True
        if has(['land','khasra','khata']):             ctx['has_land_docs'] = True
        if has(['bank','passbook','account']):         ctx['has_bank_passbook'] = True
        if has(['ration','bpl','food']):               ctx['has_ration_card'] = True
    return ctx

def _to_int(value):
    return int(float(str(value).replace(',', '').strip()))

def match_schemes(age, income, category, gender, ctx):
    """Rank the schemes a person qualifies for. income=None skips the income test."""
    matched = []
    for scheme in load_schemes():
        if not (scheme['min_age'] <= age <= scheme['max_age']): continue
        if income is not None and income > scheme['max_income']: continue
        if category not in [c.title() if c.lower() == 'general' else c.upper()
                            for c in scheme.get('categories', [])]: continue
        # gender-specific schemes (e.g. AICTE Pragati) only; '' means open to all
        scheme_gender = (scheme.get('gender') or '').strip().title()
        if scheme_gender and gender and scheme_gender != gender: continue

        income_ratio = 1 - ((income or 0) / max(scheme['max_income'], 1))
        base_score   = 70 + income_ratio * 25
        required     = [d.lower() for d in scheme.get('required_docs', [])]
        doc_boost    = 0
        if ctx['has_aadhaar']       and any('aadhaar' in r for r in required): doc_boost += 2
        if ctx['has_income_cert']   and any('income' in r for r in required):  doc_boost += 2
        if ctx['has_caste_cert']    and any('caste' in r for r in required):   doc_boost += 2
        if ctx['has_land_docs']     and any('land' in r for r in required):    doc_boost += 2
        if ctx['has_bank_passbook'] and any('bank' in r or 'passbook' in r for r in required): doc_boost += 1
        if ctx['has_ration_card']   and any('ration' in r for r in required):  doc_boost += 2

        ready_docs, missing_docs = [], []
        for req_doc in scheme.get('required_docs', []):
            rd   = req_doc.lower()
            have = (('aadhaar' in rd and ctx['has_aadhaar']) or
                    ('income' in rd and ctx['has_income_cert']) or
                    ('caste' in rd and ctx['has_caste_cert']) or
                    ('land' in rd and ctx['has_land_docs']) or
                    (('bank' in rd or 'passbook' in rd) and ctx['has_bank_passbook']) or
                    ('ration' in rd and ctx['has_ration_card']))
            (ready_docs if have else missing_docs).append(req_doc)

        matched.append({
            'name': scheme['name'], 'category': scheme['category'],
            'benefit': scheme['benefit'], 'description': scheme['description'],
            'eligibility_criteria': scheme.get('eligibility_criteria', []),
            'required_docs': scheme.get('required_docs', []),
            'how_to_apply': scheme.get('how_to_apply', []),
            'portal': scheme.get('portal', ''), 'helpline': scheme.get('helpline', ''),
            'ready_docs': ready_docs, 'missing_docs': missing_docs,
            'doc_readiness': len(ready_docs),
            'match': min(int(base_score + doc_boost), 98)
        })
    matched.sort(key=lambda x: x['match'], reverse=True)
    return matched


def _age_from_dob(dob):
    try:
        born = datetime.strptime(str(dob)[:10], '%Y-%m-%d').date()
    except ValueError:
        return None
    today = datetime.now().date()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


@app.route('/api/recommendations', methods=['GET'])
@require_user
def recommendations():
    """Top schemes for this user, from their last eligibility check or their profile."""
    ctx = get_user_context(g.user_id)
    with get_db() as db:
        last = db.execute("SELECT input FROM eligibility_checks WHERE user_id=? "
                          "ORDER BY timestamp DESC, id DESC LIMIT 1", (g.user_id,)).fetchone()
    source, age, income, category, gender = 'profile', None, None, None, ''
    if last:
        try:
            inp = json.loads(last['input'])
            age, income = _to_int(inp.get('age', 0)), _to_int(inp.get('income', 0))
            category, gender, source = inp.get('category'), inp.get('gender') or '', 'last_check'
        except (ValueError, TypeError, AttributeError):
            age = None
    if not age:
        age, income, source = _age_from_dob(ctx['profile'].get('dob')), None, 'profile'
        category = ctx['profile'].get('category')
    if not age or not 0 < age < 120:
        return jsonify({'source': 'none', 'schemes': [], 'count': 0,
                        'hint': 'Add your date of birth in Profile or run an eligibility check.'})
    matched = match_schemes(age, income, clean_category(category), str(gender).title(), ctx)
    return jsonify({'source': source, 'count': len(matched), 'schemes': matched[:3],
                    'based_on': {'age': age, 'income': income, 'category': clean_category(category)}})


@app.route('/api/eligibility', methods=['POST'])
@require_user
def check_eligibility():
    data = body()
    try:
        age    = _to_int(data.get('age', 0))
        income = _to_int(data.get('income', 0))
    except (ValueError, TypeError):
        return jsonify({'error': 'Please enter age and income as numbers'}), 400
    if not 0 < age < 120:
        return jsonify({'error': 'Please enter a valid age'}), 400
    if income < 0:
        return jsonify({'error': 'Income cannot be negative'}), 400

    ctx = get_user_context(g.user_id)
    # use the category the user entered; fall back to their profile only if it is missing
    raw_category = str(data.get('category') or '').strip()
    category = clean_category(raw_category or ctx['profile'].get('category'))
    gender   = str(data.get('gender') or '').strip().title()

    matched = match_schemes(age, income, category, gender, ctx)
    result = {'count': len(matched), 'schemes': matched,
              'context': {'docs_uploaded': len(ctx['doc_names']), 'doc_names': ctx['doc_names']}}

    stored_input = {'age': age, 'income': income, 'category': category, 'gender': gender,
                    'state': text_field(data, 'state', limit=60)}
    with get_db() as db:
        db.execute("INSERT INTO eligibility_checks (user_id,input,result,timestamp) VALUES (?,?,?,?)",
                   (g.user_id, json.dumps(stored_input), json.dumps({'count': len(matched)}), now()))
    return jsonify(result)

# ── Documents ─────────────────────────────────────────────────────────────────
DOC_PUBLIC_COLS = "id, name, size, status, timestamp, (password_hash != '') AS has_password"

def _public_doc(row):
    d = dict(row)
    d['has_password'] = bool(d.get('has_password'))
    return d

@app.route('/api/documents', methods=['GET'])
@require_user
def get_documents():
    with get_db() as db:
        rows = db.execute(f"SELECT {DOC_PUBLIC_COLS} FROM documents WHERE user_id=? ORDER BY timestamp DESC",
                          (g.user_id,)).fetchall()
    return jsonify([_public_doc(r) for r in rows])

@app.route('/api/documents/upload', methods=['POST'])
@require_user
def upload_document():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    file = request.files['file']
    if not file.filename or not allowed_file(file.filename):
        return jsonify({'error': 'File type not allowed. Use PDF, JPG or PNG'}), 400
    ext = file.filename.rsplit('.', 1)[1].lower()
    if not content_matches_extension(file, ext):
        return jsonify({'error': f'This file is not a valid {ext.upper()} file.'}), 400
    doc_password = (request.form.get('doc_password') or '')[:200]
    if doc_password and len(doc_password) < 4:
        return jsonify({'error': 'Document password must be at least 4 characters'}), 400

    original = os.path.basename(file.filename)[:150]
    doc_id   = str(uuid.uuid4())
    filename = secure_filename(f"{doc_id}_{original}") or f"{doc_id}.{ext}"
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    file.save(filepath)
    size = os.path.getsize(filepath)
    ts   = now()
    extracted_text = extract_text_from_file(filepath)

    with get_db() as db:
        db.execute("INSERT INTO documents (id,user_id,name,filename,size,status,timestamp,extracted_text,"
                   "password_hash,text_checked) VALUES (?,?,?,?,?,?,?,?,?,1)",
                   (doc_id, g.user_id, original, filename, size, 'pending', ts, extracted_text[:5000],
                    hash_password(doc_password) if doc_password else ''))
    return jsonify({'id': doc_id, 'name': original, 'size': size, 'status': 'pending',
                    'timestamp': ts, 'has_text': bool(extracted_text), 'has_password': bool(doc_password)})

def _own_document(db, doc_id):
    return row_to_dict(db.execute("SELECT * FROM documents WHERE id=? AND user_id=?",
                                  (doc_id, g.user_id)).fetchone())

@app.route('/api/documents/<doc_id>', methods=['DELETE'])
@require_user
def delete_document(doc_id):
    with get_db() as db:
        row = _own_document(db, doc_id)
        if not row:
            return jsonify({'error': 'Document not found'}), 404
        filepath = os.path.join(UPLOAD_FOLDER, row['filename'])
        if os.path.exists(filepath):
            os.remove(filepath)
        db.execute("DELETE FROM documents WHERE id=?", (doc_id,))
    return jsonify({'success': True})

@app.route('/api/documents/<doc_id>/unlock', methods=['POST'])
@require_user
def unlock_document(doc_id):
    """Checks the document password (if any) and returns a short-lived view link token."""
    key = f"doc:{g.user_id}:{doc_id}"
    if too_many_attempts(key):
        return jsonify({'error': 'Too many wrong passwords. Try again in 10 minutes.'}), 429
    with get_db() as db:
        row = _own_document(db, doc_id)
    if not row:
        return jsonify({'error': 'Document not found'}), 404
    if row.get('password_hash'):
        password = str(body().get('password') or '')
        if not check_password_hash(row['password_hash'], password):
            record_failure(key)
            return jsonify({'error': 'Incorrect password. Try again.'}), 401
    clear_failures(key)
    return jsonify({'view_token': _doc_signer.dumps({'doc': doc_id})})

def _send_document(row):
    filepath = os.path.join(UPLOAD_FOLDER, row['filename'])
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found on disk'}), 404
    mimetype = mimetypes.guess_type(row['name'])[0] or 'application/octet-stream'
    as_attachment = request.args.get('download') == '1'
    return send_file(filepath, mimetype=mimetype, as_attachment=as_attachment, download_name=row['name'])

@app.route('/api/documents/<doc_id>/view', methods=['GET'])
def view_document(doc_id):
    # <iframe>/<img> can't send headers, so viewing uses a signed, short-lived link
    try:
        payload = _doc_signer.loads(request.args.get('vt', ''), max_age=DOC_VIEW_MINUTES * 60)
    except (BadSignature, SignatureExpired):
        return jsonify({'error': 'This view link has expired. Open the document again.'}), 403
    if payload.get('doc') != doc_id:
        return jsonify({'error': 'Invalid view link'}), 403
    with get_db() as db:
        row = row_to_dict(db.execute("SELECT filename,name FROM documents WHERE id=?", (doc_id,)).fetchone())
    if not row:
        return jsonify({'error': 'Document not found'}), 404
    return _send_document(row)

# ── Dashboard Stats ───────────────────────────────────────────────────────────
@app.route('/api/dashboard/stats', methods=['GET'])
@require_user
def dashboard_stats():
    uid = g.user_id
    with get_db() as db:
        queries_solved = db.execute(
            "SELECT COUNT(*) FROM chat_history WHERE user_id=? AND role='user'", (uid,)).fetchone()[0]
        docs_stored = db.execute("SELECT COUNT(*) FROM documents WHERE user_id=?", (uid,)).fetchone()[0]
        docs_verified = db.execute(
            "SELECT COUNT(*) FROM documents WHERE user_id=? AND status='verified'", (uid,)).fetchone()[0]
        eligibility_checks = db.execute(
            "SELECT COUNT(*) FROM eligibility_checks WHERE user_id=?", (uid,)).fetchone()[0]
        last_elig = db.execute(
            "SELECT result FROM eligibility_checks WHERE user_id=? ORDER BY id DESC LIMIT 1", (uid,)).fetchone()
        try:
            schemes_matched = json.loads(last_elig[0]).get('count', 0) if last_elig else 0
        except (ValueError, TypeError):
            schemes_matched = 0

        weekly, weekly_days = [], []
        for i in range(6, -1, -1):
            day = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
            count = db.execute(
                "SELECT COUNT(*) FROM chat_history WHERE user_id=? AND role='user' AND timestamp LIKE ?",
                (uid, f"{day}%")).fetchone()[0]
            weekly.append(count)
            weekly_days.append(day)

    return jsonify({'queries_solved': queries_solved, 'docs_stored': docs_stored,
                    'docs_verified': docs_verified, 'schemes_matched': schemes_matched,
                    'eligibility_checks': eligibility_checks,
                    'weekly_activity': weekly, 'weekly_days': weekly_days})

# ── Schemes ───────────────────────────────────────────────────────────────────
@app.route('/api/schemes', methods=['GET'])
def get_schemes():
    category = request.args.get('category')
    search   = request.args.get('search', '').lower().strip()
    schemes  = load_schemes()
    if category:
        schemes = [s for s in schemes if s['category'] == category]
    if search:
        schemes = [s for s in schemes if
                   search in s['name'].lower() or search in s.get('description','').lower() or
                   search in s.get('benefit','').lower() or search in s.get('category','').lower()]
    return jsonify(schemes)

@app.route('/api/scheme/compare', methods=['POST'])
@require_user
def compare_schemes():
    data         = body()
    raw_names    = data.get('scheme_names')
    if not isinstance(raw_names, list):
        raw_names = []
    scheme_names = list(dict.fromkeys(str(n)[:200] for n in raw_names))[:4]
    lang         = text_field(data, 'lang', 'en', limit=5)
    if len(scheme_names) < 2:
        return jsonify({'error': 'Provide at least 2 scheme names to compare'}), 400
    by_name = {s['name']: s for s in load_schemes()}
    known   = [by_name[n] for n in scheme_names if n in by_name]
    return jsonify({'comparison': get_scheme_comparison(scheme_names, lang, schemes=known),
                    'ai_status': nlp_engine.AI_STATUS['state']})

@app.route('/api/scheme/details/<path:scheme_name>', methods=['GET'])
def get_scheme_details(scheme_name):
    schemes = load_schemes()
    scheme  = next((s for s in schemes if s['name'].lower() == scheme_name.lower()), None)
    if not scheme:
        scheme = next((s for s in schemes if scheme_name.lower() in s['name'].lower()), None)
    if not scheme:
        return jsonify({'error': 'Scheme not found'}), 404
    return jsonify(scheme)

@app.route('/api/health', methods=['GET'])
def health():
    # ?refresh=1 re-validates the OpenRouter key (free call, no credits used)
    if request.args.get('refresh') == '1' or nlp_engine.AI_STATUS['state'] in ('unknown', 'error'):
        nlp_engine.check_ai_key()
    ai = nlp_engine.AI_STATUS
    return jsonify({'status': 'ok', 'service': 'CivicAI Backend (SQLite)',
                    'schemes': len(load_schemes()),
                    'ai_configured': bool(nlp_engine.OPENROUTER_API_KEY),
                    'ai_status': ai['state'], 'ai_detail': ai['detail'],
                    'ai_model': nlp_engine.ACTIVE_MODEL if ai['state'] == 'ok' else None})

# ── Saved Schemes ─────────────────────────────────────────────────────────────
@app.route('/api/saved-schemes', methods=['GET'])
@require_user
def get_saved_schemes():
    with get_db() as db:
        rows = rows_to_list(db.execute(
            "SELECT * FROM saved_schemes WHERE user_id=? ORDER BY saved_at DESC", (g.user_id,)).fetchall())
    return jsonify(rows)

@app.route('/api/saved-schemes', methods=['POST'])
@require_user
def save_scheme():
    scheme = body().get('scheme') or {}
    if not isinstance(scheme, dict) or not scheme.get('name'):
        return jsonify({'error': 'scheme required'}), 400
    name = str(scheme['name'])[:200]
    with get_db() as db:
        if db.execute("SELECT id FROM saved_schemes WHERE user_id=? AND scheme_name=?",
                      (g.user_id, name)).fetchone():
            return jsonify({'success': True, 'already_saved': True})
        db.execute("INSERT INTO saved_schemes (id,user_id,scheme_name,scheme_data,saved_at) VALUES (?,?,?,?,?)",
                   (str(uuid.uuid4()), g.user_id, name, json.dumps(scheme)[:20000], now()))
    return jsonify({'success': True, 'already_saved': False})

@app.route('/api/saved-schemes/<path:scheme_name>', methods=['DELETE'])
@require_user
def unsave_scheme(scheme_name):
    with get_db() as db:
        db.execute("DELETE FROM saved_schemes WHERE user_id=? AND scheme_name=?", (g.user_id, scheme_name))
    return jsonify({'success': True})

# ── Notifications ─────────────────────────────────────────────────────────────
# Each deadline notification is sent during its month (see _send_daily_notifications)
SCHEME_DEADLINES = [
    {'scheme': 'NSP Scholarship', 'month': 'October',
     'msg': 'NSP scholarship applications usually close on October 31. Apply at scholarships.gov.in'},
    {'scheme': 'PM Scholarship (PMSS)', 'month': 'November',
     'msg': 'PMSS scholarship window is open. Apply at ksb.gov.in before November 15'},
]

WELCOME_NOTIFICATIONS = [
    ('tip', 'Complete Your Profile',
     'Add your date of birth and state to get more accurate scheme recommendations.'),
    ('tip', 'Upload Documents',
     'Upload Aadhaar, income certificate and bank passbook to boost your eligibility score.'),
    ('scheme', 'Explore Schemes',
     'Run the Eligibility Checker to see which of the 23 schemes you qualify for.'),
]

def _add_deadline_notifications(db, user_id):
    month = datetime.now().strftime('%B')
    for dn in SCHEME_DEADLINES:
        if dn['month'] != month:
            continue
        title = f"Deadline: {dn['scheme']}"
        if db.execute("SELECT id FROM notifications WHERE user_id=? AND title=? AND created_at LIKE ?",
                      (user_id, title, f"{datetime.now():%Y}%")).fetchone():
            continue
        db.execute("INSERT INTO notifications (id,user_id,type,title,message,read,created_at) "
                   "VALUES (?,?,?,?,?,0,?)", (str(uuid.uuid4()), user_id, 'deadline', title, dn['msg'], now()))

@app.route('/api/notifications', methods=['GET'])
@require_user
def get_notifications():
    with get_db() as db:
        if not db.execute("SELECT 1 FROM notifications WHERE user_id=? LIMIT 1", (g.user_id,)).fetchone():
            db.executemany(
                "INSERT INTO notifications (id,user_id,type,title,message,read,created_at) VALUES (?,?,?,?,?,0,?)",
                [(str(uuid.uuid4()), g.user_id, t, title, msg, now()) for t, title, msg in WELCOME_NOTIFICATIONS])
            _add_deadline_notifications(db, g.user_id)
        rows = rows_to_list(db.execute(
            "SELECT id,type,title,message,read,created_at FROM notifications WHERE user_id=? "
            "ORDER BY created_at DESC LIMIT 20", (g.user_id,)).fetchall())
    for r in rows:
        r['read'] = bool(r['read'])
    return jsonify(rows)

@app.route('/api/notifications/<notif_id>/read', methods=['PUT'])
@require_user
def mark_notification_read(notif_id):
    with get_db() as db:
        db.execute("UPDATE notifications SET read=1 WHERE id=? AND user_id=?", (notif_id, g.user_id))
    return jsonify({'success': True})

@app.route('/api/notifications/read-all', methods=['PUT'])
@require_user
def mark_all_notifications_read():
    with get_db() as db:
        db.execute("UPDATE notifications SET read=1 WHERE user_id=?", (g.user_id,))
    return jsonify({'success': True})

# ── Admin ─────────────────────────────────────────────────────────────────────
@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    data = body()
    username = text_field(data, 'username', limit=100)
    password = text_field(data, 'password', limit=200)
    key = f"admin:{client_ip()}"
    if too_many_attempts(key):
        return jsonify({'success': False, 'error': 'Too many failed attempts. Try again in 10 minutes.'}), 429
    if hmac.compare_digest(username, _ADMIN_USERNAME) and check_password_hash(_ADMIN_PW_HASH, password):
        clear_failures(key)
        return jsonify({'success': True, 'token': _admin_signer.dumps({'admin': username})})
    record_failure(key)
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@app.route('/api/admin/stats', methods=['GET'])
@require_admin
def admin_stats():
    with get_db() as db:
        total_users = db.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        total_chats = db.execute("SELECT COUNT(*) FROM chat_history").fetchone()[0]
        total_docs  = db.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        total_elig  = db.execute("SELECT COUNT(*) FROM eligibility_checks").fetchone()[0]
    return jsonify({'total_users': total_users, 'total_chats': total_chats,
                    'total_docs': total_docs, 'total_elig': total_elig})

@app.route('/api/admin/users', methods=['GET'])
@require_admin
def admin_users():
    with get_db() as db:
        rows = rows_to_list(db.execute(
            "SELECT id,name,email,phone,state,category,dob,created_at FROM users ORDER BY created_at DESC"
        ).fetchall())
    return jsonify(rows)

@app.route('/api/admin/users/<user_id>', methods=['DELETE'])
@require_admin
def admin_delete_user(user_id):
    with get_db() as db:
        delete_user_data(db, user_id)
    return jsonify({'success': True})

@app.route('/api/admin/chats', methods=['GET'])
@require_admin
def admin_chats():
    user_id = request.args.get('user_id')
    with get_db() as db:
        if user_id:
            rows = rows_to_list(db.execute(
                "SELECT id,user_id,role,message,timestamp FROM chat_history WHERE user_id=? ORDER BY id DESC LIMIT 200",
                (user_id,)).fetchall())
        else:
            rows = rows_to_list(db.execute(
                "SELECT id,user_id,role,message,timestamp FROM chat_history ORDER BY id DESC LIMIT 200"
            ).fetchall())
    return jsonify(rows)

@app.route('/api/admin/documents', methods=['GET'])
@require_admin
def admin_documents():
    with get_db() as db:
        rows = db.execute(f"SELECT {DOC_PUBLIC_COLS}, user_id FROM documents ORDER BY timestamp DESC").fetchall()
    return jsonify([_public_doc(r) for r in rows])

@app.route('/api/admin/documents/<doc_id>/view', methods=['GET'])
@require_admin
def admin_view_document(doc_id):
    with get_db() as db:
        row = row_to_dict(db.execute("SELECT filename,name FROM documents WHERE id=?", (doc_id,)).fetchone())
    if not row:
        return jsonify({'error': 'Document not found'}), 404
    return _send_document(row)

@app.route('/api/admin/documents/<doc_id>/verify', methods=['PUT'])
@require_admin
def admin_verify_document(doc_id):
    with get_db() as db:
        db.execute("UPDATE documents SET status='verified' WHERE id=?", (doc_id,))
    return jsonify({'success': True})

@app.route('/api/admin/eligibility', methods=['GET'])
@require_admin
def admin_eligibility():
    with get_db() as db:
        rows = rows_to_list(db.execute(
            "SELECT id,user_id,input,timestamp FROM eligibility_checks ORDER BY id DESC LIMIT 100"
        ).fetchall())
    result = []
    for r in rows:
        try:
            inp = json.loads(r['input']) if r['input'] else {}
        except ValueError:
            inp = {}
        result.append({'id': r['id'], 'user_id': r['user_id'], 'timestamp': r['timestamp'],
                       'age': inp.get('age'), 'income': inp.get('income'),
                       'category': inp.get('category'), 'state': inp.get('state')})
    return jsonify(result)

@app.route('/api/admin/analytics', methods=['GET'])
@require_admin
def admin_analytics():
    with get_db() as db:
        daily_regs, daily_chats = [], []
        for i in range(6, -1, -1):
            day = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
            daily_regs.append({'day': day, 'count': db.execute(
                "SELECT COUNT(*) FROM users WHERE created_at LIKE ?", (f"{day}%",)).fetchone()[0]})
            daily_chats.append({'day': day, 'count': db.execute(
                "SELECT COUNT(*) FROM chat_history WHERE role='user' AND timestamp LIKE ?",
                (f"{day}%",)).fetchone()[0]})
        cat_counts = {(r[0] or 'General'): r[1] for r in db.execute(
            "SELECT category, COUNT(*) FROM users GROUP BY category").fetchall()}
        top_states = db.execute(
            "SELECT state, COUNT(*) c FROM users WHERE state != '' GROUP BY state ORDER BY c DESC LIMIT 5"
        ).fetchall()

    return jsonify({'daily_registrations': daily_regs, 'category_distribution': cat_counts,
                    'top_states': [{'state': s, 'count': c} for s, c in top_states],
                    'daily_chats': daily_chats})

# ── APScheduler ───────────────────────────────────────────────────────────────
def _send_daily_notifications():
    try:
        with get_db() as db:
            for user in db.execute("SELECT id FROM users").fetchall():
                _add_deadline_notifications(db, user['id'])
        print(f"[Scheduler] Deadline notifications checked at {now()}")
    except Exception as e:
        print(f"[Scheduler error] {e}")

if _scheduler_available and os.environ.get('CIVICAI_DISABLE_SCHEDULER') != '1':
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(_send_daily_notifications, 'cron', hour=8, minute=0)
    _scheduler.start()
    print("[Scheduler] APScheduler started - daily notifications at 08:00")
    _send_daily_notifications()

if __name__ == '__main__':
    _ai = nlp_engine.check_ai_key()
    print(f"[AI] {nlp_engine.AI_PROVIDER} status: {_ai['state']}" + (f" - {_ai['detail']}" if _ai['detail'] else ''))
    app.run(host='127.0.0.1', port=5000, debug=False, use_reloader=False, threaded=True)
