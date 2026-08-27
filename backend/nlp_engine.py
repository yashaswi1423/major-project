import re
import os

# Try to use NLTK if available, fall back to basic keyword matching
try:
    import nltk
    from nltk.stem import PorterStemmer
    from nltk.tokenize import word_tokenize

    # Download required NLTK data silently
    _nltk_data = os.path.join(os.path.expanduser('~'), 'nltk_data')
    for pkg in ['punkt', 'punkt_tab', 'stopwords']:
        try:
            nltk.download(pkg, quiet=True)
        except Exception:
            pass

    from nltk.corpus import stopwords
    STOP_WORDS = set(stopwords.words('english'))
    stemmer    = PorterStemmer()
    NLTK_AVAILABLE = True
except Exception:
    NLTK_AVAILABLE = False
    STOP_WORDS = set()
    stemmer    = None

# ── Intent definitions ────────────────────────────────────────────────────────
INTENTS = {
    'greeting':    ['hello', 'hi', 'hey', 'good', 'morning', 'evening', 'namaste', 'greet'],
    'eligibility': ['eligibl', 'qualifi', 'can', 'am', 'check', 'fit', 'entitl', 'who'],
    'documents':   ['document', 'doc', 'paper', 'certif', 'requir', 'need', 'proof', 'id'],
    'scheme_info': ['scheme', 'yojana', 'program', 'benefit', 'subsidi', 'welfare', 'govern'],
    'application': ['appli', 'applic', 'how', 'process', 'regist', 'enrol', 'step', 'procedur'],
    'status':      ['status', 'track', 'progress', 'approv', 'pend', 'reject'],
    'contact':     ['contact', 'helpline', 'number', 'call', 'office', 'address', 'toll'],
}

# ── Scheme-specific knowledge base ───────────────────────────────────────────
# Each entry: list of trigger keywords -> response
SCHEME_KB_LIST = [
    {
        'keywords': ['pan card', 'pan number', 'permanent account', 'apply for pan', 'get pan'],
        'response': (
            "To apply for a PAN Card:\n"
            "1. Visit onlineservices.nsdl.com or utiitsl.com\n"
            "2. Fill Form 49A (Indian citizens) or 49AA (foreigners)\n"
            "3. Required documents:\n"
            "   \u2022 Aadhaar Card (identity + address proof)\n"
            "   \u2022 Date of birth proof (birth certificate / 10th marksheet)\n"
            "   \u2022 Passport-size photograph\n"
            "4. Fee: \u20b993 (physical) or \u20b966 (e-PAN)\n"
            "5. PAN delivered within 15 working days\n"
            "Helpline: 020-27218080"
        )
    },
    {
        'keywords': ['aadhaar', 'aadhar', 'uid', 'unique identification', 'enrol aadhaar', 'update aadhaar'],
        'response': (
            "Aadhaar Card services:\n"
            "\u2022 New enrolment: Visit nearest Aadhaar Seva Kendra (free)\n"
            "\u2022 Update name/address/DOB: myaadhaar.uidai.gov.in\n"
            "\u2022 Download e-Aadhaar: uidai.gov.in\n"
            "\u2022 Required for enrolment: Birth certificate, address proof, photo\n"
            "\u2022 Helpline: 1947 (toll-free)\n"
            "Aadhaar is mandatory for most government schemes and DBT benefits."
        )
    },
    {
        'keywords': ['driving licence', 'driving license', 'dl apply', 'learner licence', 'driving'],
        'response': (
            "To apply for a Driving Licence:\n"
            "1. Apply online at parivahan.gov.in\n"
            "2. First get Learner's Licence (LL):\n"
            "   \u2022 Age: 16+ (gearless), 18+ (geared)\n"
            "   \u2022 Docs: Aadhaar, address proof, age proof, photo\n"
            "   \u2022 Pass online theory test\n"
            "3. After 30 days, apply for Permanent DL\n"
            "4. Appear for driving test at RTO\n"
            "Fee: \u20b9200-500 depending on vehicle type"
        )
    },
    {
        'keywords': ['voter id', 'voter card', 'epic', 'election card', 'voter registration', 'vote'],
        'response': (
            "To apply for Voter ID (EPIC):\n"
            "1. Visit voterportal.eci.gov.in or use Voter Helpline App\n"
            "2. Fill Form 6 (new registration)\n"
            "3. Required documents:\n"
            "   \u2022 Age proof (Aadhaar / birth certificate / 10th marksheet)\n"
            "   \u2022 Address proof (Aadhaar / utility bill)\n"
            "   \u2022 Passport-size photograph\n"
            "4. Eligibility: Indian citizen, 18+ years\n"
            "Helpline: 1950 (Election Commission)"
        )
    },
    {
        'keywords': ['income certificate', 'income proof', 'salary certificate'],
        'response': (
            "To get an Income Certificate:\n"
            "1. Apply at your Tehsil / SDM office or state portal\n"
            "2. Required documents:\n"
            "   \u2022 Aadhaar Card\n"
            "   \u2022 Salary slip / employer letter (for salaried)\n"
            "   \u2022 Self-declaration for non-salaried\n"
            "   \u2022 Ration card / residence proof\n"
            "3. Fee: Usually free or nominal (\u20b910-50)\n"
            "4. Issued within 7-15 working days\n"
            "Income certificate is required for most welfare schemes."
        )
    },
    {
        'keywords': ['caste certificate', 'obc certificate', 'sc certificate', 'st certificate', 'community certificate'],
        'response': (
            "To get a Caste/Community Certificate:\n"
            "1. Apply at Tehsil / SDM office or state e-district portal\n"
            "2. Required documents:\n"
            "   \u2022 Aadhaar Card\n"
            "   \u2022 Father's caste certificate or school records\n"
            "   \u2022 Ration card\n"
            "   \u2022 Residence proof\n"
            "3. Issued within 15-30 days after verification\n"
            "Required for OBC/SC/ST reservations and scheme benefits."
        )
    },
    {
        'keywords': ['birth certificate', 'birth registration'],
        'response': (
            "To get a Birth Certificate:\n"
            "1. Register birth within 21 days at local municipal office / gram panchayat\n"
            "2. For delayed registration: Apply at Sub-Divisional Magistrate office\n"
            "3. Required documents:\n"
            "   \u2022 Hospital discharge slip\n"
            "   \u2022 Parents' Aadhaar\n"
            "   \u2022 Marriage certificate of parents\n"
            "4. Apply online at crsorgi.gov.in\n"
            "Birth certificate is mandatory for school admission, passport, and Aadhaar."
        )
    },
    {
        'keywords': ['awas', 'housing scheme', 'pm awas', 'pmay', 'house subsidy'],
        'response': (
            "PM Awas Yojana provides housing subsidies:\n"
            "\u2022 Urban (PMAY-U): Up to \u20b92.5 lakh subsidy, income below \u20b96 lakh\n"
            "\u2022 Rural (PMAY-G): Up to \u20b91.2 lakh grant for kutcha house dwellers\n"
            "Eligibility: No pucca house, valid Aadhaar, bank account\n"
            "Required docs: Aadhaar, income certificate, bank passbook, land documents\n"
            "Apply at: pmaymis.gov.in (urban) | pmayg.nic.in (rural)"
        )
    },
    {
        'keywords': ['mudra', 'mudra loan', 'small business loan', 'startup loan'],
        'response': (
            "PM Mudra Yojana offers collateral-free business loans:\n"
            "\u2022 Shishu: Up to \u20b950,000 (new businesses)\n"
            "\u2022 Kishore: \u20b950,000 to \u20b95 lakh (growing businesses)\n"
            "\u2022 Tarun: \u20b95 lakh to \u20b910 lakh (established businesses)\n"
            "No collateral required. Apply at any bank, NBFC, or MFI.\n"
            "Required docs: Aadhaar, PAN, business proof, bank statement"
        )
    },
    {
        'keywords': ['ayushman', 'pmjay', 'health insurance', 'health scheme', 'medical scheme'],
        'response': (
            "Ayushman Bharat (PMJAY) - World's largest health scheme:\n"
            "\u2022 Coverage: Up to \u20b95 lakh per family per year\n"
            "\u2022 Covers 1,500+ medical procedures at empanelled hospitals\n"
            "\u2022 Eligibility: Based on SECC 2011 data (BPL families)\n"
            "Check eligibility: pmjay.gov.in or call 14555\n"
            "Required docs: Aadhaar, ration card\n"
            "Helpline: 14555 (toll-free)"
        )
    },
    {
        'keywords': ['scholarship', 'nsp', 'student scholarship', 'education scholarship'],
        'response': (
            "National Scholarship Portal (NSP) scholarships:\n"
            "\u2022 Pre-matric: Class 1-10 students\n"
            "\u2022 Post-matric: Class 11 onwards\n"
            "\u2022 Merit-cum-means: For professional courses\n"
            "Eligibility: SC/ST/OBC/minority students, family income below \u20b92.5 lakh\n"
            "Benefit: Up to \u20b950,000/year\n"
            "Apply at: scholarships.gov.in (deadline: October each year)"
        )
    },
    {
        'keywords': ['kisan', 'pm kisan', 'farmer scheme', 'agriculture scheme', 'kisaan'],
        'response': (
            "PM Kisan Samman Nidhi:\n"
            "\u2022 Benefit: \u20b96,000/year in 3 installments of \u20b92,000\n"
            "\u2022 Eligibility: Small/marginal farmers with cultivable land\n"
            "\u2022 Direct bank transfer (DBT)\n"
            "Required docs: Aadhaar, land records, bank account\n"
            "Register at: pmkisan.gov.in or nearest CSC\n"
            "Helpline: 155261"
        )
    },
    {
        'keywords': ['passport', 'travel document', 'apply passport'],
        'response': (
            "To apply for a Passport:\n"
            "1. Register at passportindia.gov.in\n"
            "2. Fill application form and pay fee (\u20b91,500 for normal, \u20b93,500 for tatkal)\n"
            "3. Book appointment at nearest Passport Seva Kendra (PSK)\n"
            "4. Required documents:\n"
            "   \u2022 Aadhaar Card\n"
            "   \u2022 Birth certificate or 10th marksheet\n"
            "   \u2022 Address proof\n"
            "   \u2022 2 passport-size photos\n"
            "5. Police verification done after submission\n"
            "Helpline: 1800-258-1800"
        )
    },
    {
        'keywords': ['ration card', 'ration', 'food card', 'pds', 'public distribution'],
        'response': (
            "To apply for a Ration Card:\n"
            "1. Visit your state's food department portal or nearest PDS office\n"
            "2. Required documents:\n"
            "   \u2022 Aadhaar of all family members\n"
            "   \u2022 Residence proof (electricity bill / rent agreement)\n"
            "   \u2022 Income certificate\n"
            "   \u2022 Family photograph\n"
            "3. Types: APL (Above Poverty Line), BPL, Antyodaya (AAY)\n"
            "Ration card gives access to subsidised food grains under NFSA."
        )
    },
    {
        'keywords': ['pension', 'atal pension', 'old age pension', 'retirement'],
        'response': (
            "Pension schemes available:\n"
            "\u2022 Atal Pension Yojana (APY): \u20b91,000-5,000/month after 60, for 18-40 age group\n"
            "\u2022 NSAP: \u20b9200-500/month for BPL elderly/widows/disabled\n"
            "\u2022 NPS: National Pension System open to all\n"
            "\u2022 PM Shram Yogi Maan-dhan: \u20b93,000/month for unorganised workers\n"
            "Enrol at nearest bank branch or APY portal."
        )
    },
    {
        'keywords': ['ujjwala', 'lpg', 'gas connection', 'cooking gas'],
        'response': (
            "PM Ujjwala Yojana - Free LPG connections:\n"
            "\u2022 Eligibility: Women from BPL/SC/ST/PMAY/AAY households\n"
            "\u2022 Benefit: Free LPG connection + first refill subsidised\n"
            "Required docs: Aadhaar, BPL ration card, bank account\n"
            "Apply at nearest LPG distributor (HP/Bharat/Indane Gas)\n"
            "Portal: pmuy.gov.in"
        )
    },
]

# ── Canned responses ──────────────────────────────────────────────────────────
RESPONSES = {
    'greeting': (
        "Hello! I'm your CivicAI assistant. I can help you with:\n"
        "\u2022 Government scheme eligibility\n"
        "\u2022 Required documents\n"
        "\u2022 Application processes\n"
        "\u2022 Scheme details and benefits\n"
        "What would you like to know today?"
    ),
    'eligibility': (
        "To check your eligibility accurately, please use the Eligibility Checker section. "
        "You can also tell me your age, annual income, and category (General/OBC/SC/ST) "
        "and I'll give you a quick assessment of which schemes you may qualify for."
    ),
    'documents': (
        "Common documents required for most government schemes:\n"
        "\u2022 Aadhaar Card (identity + address proof)\n"
        "\u2022 PAN Card (financial identity)\n"
        "\u2022 Income Certificate (issued by tehsildar/SDM)\n"
        "\u2022 Caste Certificate (for OBC/SC/ST benefits)\n"
        "\u2022 Residence Proof (utility bill / voter ID)\n"
        "\u2022 Bank Passbook (for DBT benefits)\n"
        "\u2022 Passport-size photographs\n\n"
        "Would you like documents for a specific scheme?"
    ),
    'scheme_info': (
        "India has 500+ central and state government schemes. Popular ones include:\n"
        "\u2022 PM Awas Yojana (housing subsidy)\n"
        "\u2022 Ayushman Bharat (health insurance)\n"
        "\u2022 PM Mudra Yojana (business loans)\n"
        "\u2022 PM Kisan (farmer income support)\n"
        "\u2022 National Scholarship Portal (education)\n"
        "\u2022 Atal Pension Yojana (retirement)\n\n"
        "Tell me your area of interest for personalized recommendations."
    ),
    'application': (
        "Most government schemes can be applied through:\n"
        "1. Official scheme portal (e.g., pmayg.nic.in, pmjay.gov.in)\n"
        "2. Common Service Centres (CSC) - nearest village/town\n"
        "3. State government portals\n"
        "4. UMANG mobile app (unified government services)\n"
        "5. Nearest bank branch (for financial schemes)\n\n"
        "Would you like step-by-step guidance for a specific scheme?"
    ),
    'status': (
        "To track your application status:\n"
        "\u2022 Visit the official scheme portal with your application/reference number\n"
        "\u2022 Use UMANG app for unified status tracking\n"
        "\u2022 Call the scheme helpline\n"
        "\u2022 Visit nearest CSC or government office\n\n"
        "Which scheme's status would you like to check?"
    ),
    'contact': (
        "Important helpline numbers:\n"
        "\u2022 Ayushman Bharat: 14555\n"
        "\u2022 PM Kisan: 155261\n"
        "\u2022 UMANG App: 97183-97183\n"
        "\u2022 CSC Helpdesk: 1800-121-3468\n"
        "\u2022 National Helpline: 1800-11-0001\n\n"
        "All helplines are toll-free."
    ),
    'default': (
        "I can help you with government scheme eligibility, required documents, "
        "and application processes. Could you please be more specific? For example:\n"
        "\u2022 'Am I eligible for PM Awas Yojana?'\n"
        "\u2022 'Documents needed for Ayushman Bharat'\n"
        "\u2022 'How to apply for PM Kisan?'"
    ),
}

# ── NLP core ──────────────────────────────────────────────────────────────────
def preprocess(text: str) -> list:
    """Tokenize, lowercase, remove stopwords, stem."""
    text = text.lower()
    text = re.sub(r'[^a-z0-9\s]', '', text)

    if NLTK_AVAILABLE:
        try:
            tokens = word_tokenize(text)
            tokens = [stemmer.stem(t) for t in tokens if t not in STOP_WORDS and len(t) > 1]
            return tokens
        except Exception:
            pass

    # Fallback: simple split
    return text.split()

def detect_intent(text: str) -> str:
    tokens = preprocess(text)
    scores = {intent: 0 for intent in INTENTS}

    for token in tokens:
        for intent, keywords in INTENTS.items():
            if any(token.startswith(kw) or kw.startswith(token) for kw in keywords):
                scores[intent] += 1

    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else 'default'

def get_response(message: str) -> str:
    msg_lower = message.lower()

    # Check scheme/document specific keywords first (longest match wins)
    best_match = None
    best_count = 0
    for entry in SCHEME_KB_LIST:
        count = sum(1 for kw in entry['keywords'] if kw in msg_lower)
        if count > best_count:
            best_count = count
            best_match = entry['response']

    if best_match:
        return best_match

    # Detect intent and return response
    intent = detect_intent(message)
    return RESPONSES.get(intent, RESPONSES['default'])
