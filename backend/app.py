from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import json
import os
import uuid
from datetime import datetime, timedelta
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash

# Auto-load .env if python-dotenv is installed
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # dotenv optional — env vars can be set directly

from supabase import create_client, Client
from nlp_engine import get_response, get_response_with_docs

app = Flask(__name__)
CORS(app)

# ── Supabase config ───────────────────────────────────────────────────────────
SUPABASE_URL = "https://ujlcrfobmdjrwldijhzl.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVqbGNyZm9ibWRqcndsZGlqaHpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4MDMxMzksImV4cCI6MjEwMzM3OTEzOX0.AEiK7OpT8ObAxE-Uf_f8UKVFeyPzzgd8LRzg0zBRUv8"
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR      = os.path.dirname(__file__)
SCHEMES_PATH  = os.path.join(BASE_DIR, 'data', 'schemes.json')
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'data', 'uploads')
ALLOWED_EXT   = {'pdf', 'jpg', 'jpeg', 'png'}

FINANCIAL_EDU_CATEGORIES = {
    'education', 'employment', 'pension', 'insurance', 'agriculture', 'welfare'
}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)


def load_schemes():
    with open(SCHEMES_PATH, encoding='utf-8') as f:
        return json.load(f)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXT

def now():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')

def hash_password(password: str) -> str:
    return generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)

def verify_password(stored_hash: str, password: str) -> bool:
    return check_password_hash(stored_hash, password)


# ── Document text extraction ──────────────────────────────────────────────────
def extract_text_from_file(filepath: str) -> str:
    """Extract text from PDF or image file."""
    ext = filepath.rsplit('.', 1)[-1].lower()
    text = ''

    if ext == 'pdf':
        try:
            from PyPDF2 import PdfReader
            reader = PdfReader(filepath)
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + '\n'
        except Exception as e:
            print(f"[PDF extract error] {e}")

    elif ext in ('jpg', 'jpeg', 'png'):
        # Try pytesseract OCR first; fall back to Gemini vision if available
        try:
            import pytesseract
            from PIL import Image as PILImage
            img  = PILImage.open(filepath)
            text = pytesseract.image_to_string(img, lang='eng+hin+tel+kan')
        except Exception as ocr_err:
            print(f"[OCR fallback — trying Gemini vision] {ocr_err}")
            try:
                import google.generativeai as genai_vision
                import PIL.Image
                img_pil  = PIL.Image.open(filepath)
                model    = genai_vision.GenerativeModel('gemini-2.0-flash')
                response = model.generate_content([
                    "Extract all text from this document image. Return only the text, no commentary.",
                    img_pil
                ])
                text = response.text.strip()
            except Exception as e2:
                print(f"[Gemini vision error] {e2}")
                text = f"[Image document: {os.path.basename(filepath)}]"

    return text.strip()


def get_user_documents_text(user_id: str) -> str:
    """Get all document names + extracted text for a user."""
    docs = supabase.table('documents').select('name,filename').eq('user_id', user_id).execute()
    if not docs.data:
        return ''

    doc_context_parts = []
    for doc in docs.data:
        filename = doc.get('filename', '')
        doc_name = doc.get('name', '')
        filepath = os.path.join(UPLOAD_FOLDER, filename)

        text = ''
        if os.path.exists(filepath):
            text = extract_text_from_file(filepath)

        if text:
            doc_context_parts.append(f"Document: {doc_name}\nContent:\n{text[:2000]}")
        else:
            doc_context_parts.append(f"Document uploaded: {doc_name}")

    return '\n\n---\n\n'.join(doc_context_parts)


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
    if len(password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

    existing = supabase.table('users').select('id').eq('email', email).execute()
    if existing.data:
        return jsonify({'success': False, 'error': 'An account with this email already exists'}), 409

    user_id = str(uuid.uuid4())
    supabase.table('users').insert({
        'id': user_id, 'name': name, 'email': email,
        'password': hash_password(password),
        'phone': phone, 'state': state, 'category': category,
        'dob': dob, 'created_at': now()
    }).execute()

    return jsonify({'success': True, 'user_id': user_id, 'name': name, 'email': email})


@app.route('/api/auth/login', methods=['POST'])
def login():
    data     = request.get_json()
    email    = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()

    if not email or not password:
        return jsonify({'success': False, 'error': 'Email and password are required'}), 400

    result = supabase.table('users').select('*').eq('email', email).execute()
    if not result.data:
        return jsonify({'success': False, 'error': 'No account found with this email'}), 401

    user = result.data[0]
    if not verify_password(user['password'], password):
        return jsonify({'success': False, 'error': 'Incorrect password'}), 401

    return jsonify({
        'success': True, 'user_id': user['id'], 'name': user['name'],
        'email': user['email'], 'phone': user['phone'], 'state': user['state'],
        'category': user['category'], 'dob': user['dob'], 'created_at': user['created_at']
    })


@app.route('/api/auth/profile', methods=['GET'])
def get_profile():
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    result = supabase.table('users').select('*').eq('id', user_id).execute()
    if not result.data:
        return jsonify({'error': 'User not found'}), 404
    user = result.data[0]
    return jsonify({
        'user_id': user['id'], 'name': user['name'], 'email': user['email'],
        'phone': user['phone'], 'state': user['state'], 'category': user['category'],
        'dob': user['dob'], 'created_at': user['created_at']
    })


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

    supabase.table('users').update({
        'name': name, 'phone': phone, 'state': state,
        'category': category, 'dob': dob
    }).eq('id', user_id).execute()

    result = supabase.table('users').select('*').eq('id', user_id).execute()
    if not result.data:
        return jsonify({'error': 'User not found'}), 404
    user = result.data[0]
    return jsonify({
        'success': True, 'user_id': user['id'], 'name': user['name'],
        'email': user['email'], 'phone': user['phone'], 'state': user['state'],
        'category': user['category'], 'dob': user['dob'], 'created_at': user['created_at']
    })


@app.route('/api/auth/forgot-password', methods=['POST'])
def forgot_password():
    """Generate a 6-digit OTP and store it with a 15-minute expiry."""
    data  = request.get_json()
    email = (data.get('email') or '').strip().lower()
    if not email:
        return jsonify({'error': 'Email is required'}), 400

    result = supabase.table('users').select('id,name').eq('email', email).execute()
    if not result.data:
        # Return success anyway to avoid email enumeration
        return jsonify({'success': True, 'message': 'If this email is registered, an OTP has been generated.'})

    user    = result.data[0]
    user_id = user['id']
    otp     = str(uuid.uuid4().int)[:6]   # 6-digit numeric OTP
    expiry  = (datetime.now() + timedelta(minutes=15)).strftime('%Y-%m-%d %H:%M:%S')

    # Invalidate any existing tokens for this user
    supabase.table('password_reset_tokens').delete().eq('user_id', user_id).execute()

    supabase.table('password_reset_tokens').insert({
        'id':         str(uuid.uuid4()),
        'user_id':    user_id,
        'email':      email,
        'otp':        otp,
        'expires_at': expiry,
        'used':       False
    }).execute()

    # In production this OTP would be emailed. For this demo we return it directly.
    return jsonify({'success': True, 'otp': otp, 'name': user['name'],
                    'message': f'OTP generated for {email}. Valid for 15 minutes.'})


@app.route('/api/auth/reset-password', methods=['POST'])
def reset_password():
    """Validate OTP and set a new password."""
    data         = request.get_json()
    email        = (data.get('email') or '').strip().lower()
    otp          = (data.get('otp') or '').strip()
    new_password = (data.get('new_password') or '').strip()

    if not email or not otp or not new_password:
        return jsonify({'error': 'Email, OTP and new password are required'}), 400
    if len(new_password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400

    token_row = supabase.table('password_reset_tokens') \
        .select('*').eq('email', email).eq('otp', otp).execute()

    if not token_row.data:
        return jsonify({'error': 'Invalid OTP. Please request a new one.'}), 400

    token = token_row.data[0]

    if token.get('used'):
        return jsonify({'error': 'This OTP has already been used.'}), 400

    expiry = datetime.strptime(token['expires_at'], '%Y-%m-%d %H:%M:%S')
    if datetime.now() > expiry:
        return jsonify({'error': 'OTP has expired. Please request a new one.'}), 400

    # Update password
    supabase.table('users').update({
        'password': hash_password(new_password)
    }).eq('id', token['user_id']).execute()

    # Mark token as used
    supabase.table('password_reset_tokens').update({'used': True}).eq('id', token['id']).execute()

    return jsonify({'success': True, 'message': 'Password reset successfully. You can now sign in.'})


@app.route('/api/auth/change_password', methods=['POST'])
def change_password():
    data         = request.get_json()
    user_id      = (data.get('user_id') or '').strip()
    old_password = (data.get('old_password') or '').strip()
    new_password = (data.get('new_password') or '').strip()

    if not user_id or not old_password or not new_password:
        return jsonify({'error': 'user_id, old_password and new_password are required'}), 400
    if len(new_password) < 6:
        return jsonify({'error': 'New password must be at least 6 characters'}), 400

    result = supabase.table('users').select('password').eq('id', user_id).execute()
    if not result.data:
        return jsonify({'error': 'User not found'}), 404
    if not verify_password(result.data[0]['password'], old_password):
        return jsonify({'error': 'Current password is incorrect'}), 401

    supabase.table('users').update({'password': hash_password(new_password)}).eq('id', user_id).execute()
    return jsonify({'success': True})


# ── Chat ──────────────────────────────────────────────────────────────────────
@app.route('/api/chat', methods=['POST'])
def chat():
    data    = request.get_json()
    message = data.get('message', '').strip()
    user_id = data.get('user_id', 'default_user')
    lang    = data.get('lang', 'en')

    if not message:
        return jsonify({'error': 'Empty message'}), 400

    # Get user's uploaded documents as context
    doc_text = get_user_documents_text(user_id)

    # Get user profile as context
    profile_ctx = ''
    pr = supabase.table('users').select('name,category,state,dob').eq('id', user_id).execute()
    if pr.data:
        u = pr.data[0]
        profile_ctx = f"User profile: Name={u.get('name','')}, Category={u.get('category','')}, State={u.get('state','')}, DOB={u.get('dob','')}"

    # Send to Gemini with document context
    response = get_response_with_docs(
        message=message,
        lang=lang,
        doc_text=doc_text,
        profile_context=profile_ctx
    )

    supabase.table('chat_history').insert([
        {'user_id': user_id, 'role': 'user',  'message': message,  'timestamp': now()},
        {'user_id': user_id, 'role': 'ai',    'message': response, 'timestamp': now()}
    ]).execute()

    return jsonify({'response': response})


@app.route('/api/chat/history', methods=['GET'])
def chat_history():
    user_id = request.args.get('user_id', 'default_user')
    result  = supabase.table('chat_history').select('role,message,timestamp') \
                .eq('user_id', user_id).order('id', desc=True).limit(50).execute()
    return jsonify(list(reversed(result.data)))


# ── Scheme Apply Guide (Gemini-powered) ───────────────────────────────────────
@app.route('/api/scheme/apply-guide', methods=['POST'])
def scheme_apply_guide():
    """Generate a detailed, personalized how-to-apply guide using Gemini."""
    data        = request.get_json()
    scheme_name = data.get('scheme_name', '')
    user_id     = data.get('user_id', 'default_user')
    lang        = data.get('lang', 'en')

    if not scheme_name:
        return jsonify({'error': 'scheme_name required'}), 400

    # Get user context
    doc_text    = get_user_documents_text(user_id)
    profile_ctx = ''
    pr = supabase.table('users').select('name,category,state,dob').eq('id', user_id).execute()
    if pr.data:
        u = pr.data[0]
        profile_ctx = f"Name={u.get('name','')}, Category={u.get('category','')}, State={u.get('state','')}, DOB={u.get('dob','')}"

    # Load scheme details from JSON
    schemes = load_schemes()
    scheme  = next((s for s in schemes if s['name'] == scheme_name), None)
    scheme_details = json.dumps(scheme, ensure_ascii=False) if scheme else scheme_name

    from nlp_engine import get_apply_guide
    guide = get_apply_guide(
        scheme_name=scheme_name,
        scheme_details=scheme_details,
        profile_context=profile_ctx,
        doc_text=doc_text,
        lang=lang
    )

    return jsonify({'guide': guide})


# ── Eligibility ───────────────────────────────────────────────────────────────
def get_user_context(user_id):
    context = {
        'has_aadhaar': False, 'has_income_cert': False, 'has_caste_cert': False,
        'has_land_docs': False, 'has_bank_passbook': False, 'has_ration_card': False,
        'doc_names': [], 'profile': {}
    }
    pr = supabase.table('users').select('*').eq('id', user_id).execute()
    if pr.data:
        context['profile'] = pr.data[0]

    docs = supabase.table('documents').select('name').eq('user_id', user_id).execute()
    for d in (docs.data or []):
        name_lower = d['name'].lower()
        context['doc_names'].append(d['name'])
        if any(k in name_lower for k in ['aadhaar', 'aadhar', 'uid']):              context['has_aadhaar']       = True
        if any(k in name_lower for k in ['income', 'salary']):                      context['has_income_cert']   = True
        if any(k in name_lower for k in ['caste', 'community', 'obc', 'sc', 'st']): context['has_caste_cert']   = True
        if any(k in name_lower for k in ['land', 'khasra', 'khata']):               context['has_land_docs']     = True
        if any(k in name_lower for k in ['bank', 'passbook', 'account']):           context['has_bank_passbook'] = True
        if any(k in name_lower for k in ['ration', 'bpl', 'food']):                 context['has_ration_card']   = True
    return context


@app.route('/api/eligibility', methods=['POST'])
def check_eligibility():
    data         = request.get_json()
    user_id      = data.get('user_id', 'default_user')
    scheme_focus = data.get('scheme_focus', '')

    try:
        age      = int(data.get('age', 0))
        income   = int(data.get('income', 0))
        category = (data.get('category') or 'General').strip().title()
        gender   = (data.get('gender') or '').strip().title()
    except (ValueError, TypeError):
        return jsonify({'error': 'Invalid input'}), 400

    if age <= 0:
        return jsonify({'error': 'Please enter a valid age'}), 400

    ctx = get_user_context(user_id)

    if not category or category == 'General':
        profile_cat = (ctx['profile'].get('category') or 'General').strip().title()
        if profile_cat: category = profile_cat
    if not gender:
        profile_gender = (ctx['profile'].get('gender') or '').strip().title()
        if profile_gender: gender = profile_gender

    schemes = load_schemes()
    if scheme_focus == 'financial_education':
        schemes = [s for s in schemes if s.get('category', '') in FINANCIAL_EDU_CATEGORIES]

    matched = []
    for scheme in schemes:
        if not (scheme['min_age'] <= age <= scheme['max_age']): continue
        if income > scheme['max_income']: continue
        if category not in [c.title() for c in scheme.get('categories', [])]: continue
        if 'gender' in scheme and gender and scheme['gender'].title() != gender: continue

        income_ratio = 1 - (income / max(scheme['max_income'], 1))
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
            have = (('aadhaar'  in rd and ctx['has_aadhaar'])      or
                    ('income'   in rd and ctx['has_income_cert'])   or
                    ('caste'    in rd and ctx['has_caste_cert'])    or
                    ('land'     in rd and ctx['has_land_docs'])     or
                    (('bank' in rd or 'passbook' in rd) and ctx['has_bank_passbook']) or
                    ('ration'   in rd and ctx['has_ration_card']))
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
    result = {
        'count': len(matched), 'schemes': matched,
        'context': {'docs_uploaded': len(ctx['doc_names']), 'doc_names': ctx['doc_names']}
    }

    supabase.table('eligibility_checks').insert({
        'user_id': user_id, 'input': json.dumps(data),
        'result': json.dumps(result), 'timestamp': now()
    }).execute()

    return jsonify(result)


# ── Documents ─────────────────────────────────────────────────────────────────
@app.route('/api/documents', methods=['GET'])
def get_documents():
    user_id = request.args.get('user_id', 'default_user')
    result  = supabase.table('documents').select('*').eq('user_id', user_id) \
                .order('timestamp', desc=True).execute()
    return jsonify(result.data or [])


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
    ts   = now()

    # Extract and store text for chatbot context
    extracted_text = extract_text_from_file(filepath)

    supabase.table('documents').insert({
        'id': doc_id, 'user_id': user_id, 'name': file.filename,
        'filename': filename, 'size': size, 'status': 'pending',
        'timestamp': ts,
        'extracted_text': extracted_text[:5000] if extracted_text else ''
    }).execute()

    return jsonify({
        'id': doc_id, 'name': file.filename,
        'size': f"{round(size/1024)} KB", 'status': 'pending', 'timestamp': ts,
        'has_text': bool(extracted_text)
    })


@app.route('/api/documents/<doc_id>', methods=['DELETE'])
def delete_document(doc_id):
    result = supabase.table('documents').select('filename').eq('id', doc_id).execute()
    if not result.data:
        return jsonify({'error': 'Document not found'}), 404
    filepath = os.path.join(UPLOAD_FOLDER, result.data[0]['filename'])
    if os.path.exists(filepath):
        os.remove(filepath)
    supabase.table('documents').delete().eq('id', doc_id).execute()
    return jsonify({'success': True})


# ── Dashboard Stats ───────────────────────────────────────────────────────────
@app.route('/api/dashboard/stats', methods=['GET'])
def dashboard_stats():
    user_id = request.args.get('user_id', 'default_user')

    chat_rows = supabase.table('chat_history').select('role,timestamp') \
                    .eq('user_id', user_id).execute().data or []
    queries_solved = sum(1 for r in chat_rows if r['role'] == 'user')

    docs = supabase.table('documents').select('status').eq('user_id', user_id).execute().data or []
    docs_stored   = len(docs)
    docs_verified = sum(1 for d in docs if d['status'] == 'verified')

    elig_rows = supabase.table('eligibility_checks').select('result') \
                    .eq('user_id', user_id).order('id', desc=True).execute().data or []
    eligibility_checks = len(elig_rows)
    schemes_matched    = json.loads(elig_rows[0]['result'])['count'] if elig_rows else 0

    weekly = []
    for i in range(6, -1, -1):
        day   = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        count = sum(1 for r in chat_rows if r['role'] == 'user' and r['timestamp'].startswith(day))
        weekly.append(count)

    return jsonify({
        'queries_solved': queries_solved, 'docs_stored': docs_stored,
        'docs_verified': docs_verified, 'schemes_matched': schemes_matched,
        'eligibility_checks': eligibility_checks, 'weekly_activity': weekly
    })


# ── Schemes ───────────────────────────────────────────────────────────────────
@app.route('/api/schemes', methods=['GET'])
def get_schemes():
    category = request.args.get('category')
    focus    = request.args.get('focus')
    search   = request.args.get('search', '').lower().strip()
    schemes  = load_schemes()
    if category:
        schemes = [s for s in schemes if s['category'] == category]
    if focus == 'financial_education':
        schemes = [s for s in schemes if s.get('category', '') in FINANCIAL_EDU_CATEGORIES]
    if search:
        schemes = [s for s in schemes if
                   search in s['name'].lower() or
                   search in s.get('description', '').lower() or
                   search in s.get('benefit', '').lower() or
                   search in s.get('category', '').lower()]
    return jsonify(schemes)


@app.route('/api/scheme/compare', methods=['POST'])
def compare_schemes():
    """Compare multiple schemes using Gemini."""
    data         = request.get_json()
    scheme_names = data.get('scheme_names', [])
    lang         = data.get('lang', 'en')

    if not scheme_names or len(scheme_names) < 2:
        return jsonify({'error': 'Provide at least 2 scheme names to compare'}), 400

    from nlp_engine import get_scheme_comparison
    comparison = get_scheme_comparison(scheme_names, lang)
    return jsonify({'comparison': comparison})


@app.route('/api/scheme/details/<path:scheme_name>', methods=['GET'])
def get_scheme_details(scheme_name):
    """Get full details of a single scheme by name."""
    schemes = load_schemes()
    scheme  = next((s for s in schemes if s['name'].lower() == scheme_name.lower()), None)
    if not scheme:
        # Try partial match
        scheme = next((s for s in schemes if scheme_name.lower() in s['name'].lower()), None)
    if not scheme:
        return jsonify({'error': 'Scheme not found'}), 404
    return jsonify(scheme)


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'CivicAI Backend (Supabase)', 'schemes': len(load_schemes())})


# ── Admin ─────────────────────────────────────────────────────────────────────
_ADMIN_RAW_PASSWORD = "civicai2026"
_ADMIN_RAW_USERNAME = "admin"
_ADMIN_PW_HASH      = generate_password_hash(_ADMIN_RAW_PASSWORD, method='pbkdf2:sha256', salt_length=16)
ADMIN_SECRET        = "civicai_admin_2026"

def verify_admin(req):
    return req.headers.get('X-Admin-Token', '') == ADMIN_SECRET

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    data     = request.get_json()
    username = (data.get('username') or '').strip()
    password = (data.get('password') or '').strip()
    if username == _ADMIN_RAW_USERNAME and check_password_hash(_ADMIN_PW_HASH, password):
        return jsonify({'success': True, 'token': ADMIN_SECRET})
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@app.route('/api/admin/stats', methods=['GET'])
def admin_stats():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    users = supabase.table('users').select('id', count='exact').execute()
    chats = supabase.table('chat_history').select('id', count='exact').execute()
    docs  = supabase.table('documents').select('id', count='exact').execute()
    elig  = supabase.table('eligibility_checks').select('id', count='exact').execute()
    return jsonify({'total_users': users.count or 0, 'total_chats': chats.count or 0,
                    'total_docs': docs.count or 0, 'total_elig': elig.count or 0})

@app.route('/api/admin/users', methods=['GET'])
def admin_users():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    result = supabase.table('users').select('id,name,email,phone,state,category,dob,created_at') \
                .order('created_at', desc=True).execute()
    return jsonify(result.data or [])

@app.route('/api/admin/users/<user_id>', methods=['DELETE'])
def admin_delete_user(user_id):
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    supabase.table('chat_history').delete().eq('user_id', user_id).execute()
    supabase.table('eligibility_checks').delete().eq('user_id', user_id).execute()
    supabase.table('documents').delete().eq('user_id', user_id).execute()
    supabase.table('users').delete().eq('id', user_id).execute()
    return jsonify({'success': True})

@app.route('/api/admin/chats', methods=['GET'])
def admin_chats():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    user_id = request.args.get('user_id')
    q = supabase.table('chat_history').select('id,user_id,role,message,timestamp').order('id', desc=True).limit(200)
    if user_id: q = q.eq('user_id', user_id)
    return jsonify(q.execute().data or [])

@app.route('/api/admin/documents', methods=['GET'])
def admin_documents():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    result = supabase.table('documents').select('*').order('timestamp', desc=True).execute()
    return jsonify(result.data or [])

@app.route('/api/admin/documents/<doc_id>/verify', methods=['PUT'])
def admin_verify_document(doc_id):
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    supabase.table('documents').update({'status': 'verified'}).eq('id', doc_id).execute()
    return jsonify({'success': True})

@app.route('/api/admin/eligibility', methods=['GET'])
def admin_eligibility():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401
    result = supabase.table('eligibility_checks').select('id,user_id,input,timestamp') \
                .order('id', desc=True).limit(100).execute()
    rows = []
    for r in (result.data or []):
        inp = json.loads(r['input']) if r['input'] else {}
        rows.append({'id': r['id'], 'user_id': r['user_id'], 'timestamp': r['timestamp'],
                     'age': inp.get('age'), 'income': inp.get('income'),
                     'category': inp.get('category'), 'state': inp.get('state')})
    return jsonify(rows)


# ── Document View (serve file for preview) ───────────────────────────────────
@app.route('/api/documents/<doc_id>/view', methods=['GET'])
def view_document(doc_id):
    result = supabase.table('documents').select('filename,name').eq('id', doc_id).execute()
    if not result.data:
        return jsonify({'error': 'Document not found'}), 404
    filepath = os.path.join(UPLOAD_FOLDER, result.data[0]['filename'])
    if not os.path.exists(filepath):
        return jsonify({'error': 'File not found on disk'}), 404
    return send_file(filepath, as_attachment=False)


# ── Saved / Bookmarked Schemes ───────────────────────────────────────────────
@app.route('/api/saved-schemes', methods=['GET'])
def get_saved_schemes():
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    result = supabase.table('saved_schemes').select('*') \
                .eq('user_id', user_id).order('saved_at', desc=True).execute()
    return jsonify(result.data or [])


@app.route('/api/saved-schemes', methods=['POST'])
def save_scheme():
    data    = request.get_json()
    user_id = (data.get('user_id') or '').strip()
    scheme  = data.get('scheme', {})
    if not user_id or not scheme:
        return jsonify({'error': 'user_id and scheme required'}), 400

    # Check if already saved
    existing = supabase.table('saved_schemes') \
                  .select('id').eq('user_id', user_id) \
                  .eq('scheme_name', scheme.get('name', '')).execute()
    if existing.data:
        return jsonify({'success': True, 'already_saved': True})

    supabase.table('saved_schemes').insert({
        'id':          str(uuid.uuid4()),
        'user_id':     user_id,
        'scheme_name': scheme.get('name', ''),
        'scheme_data': json.dumps(scheme),
        'saved_at':    now()
    }).execute()
    return jsonify({'success': True, 'already_saved': False})


@app.route('/api/saved-schemes/<scheme_name>', methods=['DELETE'])
def unsave_scheme(scheme_name):
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    supabase.table('saved_schemes') \
        .delete().eq('user_id', user_id).eq('scheme_name', scheme_name).execute()
    return jsonify({'success': True})


# ── Notifications ─────────────────────────────────────────────────────────────
SCHEME_DEADLINES = [
    {'scheme': 'National Scholarship Portal (NSP)',      'deadline': 'October 31', 'days_before': 30, 'msg': 'NSP scholarship applications close October 31. Apply now at scholarships.gov.in'},
    {'scheme': 'PM Scholarship Scheme (PMSS)',           'deadline': 'November 15', 'days_before': 30, 'msg': 'PMSS scholarship window opens. Apply at ksb.gov.in before November 15'},
    {'scheme': 'PM Fasal Bima Yojana',                   'deadline': 'Kharif Season', 'days_before': 15, 'msg': 'Enroll in PM Fasal Bima Yojana before the Kharif season deadline'},
    {'scheme': 'Atal Pension Yojana',                    'deadline': 'Year-round', 'days_before': 0,  'msg': 'Atal Pension Yojana — enroll any time before age 40 at your bank'},
    {'scheme': 'PM Mudra Yojana',                        'deadline': 'Year-round', 'days_before': 0,  'msg': 'PM Mudra Yojana loans are available year-round. Visit any bank or mudra.org.in'},
]

@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400

    # Fetch stored notifications for this user
    result = supabase.table('notifications').select('*') \
                .eq('user_id', user_id).order('created_at', desc=True).limit(20).execute()
    notifs = result.data or []

    # Auto-generate system notifications if none exist yet
    if not notifs:
        system_notifs = [
            {'id': str(uuid.uuid4()), 'user_id': user_id, 'type': 'deadline',
             'title': 'NSP Scholarship Deadline',
             'message': 'NSP scholarship applications close October 31. Apply at scholarships.gov.in',
             'read': False, 'created_at': now()},
            {'id': str(uuid.uuid4()), 'user_id': user_id, 'type': 'tip',
             'title': 'Complete Your Profile',
             'message': 'Add your date of birth and state to get more accurate scheme recommendations.',
             'read': False, 'created_at': now()},
            {'id': str(uuid.uuid4()), 'user_id': user_id, 'type': 'tip',
             'title': 'Upload Documents',
             'message': 'Upload Aadhaar, income certificate and bank passbook to boost your eligibility score.',
             'read': False, 'created_at': now()},
            {'id': str(uuid.uuid4()), 'user_id': user_id, 'type': 'scheme',
             'title': 'New Scheme Available',
             'message': 'PM SVANidhi Street Vendor Loan offers up to ₹50,000. Check if you qualify.',
             'read': False, 'created_at': now()},
        ]
        supabase.table('notifications').insert(system_notifs).execute()
        notifs = system_notifs

    return jsonify(notifs)


@app.route('/api/notifications/<notif_id>/read', methods=['PUT'])
def mark_notification_read(notif_id):
    supabase.table('notifications').update({'read': True}).eq('id', notif_id).execute()
    return jsonify({'success': True})


@app.route('/api/notifications/read-all', methods=['PUT'])
def mark_all_notifications_read():
    user_id = request.args.get('user_id', '')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    supabase.table('notifications').update({'read': True}).eq('user_id', user_id).execute()
    return jsonify({'success': True})


# ── Admin analytics ───────────────────────────────────────────────────────────
@app.route('/api/admin/analytics', methods=['GET'])
def admin_analytics():
    if not verify_admin(request): return jsonify({'error': 'Unauthorized'}), 401

    # User registrations over last 7 days
    users_all = supabase.table('users').select('created_at').execute().data or []
    daily_regs = []
    for i in range(6, -1, -1):
        day   = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        count = sum(1 for u in users_all if (u.get('created_at') or '').startswith(day))
        daily_regs.append({'day': day, 'count': count})

    # Top categories among users
    users_with_cat = supabase.table('users').select('category').execute().data or []
    cat_counts = {}
    for u in users_with_cat:
        c = u.get('category', 'General') or 'General'
        cat_counts[c] = cat_counts.get(c, 0) + 1

    # Top states
    users_with_state = supabase.table('users').select('state').execute().data or []
    state_counts = {}
    for u in users_with_state:
        s = u.get('state', '') or 'Unknown'
        if s: state_counts[s] = state_counts.get(s, 0) + 1
    top_states = sorted(state_counts.items(), key=lambda x: x[1], reverse=True)[:5]

    # Chat volume over last 7 days
    chats_all = supabase.table('chat_history').select('timestamp,role').execute().data or []
    daily_chats = []
    for i in range(6, -1, -1):
        day   = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        count = sum(1 for c in chats_all if c.get('role') == 'user' and (c.get('timestamp') or '').startswith(day))
        daily_chats.append({'day': day, 'count': count})

    return jsonify({
        'daily_registrations': daily_regs,
        'category_distribution': cat_counts,
        'top_states': [{'state': s, 'count': c} for s, c in top_states],
        'daily_chats': daily_chats,
    })


if __name__ == '__main__':
    app.run(debug=True, port=5000)
