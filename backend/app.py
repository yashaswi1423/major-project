from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import os
import sqlite3
import uuid
from datetime import datetime, timedelta
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
from nlp_engine import get_response

app = Flask(__name__)
CORS(app)

BASE_DIR      = os.path.dirname(__file__)
SCHEMES_PATH  = os.path.join(BASE_DIR, 'data', 'schemes.json')
DB_PATH       = os.path.join(BASE_DIR, 'data', 'civicai.db')
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'data', 'uploads')
ALLOWED_EXT   = {'pdf', 'jpg', 'jpeg', 'png'}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS users (
            id         TEXT PRIMARY KEY,
            name       TEXT NOT NULL,
            email      TEXT NOT NULL UNIQUE,
            password   TEXT NOT NULL,
            phone      TEXT DEFAULT '',
            state      TEXT DEFAULT '',
            category   TEXT DEFAULT 'General',
            dob        TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_history (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id   TEXT NOT NULL DEFAULT 'default_user',
            role      TEXT NOT NULL,
            message   TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS eligibility_checks (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id   TEXT NOT NULL DEFAULT 'default_user',
            input     TEXT NOT NULL,
            result    TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS documents (
            id        TEXT PRIMARY KEY,
            user_id   TEXT NOT NULL DEFAULT 'default_user',
            name      TEXT NOT NULL,
            filename  TEXT NOT NULL,
            size      INTEGER NOT NULL,
            status    TEXT NOT NULL DEFAULT 'pending',
            timestamp TEXT NOT NULL
        );
    ''')
    conn.commit()
    conn.close()

init_db()

def load_schemes():
    with open(SCHEMES_PATH, encoding='utf-8') as f:
        return json.load(f)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXT

def now():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')

# ── Auth ──────────────────────────────────────────────────────────────────────
@app.route('/api/auth/register', methods=['POST'])
def register():
    data     = request.get_json()
    name     = (data.get('name') or '').strip()
    email    = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()
    phone    = (data.get('phone') or '').strip()
    state    = (data.get('state') or '').strip()
    category = (data.get('category') or 'General').strip()
    dob      = (data.get('dob') or '').strip()

    if not name or not email or not password:
        return jsonify({'success': False, 'error': 'Name, email and password are required'}), 400

    conn = get_db()
    if conn.execute('SELECT id FROM users WHERE email=?', (email,)).fetchone():
        conn.close()
        return jsonify({'success': False, 'error': 'An account with this email already exists'}), 409

    user_id = str(uuid.uuid4())
    conn.execute(
        'INSERT INTO users (id,name,email,password,phone,state,category,dob,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        (user_id, name, email, generate_password_hash(password), phone, state, category, dob, now())
    )
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'user_id': user_id, 'name': name, 'email': email})

@app.route('/api/auth/login', methods=['POST'])
def login():
    data     = request.get_json()
    email    = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()

    if not email or not password:
        return jsonify({'success': False, 'error': 'Email and password are required'}), 400

    conn = get_db()
    row  = conn.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
    conn.close()

    if not row:
        return jsonify({'success': False, 'error': 'No account found with this email'}), 401
    if not check_password_hash(row['password'], password):
        return jsonify({'success': False, 'error': 'Incorrect password'}), 401

    return jsonify({'success': True, 'user_id': row['id'], 'name': row['name'], 'email': row['email'],
                    'phone': row['phone'], 'state': row['state'], 'category': row['category'],
                    'dob': row['dob'], 'created_at': row['created_at']})

@app.route('/api/auth/profile', methods=['GET'])
def get_profile():
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    conn = get_db()
    row  = conn.execute('SELECT * FROM users WHERE id=?', (user_id,)).fetchone()
    conn.close()
    if not row:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user_id': row['id'], 'name': row['name'], 'email': row['email'],
                    'phone': row['phone'], 'state': row['state'], 'category': row['category'],
                    'dob': row['dob'], 'created_at': row['created_at']})

@app.route('/api/auth/profile', methods=['PUT'])
def update_profile():
    data     = request.get_json()
    user_id  = (data.get('user_id') or '').strip()
    name     = (data.get('name') or '').strip()
    phone    = (data.get('phone') or '').strip()
    state    = (data.get('state') or '').strip()
    category = (data.get('category') or 'General').strip()
    dob      = (data.get('dob') or '').strip()

    if not user_id:
        return jsonify({'error': 'user_id required'}), 400

    conn = get_db()
    if not conn.execute('SELECT id FROM users WHERE id=?', (user_id,)).fetchone():
        conn.close()
        return jsonify({'error': 'User not found'}), 404

    conn.execute('UPDATE users SET name=?,phone=?,state=?,category=?,dob=? WHERE id=?',
                 (name, phone, state, category, dob, user_id))
    conn.commit()
    row = conn.execute('SELECT * FROM users WHERE id=?', (user_id,)).fetchone()
    conn.close()
    return jsonify({'success': True, 'user_id': row['id'], 'name': row['name'], 'email': row['email'],
                    'phone': row['phone'], 'state': row['state'], 'category': row['category'],
                    'dob': row['dob'], 'created_at': row['created_at']})

# ── Chat ──────────────────────────────────────────────────────────────────────
@app.route('/api/chat', methods=['POST'])
def chat():
    data    = request.get_json()
    message = data.get('message', '').strip()
    user_id = data.get('user_id', 'default_user')
    if not message:
        return jsonify({'error': 'Empty message'}), 400
    response = get_response(message)
    conn = get_db()
    conn.execute('INSERT INTO chat_history (user_id,role,message,timestamp) VALUES (?,?,?,?)', (user_id,'user',message,now()))
    conn.execute('INSERT INTO chat_history (user_id,role,message,timestamp) VALUES (?,?,?,?)', (user_id,'ai',response,now()))
    conn.commit()
    conn.close()
    return jsonify({'response': response})

@app.route('/api/chat/history', methods=['GET'])
def chat_history():
    user_id = request.args.get('user_id', 'default_user')
    conn    = get_db()
    rows    = conn.execute('SELECT role,message,timestamp FROM chat_history WHERE user_id=? ORDER BY id DESC LIMIT 50', (user_id,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in reversed(rows)])

# ── Eligibility ───────────────────────────────────────────────────────────────
def get_user_context(user_id, conn):
    """Build context from user profile, uploaded documents and chat history."""
    context = {'has_aadhaar': False, 'has_income_cert': False, 'has_caste_cert': False,
                'has_land_docs': False, 'has_bank_passbook': False, 'has_ration_card': False,
                'doc_names': [], 'profile': {}}

    # --- profile ---
    row = conn.execute('SELECT * FROM users WHERE id=?', (user_id,)).fetchone()
    if row:
        context['profile'] = dict(row)

    # --- uploaded documents (infer doc types from filename) ---
    docs = conn.execute('SELECT name FROM documents WHERE user_id=?', (user_id,)).fetchall()
    for d in docs:
        name_lower = d['name'].lower()
        context['doc_names'].append(d['name'])
        if any(k in name_lower for k in ['aadhaar', 'aadhar', 'uid']): context['has_aadhaar'] = True
        if any(k in name_lower for k in ['income', 'salary']): context['has_income_cert'] = True
        if any(k in name_lower for k in ['caste', 'community', 'obc', 'sc', 'st']): context['has_caste_cert'] = True
        if any(k in name_lower for k in ['land', 'khasra', 'khata', 'property']): context['has_land_docs'] = True
        if any(k in name_lower for k in ['bank', 'passbook', 'account']): context['has_bank_passbook'] = True
        if any(k in name_lower for k in ['ration', 'bpl', 'food']): context['has_ration_card'] = True

    return context

@app.route('/api/eligibility', methods=['POST'])
def check_eligibility():
    data    = request.get_json()
    user_id = data.get('user_id', 'default_user')
    try:
        age      = int(data.get('age', 0))
        income   = int(data.get('income', 0))
        category = (data.get('category') or 'General').strip().title()
        gender   = (data.get('gender') or '').strip().title()
    except (ValueError, TypeError):
        return jsonify({'error': 'Invalid input'}), 400

    if age <= 0:
        return jsonify({'error': 'Please enter a valid age'}), 400

    # Get user context from DB (docs + profile)
    conn = get_db()
    ctx  = get_user_context(user_id, conn)

    # If profile has state/category, use it as fallback
    if not category or category == 'General':
        profile_cat = (ctx['profile'].get('category') or 'General').strip().title()
        if profile_cat: category = profile_cat
    if not gender:
        profile_gender = (ctx['profile'].get('gender') or '').strip().title()
        if profile_gender: gender = profile_gender

    schemes = load_schemes()
    matched = []
    for scheme in schemes:
        if not (scheme['min_age'] <= age <= scheme['max_age']): continue
        if income > scheme['max_income']: continue
        if category not in [c.title() for c in scheme.get('categories', [])]: continue
        if 'gender' in scheme and gender and scheme['gender'].title() != gender: continue

        income_ratio = 1 - (income / scheme['max_income'])
        base_score   = 70 + income_ratio * 25

        # Boost match score based on uploaded documents
        required = [d.lower() for d in scheme.get('required_docs', [])]
        doc_boost = 0
        if ctx['has_aadhaar']      and any('aadhaar' in r for r in required): doc_boost += 2
        if ctx['has_income_cert']  and any('income' in r for r in required): doc_boost += 2
        if ctx['has_caste_cert']   and any('caste' in r for r in required): doc_boost += 2
        if ctx['has_land_docs']    and any('land' in r for r in required): doc_boost += 2
        if ctx['has_bank_passbook'] and any('bank' in r or 'passbook' in r for r in required): doc_boost += 1
        if ctx['has_ration_card']  and any('ration' in r for r in required): doc_boost += 2

        match = min(int(base_score + doc_boost), 98)

        # Build doc readiness info
        ready_docs   = []
        missing_docs = []
        for req_doc in scheme.get('required_docs', []):
            rd = req_doc.lower()
            have = (('aadhaar' in rd and ctx['has_aadhaar']) or
                    ('income' in rd and ctx['has_income_cert']) or
                    ('caste' in rd and ctx['has_caste_cert']) or
                    ('land' in rd and ctx['has_land_docs']) or
                    ('bank' in rd or 'passbook' in rd) and ctx['has_bank_passbook'] or
                    ('ration' in rd and ctx['has_ration_card']))
            if have: ready_docs.append(req_doc)
            else:    missing_docs.append(req_doc)

        matched.append({
            'name':              scheme['name'],
            'category':          scheme['category'],
            'benefit':           scheme['benefit'],
            'description':       scheme['description'],
            'eligibility_criteria': scheme.get('eligibility_criteria', []),
            'required_docs':     scheme.get('required_docs', []),
            'how_to_apply':      scheme.get('how_to_apply', []),
            'portal':            scheme.get('portal', ''),
            'helpline':          scheme.get('helpline', ''),
            'ready_docs':        ready_docs,
            'missing_docs':      missing_docs,
            'doc_readiness':     len(ready_docs),
            'match':             match
        })

    matched.sort(key=lambda x: x['match'], reverse=True)
    result = {'count': len(matched), 'schemes': matched,
              'context': {'docs_uploaded': len(ctx['doc_names']), 'doc_names': ctx['doc_names']}}

    conn.execute('INSERT INTO eligibility_checks (user_id,input,result,timestamp) VALUES (?,?,?,?)',
                 (user_id, json.dumps(data), json.dumps(result), now()))
    conn.commit()
    conn.close()
    return jsonify(result)

# ── Documents ─────────────────────────────────────────────────────────────────
@app.route('/api/documents', methods=['GET'])
def get_documents():
    user_id = request.args.get('user_id', 'default_user')
    conn    = get_db()
    rows    = conn.execute('SELECT * FROM documents WHERE user_id=? ORDER BY timestamp DESC', (user_id,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/documents/upload', methods=['POST'])
def upload_document():
    user_id = request.form.get('user_id', 'default_user')
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    if not allowed_file(file.filename):
        return jsonify({'error': 'File type not allowed. Use PDF, JPG, PNG'}), 400

    doc_id   = str(uuid.uuid4())
    filename = secure_filename(f"{doc_id}_{file.filename}")
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    file.save(filepath)
    size = os.path.getsize(filepath)

    conn = get_db()
    conn.execute('INSERT INTO documents (id,user_id,name,filename,size,status,timestamp) VALUES (?,?,?,?,?,?,?)',
                 (doc_id, user_id, file.filename, filename, size, 'pending', now()))
    conn.commit()
    conn.close()
    return jsonify({'id': doc_id, 'name': file.filename, 'size': f"{round(size/1024)} KB", 'status': 'pending', 'timestamp': now()})

@app.route('/api/documents/<doc_id>', methods=['DELETE'])
def delete_document(doc_id):
    conn = get_db()
    row  = conn.execute('SELECT filename FROM documents WHERE id=?', (doc_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({'error': 'Document not found'}), 404
    filepath = os.path.join(UPLOAD_FOLDER, row['filename'])
    if os.path.exists(filepath):
        os.remove(filepath)
    conn.execute('DELETE FROM documents WHERE id=?', (doc_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# ── Dashboard Stats ───────────────────────────────────────────────────────────
@app.route('/api/dashboard/stats', methods=['GET'])
def dashboard_stats():
    user_id = request.args.get('user_id', 'default_user')
    conn    = get_db()
    queries_solved    = conn.execute("SELECT COUNT(*) FROM chat_history WHERE user_id=? AND role='user'", (user_id,)).fetchone()[0]
    docs_stored       = conn.execute('SELECT COUNT(*) FROM documents WHERE user_id=?', (user_id,)).fetchone()[0]
    docs_verified     = conn.execute("SELECT COUNT(*) FROM documents WHERE user_id=? AND status='verified'", (user_id,)).fetchone()[0]
    eligibility_checks = conn.execute('SELECT COUNT(*) FROM eligibility_checks WHERE user_id=?', (user_id,)).fetchone()[0]
    last_check        = conn.execute('SELECT result FROM eligibility_checks WHERE user_id=? ORDER BY id DESC LIMIT 1', (user_id,)).fetchone()
    schemes_matched   = json.loads(last_check['result'])['count'] if last_check else 0
    weekly = []
    for i in range(6, -1, -1):
        day   = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        count = conn.execute("SELECT COUNT(*) FROM chat_history WHERE user_id=? AND role='user' AND timestamp LIKE ?", (user_id, f'{day}%')).fetchone()[0]
        weekly.append(count)
    conn.close()
    return jsonify({'queries_solved': queries_solved, 'docs_stored': docs_stored, 'docs_verified': docs_verified,
                    'schemes_matched': schemes_matched, 'eligibility_checks': eligibility_checks, 'weekly_activity': weekly})

# ── Schemes ───────────────────────────────────────────────────────────────────
@app.route('/api/schemes', methods=['GET'])
def get_schemes():
    category = request.args.get('category')
    schemes  = load_schemes()
    if category:
        schemes = [s for s in schemes if s['category'] == category]
    return jsonify(schemes)

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'CivicAI Backend', 'schemes': len(load_schemes())})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
