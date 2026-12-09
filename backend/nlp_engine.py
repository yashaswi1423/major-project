# -*- coding: utf-8 -*-
"""
CivicAI NLP Engine — OpenRouter API + Rich Keyword Fallback
50+ keyword patterns covering schemes, documents, government services, app features.
API fallback for anything not covered by keywords.
"""

import os
import re
import time
import requests

OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL   = os.environ.get("OPENROUTER_MODEL", "google/gemini-3.8-flash")
# Backups used automatically if the main model is retired / unavailable on OpenRouter
FALLBACK_MODELS    = [m.strip() for m in os.environ.get(
    "OPENROUTER_FALLBACK_MODELS",
    "google/gemini-3.5-flash,google/gemini-3.5-flash-lite,openrouter/auto").split(",") if m.strip()]
OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"
ACTIVE_MODEL       = OPENROUTER_MODEL      # the model actually in use
OPENROUTER_URL     = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_KEY_URL = "https://openrouter.ai/api/v1/key"

# ── Google Gemini (AI Studio key) — preferred when GEMINI_API_KEY is set ──────
# Uses Gemini's OpenAI-compatible endpoint, so the same request code works.
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
AI_PROVIDER    = "gemini" if GEMINI_API_KEY else "openrouter"
if AI_PROVIDER == "gemini":
    OPENROUTER_API_KEY = GEMINI_API_KEY
    OPENROUTER_URL     = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    OPENROUTER_KEY_URL = "https://generativelanguage.googleapis.com/v1beta/openai/models"
    OPENROUTER_MODEL   = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    FALLBACK_MODELS    = ["gemini-3.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"]
    ACTIVE_MODEL       = OPENROUTER_MODEL

# Live AI status shown in the UI ("AI online" vs "offline mode").
# state: not_configured | unknown | ok | invalid_key | no_credits | error
AI_STATUS = {'state': 'not_configured' if not OPENROUTER_API_KEY else 'unknown',
             'detail': '', 'checked_at': None}


def _set_ai_status(state: str, detail: str = '') -> None:
    AI_STATUS['state'] = state
    AI_STATUS['detail'] = detail[:200]
    AI_STATUS['checked_at'] = time.strftime('%Y-%m-%dT%H:%M:%S')


def _candidate_models() -> list:
    return list(dict.fromkeys([OPENROUTER_MODEL, *FALLBACK_MODELS]))


def _resolve_model() -> None:
    """Pick the first configured model OpenRouter still serves (free GET /models)."""
    global ACTIVE_MODEL
    if AI_PROVIDER == "gemini":
        return            # retired Gemini models are skipped automatically on 404
    try:
        r = requests.get(OPENROUTER_MODELS_URL, timeout=10)
        if r.status_code != 200:
            return
        available = {m.get('id') for m in r.json().get('data', [])}
    except (requests.RequestException, ValueError):
        return
    for model in _candidate_models():
        if model in available or model == 'openrouter/auto':
            if model != ACTIVE_MODEL:
                print(f"[AI] Model '{ACTIVE_MODEL}' is not available - using '{model}' instead")
            ACTIVE_MODEL = model
            return


def check_ai_key() -> dict:
    """Validate the OpenRouter key without spending credits (GET /key) and pick a live model."""
    if not OPENROUTER_API_KEY:
        _set_ai_status('not_configured', 'OPENROUTER_API_KEY is not set in backend/.env')
        return dict(AI_STATUS)
    try:
        r = requests.get(OPENROUTER_KEY_URL, timeout=10,
                         headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}"})
        if r.status_code == 200:
            _resolve_model()
            _set_ai_status('ok')
        elif r.status_code in (401, 403):
            _set_ai_status('invalid_key', 'The OpenRouter key was rejected (expired or revoked)')
        elif r.status_code == 402:
            _set_ai_status('no_credits', 'The OpenRouter account has no credits left')
        else:
            _set_ai_status('error', f'OpenRouter returned HTTP {r.status_code}')
    except requests.RequestException as e:
        _set_ai_status('error', f'Could not reach OpenRouter: {type(e).__name__}')
    return dict(AI_STATUS)

# ── Language hints ─────────────────────────────────────────────────────────────
LANG_HINTS = {
    'te': "IMPORTANT: Respond ENTIRELY in Telugu (తెలుగు లిపి). No English words or URLs. Numbers in Telugu words.",
    'kn': "IMPORTANT: Respond ENTIRELY in Kannada (ಕನ್ನಡ ಲಿಪಿ). No English words or URLs. Numbers in Kannada words.",
    'hi': "IMPORTANT: Respond ENTIRELY in Hindi (देवनागरी). No English words or URLs. Numbers in Hindi words.",
    'en': "",
}

# ── System prompt ──────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are CivicAI — AI assistant for Indian students under 25 to discover government schemes.

23 SCHEMES (Education + Finance):
EDUCATION: 1.PM-Vidyalaxmi(loan ₹10L,pmvidyalaxmi.gov.in,1800-11-8111) 2.PM-USP CSSS(₹12K-20K/yr,top20% Class12,scholarships.gov.in,0120-6619540) 3.AICTE Pragati(₹50K girl students technical,scholarships.gov.in) 4.AICTE Saksham(₹50K differently-abled,scholarships.gov.in) 5.PM-YASASVI(₹15K-57K OBC/EBC/DNT,scholarships.gov.in) 6.Post-Matric SC(tuition+maintenance,scholarships.gov.in) 7.Top Class SC(full fees IIT/IIM,scholarships.gov.in) 8.National ST Scholarship(ST students,scholarships.gov.in) 9.INSPIRE SHE(₹60K+₹20K,top1% Class12,science only,online-inspire.gov.in) 10.National Overseas(full funding abroad SC/ST,nosmsje.gov.in) 11.AICTE Swanath(₹50K orphans/martyrs,scholarships.gov.in) 12.CSIS(interest subsidy loan,education.gov.in) 13.PM-DAKSH(free skill OBC/SC,pmdaksh.dosje.gov.in) 14.NATS(paid apprenticeship,nats.education.gov.in) 15.PMKVY(free skill+cert age15-25,skillindiadigital.gov.in,1800-123-9626)
FINANCE: 16.PM Mudra(loan ₹20L no collateral,mudra.org.in,1800-180-1111) 17.PMEGP(15-35% subsidy,pmegpeportal.kvic.gov.in) 18.Startup India(DPIIT+tax,startupindia.gov.in) 19.PPF(7.1% savings,indiapost.gov.in) 20.PMJJBY(₹2L life ₹436/yr,1800-180-1111) 21.PMSBY(₹2L accident ₹20/yr,1800-180-1111) 22.APY(pension ₹1K-5K/month,1800-222-080) 23.NPS(retirement savings,cra-nsdl.com)

RULES:
1. Answer in <200 words. Be specific and accurate.
2. Always include: eligibility + required docs + portal URL + helpline number.
3. Use numbered steps for how-to-apply.
4. CRITICAL LANGUAGE RULE: Always respond in the EXACT same language the user wrote in. Telugu in → Telugu out. Hindi → Hindi. Kannada → Kannada. English → English. Never mix languages.
5. If asked about user's documents, refer to the uploaded documents context provided.
6. End with one helpful follow-up question."""

# ═══════════════════════════════════════════════════════════════════════════════
# QUICK ANSWERS — 50+ keyword groups
# Each key is a tuple of trigger strings; value is the canned response.
# ═══════════════════════════════════════════════════════════════════════════════
QUICK_ANSWERS = {

    # ── Greetings ──────────────────────────────────────────────────────────────
    ('hello', 'hi', 'hey', 'namaste', 'good morning', 'good afternoon', 'good evening'):
        "Hello! I'm CivicAI — your guide to 23 Indian government schemes for students and young citizens under 25.\n\n"
        "I can help you:\n"
        "• Find schemes you're eligible for\n"
        "• Explain required documents for any scheme\n"
        "• Tell you what's in your Document Vault\n"
        "• Guide you on applying for Driving Licence, Passport, Voter ID, Aadhaar, PAN, Ration Card\n"
        "• Answer in English, Telugu, Kannada, or Hindi\n\n"
        "Try: 'How to apply for driving licence?' or 'What docs do I have in my vault?'",

    # ── App capabilities ───────────────────────────────────────────────────────
    ('what can you do', 'what all can you do', 'what do you do', 'capabilities', 'features', 'help me', 'how can you help'):
        "I'm CivicAI — here's everything I can help with:\n\n"
        "**📚 23 Government Schemes:**\n"
        "• Education: loans, scholarships, skill training, apprenticeships\n"
        "• Finance: business loans, insurance, pension, savings\n\n"
        "**🏛️ Government Services (How to Apply):**\n"
        "• Driving Licence, Passport, Voter ID, Aadhaar, PAN Card, Ration Card\n"
        "• Birth/Death/Income/Caste Certificates\n\n"
        "**📱 App Features:**\n"
        "• Eligibility Checker — enter details, get matched schemes\n"
        "• Document Vault — secure storage for your documents\n"
        "• Saved Schemes — bookmark for later\n"
        "• Multilingual — English, Telugu, Kannada, Hindi\n\n"
        "What would you like to know about?",

    # ── All 23 schemes list ────────────────────────────────────────────────────
    ('what are all schemes', 'list all schemes', 'all 23', '23 schemes', 'all schemes', 'show all schemes', 'list schemes'):
        "Here are all 23 government schemes for students under 25:\n\n"
        "**Education (15):**\n"
        "1. PM-Vidyalaxmi — Education loan ₹10L\n"
        "2. PM-USP CSSS — Merit scholarship ₹12K-20K/yr\n"
        "3. AICTE Pragati — ₹50K/yr girl students\n"
        "4. AICTE Saksham — ₹50K/yr differently-abled\n"
        "5. PM-YASASVI — ₹15K-57K/yr OBC/EBC/DNT\n"
        "6. Post-Matric SC Scholarship — tuition + maintenance\n"
        "7. Top Class Education SC — IIT/IIM full fees\n"
        "8. National ST Scholarship\n"
        "9. INSPIRE SHE — ₹60K/yr science students\n"
        "10. National Overseas Scholarship — abroad SC/ST\n"
        "11. AICTE Swanath — orphans/martyrs\n"
        "12. CSIS — education loan interest subsidy\n"
        "13. PM-DAKSH — free skill training\n"
        "14. NATS — paid apprenticeship\n"
        "15. PMKVY — free skill certification\n\n"
        "**Finance (8):**\n"
        "16. PM Mudra — business loan ₹20L\n"
        "17. PMEGP — 15-35% subsidy\n"
        "18. Startup India — recognition + tax benefits\n"
        "19. PPF — 7.1% savings\n"
        "20. PMJJBY — ₹2L life cover ₹436/yr\n"
        "21. PMSBY — ₹2L accident cover ₹20/yr\n"
        "22. Atal Pension Yojana — ₹1K-5K/month\n"
        "23. NPS — retirement savings\n\n"
        "Which scheme do you want details on?",

    # ── Document Vault ─────────────────────────────────────────────────────────
    ('what docs', 'what documents', 'my documents', 'my docs', 'documents in vault',
     'docs in vault', 'what is in my vault', 'show my documents', 'list my documents',
     'uploaded documents', 'what have i uploaded', 'documents uploaded'):
        "__DOC_VAULT_RESPONSE__",   # special marker — replaced at runtime

    # ── Driving Licence ────────────────────────────────────────────────────────
    ('driving licence', 'driving license', 'dl apply', 'apply for licence',
     'how to get driving licence', 'learner licence', 'permanent licence',
     'vehicle licence', 'motor vehicle licence'):
        "**How to Apply for Driving Licence (India)**\n\n"
        "**Step 1 — Learner's Licence (LL):**\n"
        "1. Visit sarathi.parivahan.gov.in\n"
        "2. Select your state → 'Apply for Learner Licence'\n"
        "3. Fill form, pay fee (₹200 approx), book slot at RTO\n"
        "4. Pass computer-based traffic rules test → get LL\n\n"
        "**Step 2 — Permanent Licence (after 30 days):**\n"
        "1. Visit sarathi.parivahan.gov.in → 'Apply for Driving Licence'\n"
        "2. Upload LL, documents, pay fee (₹400 approx)\n"
        "3. Book driving test slot at RTO\n"
        "4. Pass test → Driving Licence issued in 7-10 days\n\n"
        "**Required Documents:**\n"
        "• Aadhaar Card (address proof)\n"
        "• Age proof (Birth Certificate / Class 10 marksheet)\n"
        "• Passport-size photos (6 copies)\n"
        "• Medical certificate (Form 1-A for transport vehicles)\n\n"
        "**Eligibility:** 16+ for gearless 2-wheeler | 18+ for all vehicles\n"
        "🌐 sarathi.parivahan.gov.in\n"
        "📞 Helpline: 0120-2459169\n\n"
        "Want me to guide you through the LL test preparation?",

    # ── Passport ───────────────────────────────────────────────────────────────
    ('passport', 'apply passport', 'how to get passport', 'passport application',
     'fresh passport', 'new passport', 'passport renewal', 'tatkaal passport'):
        "**How to Apply for Indian Passport**\n\n"
        "**Fresh Passport (Step-by-Step):**\n"
        "1. Register at passportindia.gov.in → create account\n"
        "2. Fill online form → choose Normal (₹1,500) or Tatkaal (₹3,500)\n"
        "3. Pay fee online → book appointment at nearest PSK/POPSK\n"
        "4. Visit PSK with original documents\n"
        "5. Biometric capture + document verification\n"
        "6. Police verification (happens at home)\n"
        "7. Passport delivered in 7-15 days (Normal) | 1-3 days (Tatkaal)\n\n"
        "**Required Documents:**\n"
        "• Aadhaar Card\n"
        "• Birth Certificate or Class 10 marksheet (DOB proof)\n"
        "• Address proof (Aadhaar/Voter ID/Utility bill)\n"
        "• 2 passport-size photos\n"
        "• Existing passport (for renewal)\n\n"
        "**Eligibility:** Any Indian citizen\n"
        "🌐 passportindia.gov.in\n"
        "📞 Helpline: 1800-258-1800\n\n"
        "Need a checklist for PSK visit?",

    # ── Voter ID ───────────────────────────────────────────────────────────────
    ('voter id', 'voter card', 'epic card', 'voter registration', 'how to get voter id',
     'apply voter id', 'election card', 'voting card'):
        "**How to Apply for Voter ID (EPIC Card)**\n\n"
        "**Online (Recommended):**\n"
        "1. Visit voters.eci.gov.in → click 'New Registration'\n"
        "2. Fill Form 6 with personal details\n"
        "3. Upload documents\n"
        "4. Submit — BLO visits to verify within 30 days\n"
        "5. Download e-EPIC instantly after verification\n\n"
        "**Offline:** Submit Form 6 at nearest Electoral Registration Office (ERO)\n\n"
        "**Required Documents:**\n"
        "• Age proof (Aadhaar / Birth cert / Class 10 marksheet)\n"
        "• Address proof (Aadhaar / Utility bill / Bank passbook)\n"
        "• Passport-size photo\n\n"
        "**Eligibility:** Indian citizen, 18 years as on 1st Jan of enrollment year\n"
        "🌐 voters.eci.gov.in\n"
        "📞 Helpline: 1950\n\n"
        "Want to know how to track your Voter ID status?",

    # ── Aadhaar ────────────────────────────────────────────────────────────────
    ('aadhaar', 'aadhar', 'uid', 'uidai', 'enroll aadhaar', 'apply aadhaar',
     'aadhaar card', 'aadhar card', 'update aadhaar', 'aadhaar update'):
        "**Aadhaar Card — Apply / Update**\n\n"
        "**New Enrolment:**\n"
        "1. Visit nearest Aadhaar Enrolment Centre (find at uidai.gov.in)\n"
        "2. Fill enrolment form, provide biometrics (fingerprint + iris + photo)\n"
        "3. Get Enrolment ID slip\n"
        "4. Download e-Aadhaar at uidai.gov.in in 5-10 days\n\n"
        "**Online Update (Address/Mobile/Email):**\n"
        "1. Visit myaadhaar.uidai.gov.in\n"
        "2. Login with Aadhaar + OTP\n"
        "3. Click 'Update Aadhaar' → submit with supporting doc\n"
        "4. Fee: ₹50 for online update\n\n"
        "**Required Documents (any one for each):**\n"
        "• Identity: Passport / PAN / Voter ID / Driving Licence\n"
        "• Address: Utility bill / Bank passbook / Ration card\n"
        "• DOB: Birth cert / Class 10 marksheet\n\n"
        "🌐 uidai.gov.in | myaadhaar.uidai.gov.in\n"
        "📞 Helpline: 1947\n\n"
        "Need help finding an enrolment centre near you?",

    # ── PAN Card ───────────────────────────────────────────────────────────────
    ('pan card', 'pan apply', 'apply for pan', 'how to get pan', 'pan number',
     'permanent account number', 'pan correction', 'pan update', 'new pan card'):
        "**How to Apply for PAN Card**\n\n"
        "**Online (Instant e-PAN — FREE for Aadhaar holders):**\n"
        "1. Visit incometax.gov.in → 'Instant e-PAN'\n"
        "2. Enter Aadhaar number → verify OTP\n"
        "3. e-PAN issued instantly as PDF — absolutely free\n\n"
        "**Physical PAN Card (₹107 for Indian address):**\n"
        "1. Visit onlineservices.nsdl.com or utiitsl.com\n"
        "2. Fill Form 49A → upload documents → pay fee\n"
        "3. Physical card delivered in 15-20 working days\n\n"
        "**Required Documents:**\n"
        "• Identity proof: Aadhaar / Voter ID / Passport\n"
        "• Address proof: Aadhaar / Utility bill / Bank statement\n"
        "• Date of birth proof: Birth cert / Class 10 marksheet\n"
        "• Passport-size photo (2 copies)\n\n"
        "🌐 incometax.gov.in (Instant) | onlineservices.nsdl.com (Physical)\n"
        "📞 Helpline: 020-27218080\n\n"
        "Do you want to know how to link your PAN with Aadhaar?",

    # ── Ration Card ────────────────────────────────────────────────────────────
    ('ration card', 'apply ration card', 'how to get ration card', 'bpl card',
     'food security card', 'ration card application', 'new ration card'):
        "**How to Apply for Ration Card**\n\n"
        "**Online (most states):**\n"
        "1. Visit your state's Food & Civil Supplies portal (e.g., epds.telangana.gov.in for Telangana)\n"
        "2. Click 'New Ration Card Application'\n"
        "3. Fill family details → upload documents\n"
        "4. Submit → note application number\n"
        "5. Field officer visits for verification\n"
        "6. Card issued in 30-45 days\n\n"
        "**Offline:** Visit nearest Tahsildar / Civil Supplies office with documents\n\n"
        "**Required Documents:**\n"
        "• Aadhaar cards of all family members\n"
        "• Address proof (Utility bill / Rent agreement)\n"
        "• Income certificate\n"
        "• Passport-size photos (all adult members)\n"
        "• Existing ration card (if modifying)\n\n"
        "**Categories:** PHH (Priority Households) | AAY (Antyodaya) | NPHH (Non-Priority)\n"
        "📞 Helpline: 1967 (National Food Security)\n\n"
        "Which state are you applying in? I can give the exact portal link.",

    # ── Birth Certificate ──────────────────────────────────────────────────────
    ('birth certificate', 'apply birth certificate', 'how to get birth certificate',
     'birth cert', 'birth registration'):
        "**How to Get Birth Certificate**\n\n"
        "**Within 21 days of birth (Free):**\n"
        "• Hospital/nursing home provides automatically\n\n"
        "**After 21 days — Online:**\n"
        "1. Visit crsorgi.gov.in (National portal)\n"
        "2. Register → fill birth details\n"
        "3. Submit with hospital discharge summary\n"
        "4. Pay fee if applicable (varies by state)\n\n"
        "**Offline:** Apply at nearest Municipal Corporation / Gram Panchayat office\n\n"
        "**Required Documents:**\n"
        "• Hospital discharge summary / birth proof\n"
        "• Parents' Aadhaar cards\n"
        "• Marriage certificate of parents\n"
        "• Address proof\n\n"
        "🌐 crsorgi.gov.in\n"
        "📞 Helpline: 011-23388477\n\n"
        "Want to know how to get a birth certificate online for older births?",

    # ── Income Certificate ─────────────────────────────────────────────────────
    ('income certificate', 'apply income certificate', 'how to get income certificate',
     'income cert', 'annual income certificate'):
        "**How to Get Income Certificate**\n\n"
        "**Online (Telangana/AP):**\n"
        "1. Visit meeseva.telangana.gov.in or meeseva.gov.in\n"
        "2. Select 'Revenue Dept' → 'Income Certificate'\n"
        "3. Fill details → upload documents → pay ₹35 fee\n"
        "4. Certificate issued in 7-15 working days\n\n"
        "**Offline:** Visit nearest MeeSeva / CSC centre or Tahsildar office\n\n"
        "**Required Documents:**\n"
        "• Aadhaar Card\n"
        "• Ration Card\n"
        "• Salary slips / IT returns / Employer certificate\n"
        "• Self-declaration of income\n"
        "• Passport-size photo\n\n"
        "**Validity:** Usually 1 year (check scheme requirements)\n"
        "📞 MeeSeva Helpline: 1100\n\n"
        "Income certificates are required for most scholarships. Want to know which schemes need it?",

    # ── Caste Certificate ──────────────────────────────────────────────────────
    ('caste certificate', 'community certificate', 'obc certificate', 'sc certificate',
     'st certificate', 'apply caste certificate', 'how to get caste certificate'):
        "**How to Get Caste/Community Certificate**\n\n"
        "**Online (Telangana):**\n"
        "1. Visit meeseva.telangana.gov.in\n"
        "2. Select 'Revenue Dept' → 'Caste/Community Certificate'\n"
        "3. Fill form → upload documents → pay fee (₹35)\n"
        "4. Certificate issued in 7-15 working days\n\n"
        "**Offline:** Visit MeeSeva centre or Tahsildar office\n\n"
        "**Required Documents:**\n"
        "• Aadhaar Card\n"
        "• Ration Card (should show caste)\n"
        "• Parent's caste certificate\n"
        "• School TC / Study certificate\n"
        "• Passport-size photo\n\n"
        "**Used for:** PM-YASASVI, Post-Matric SC, National ST Scholarship, PMEGP higher subsidy\n"
        "📞 MeeSeva Helpline: 1100\n\n"
        "Which scholarship are you applying for with this certificate?",

    # ── Death Certificate ──────────────────────────────────────────────────────
    ('death certificate', 'apply death certificate', 'how to get death certificate'):
        "**How to Get Death Certificate**\n\n"
        "1. Report death within 21 days at Municipal Corp / Gram Panchayat\n"
        "2. Online: Visit crsorgi.gov.in → 'Death Registration'\n"
        "3. Fill death details with hospital/doctor's proof\n"
        "4. Certificate issued immediately (hospital deaths) or within 7 days\n\n"
        "**Required Documents:**\n"
        "• Hospital death summary / doctor's certificate\n"
        "• Deceased's Aadhaar\n"
        "• Applicant's Aadhaar + relationship proof\n\n"
        "🌐 crsorgi.gov.in\n"
        "📞 011-23388477\n\n"
        "Want help with what to do after getting the death certificate?",

    # ── Migration/Domicile Certificate ────────────────────────────────────────
    ('domicile certificate', 'residence certificate', 'migration certificate',
     'nativity certificate', 'local candidate certificate'):
        "**How to Get Domicile/Residence Certificate**\n\n"
        "1. Visit MeeSeva / CSC centre or Tahsildar office\n"
        "2. Fill application form for 'Residence/Domicile Certificate'\n"
        "3. Submit documents → pay small fee (₹35-50)\n"
        "4. Certificate issued in 7-15 days after verification\n\n"
        "**Required Documents:**\n"
        "• Aadhaar Card (address proof)\n"
        "• Ration Card\n"
        "• School certificates showing state/address\n"
        "• Utility bills (for duration of stay proof)\n\n"
        "**Used for:** State-specific scholarships, college admissions as local candidate\n"
        "📞 MeeSeva Helpline: 1100\n\n"
        "Which purpose do you need the domicile certificate for?",

    # ── PM Mudra ───────────────────────────────────────────────────────────────
    ('mudra', 'mudra yojana', 'business loan', 'startup loan', 'micro loan', 'mudra loan',
     'shishu loan', 'kishore loan', 'tarun loan', 'pmmy'):
        "**PM Mudra Yojana (PMMY)** — Business loan up to ₹20 lakh, NO collateral\n\n"
        "**Loan Categories:**\n"
        "• Shishu: up to ₹50,000\n"
        "• Kishore: ₹50,001 – ₹5 lakh\n"
        "• Tarun: ₹5 lakh – ₹10 lakh\n"
        "• Tarun Plus: ₹10 lakh – ₹20 lakh\n\n"
        "**How to Apply:**\n"
        "1. Visit mudra.org.in or any bank/NBFC/MFI branch\n"
        "2. Fill Mudra loan application form\n"
        "3. Submit business plan + documents\n"
        "4. Bank processes in 7-30 days\n\n"
        "**Eligibility:** Age 18+ | Non-farm micro/small enterprise | Indian citizen\n"
        "**Docs:** Aadhaar, PAN, Business proof, 6-month bank statements, 2 photos\n"
        "🌐 mudra.org.in\n"
        "📞 Helpline: 1800-180-1111\n\n"
        "Which loan category are you interested in?",

    # ── PMKVY ─────────────────────────────────────────────────────────────────
    ('pmkvy', 'kaushal vikas', 'skill training', 'free training', 'skill certification',
     'skill india', 'pradhan mantri kaushal'):
        "**PM Kaushal Vikas Yojana (PMKVY)** — Free skill training + certification\n\n"
        "**How to Apply:**\n"
        "1. Visit skillindiadigital.gov.in\n"
        "2. Register → search training centres near your city\n"
        "3. Select course → enroll at centre\n"
        "4. Complete training (days to weeks)\n"
        "5. Appear for assessment → get government certificate\n\n"
        "**Popular Courses:** IT, Beauty, Construction, Healthcare, Retail, Automotive\n\n"
        "**Eligibility:** Age 15-25 | Indian citizen | Income <₹5L\n"
        "**Docs:** Aadhaar, Educational certificate, Bank passbook, Passport photo\n"
        "🌐 skillindiadigital.gov.in\n"
        "📞 Helpline: 1800-123-9626\n\n"
        "Want to know what courses are available in your city?",

    # ── INSPIRE ───────────────────────────────────────────────────────────────
    ('inspire', 'inspire scholarship', 'science scholarship', 'bsc scholarship', 'she scholarship',
     'inspire she', 'dst scholarship'):
        "**INSPIRE Scholarship (SHE)** — ₹60,000/year + ₹20,000 mentorship\n\n"
        "**How to Apply:**\n"
        "1. Visit online-inspire.gov.in\n"
        "2. Register → fill application form\n"
        "3. Upload Class 12 marksheet + Board rank certificate\n"
        "4. College to verify enrollment\n"
        "5. Scholarship credited directly to bank account\n\n"
        "**Eligibility:**\n"
        "• BSc/BS/Int.MSc in basic/natural sciences (NOT engineering/MBBS)\n"
        "• Top 1% in Class 12 board exam | Age 17-22\n\n"
        "**Docs:** Aadhaar, Class 12 marksheet, Rank certificate, Admission letter, Bank passbook\n"
        "🌐 online-inspire.gov.in\n"
        "📞 011-26590975\n\n"
        "Want to check if your Class 12 score qualifies?",

    # ── NATS ──────────────────────────────────────────────────────────────────
    ('nats', 'apprenticeship', 'practical training', 'national apprenticeship',
     'stipend training', 'industry training'):
        "**NATS — National Apprenticeship Training Scheme** — Paid apprenticeship\n\n"
        "**How to Apply:**\n"
        "1. Visit nats.education.gov.in\n"
        "2. Register as 'Apprentice' with your degree details\n"
        "3. Browse available openings by sector/location\n"
        "4. Apply to companies → attend interview\n"
        "5. Get placed → earn monthly stipend\n\n"
        "**Stipend:** ₹8,000-₹12,000/month (varies by qualification and sector)\n\n"
        "**Eligibility:** Graduates/Diploma holders | Age 16-25 | Indian citizen\n"
        "**Docs:** Aadhaar, Degree/Diploma certificate, DOB proof, Bank passbook\n"
        "🌐 nats.education.gov.in\n"
        "📞 044-22542117\n\n"
        "Which field are you looking for apprenticeship in?",

    # ── PPF ───────────────────────────────────────────────────────────────────
    ('ppf', 'public provident fund', 'provident fund', 'long term savings', 'ppf account'):
        "**Public Provident Fund (PPF)** — Best long-term tax-free savings\n\n"
        "**How to Open:**\n"
        "1. Visit any Post Office or authorised bank (SBI, PNB, HDFC, etc.)\n"
        "2. Fill PPF account opening form\n"
        "3. Submit documents + initial deposit (min ₹500)\n"
        "4. Account active in 1-2 days\n"
        "5. Also available online via net banking for SBI/HDFC/ICICI\n\n"
        "**Key Benefits:** 7.1% guaranteed returns | Tax-free maturity | 15-year lock-in\n"
        "• Invest ₹500 to ₹1.5 lakh/year\n\n"
        "**Eligibility:** Indian resident 18+ | Only 1 account per person\n"
        "**Docs:** Aadhaar, PAN, Bank passbook, Passport photo\n"
        "🌐 indiapost.gov.in\n"
        "📞 1800-266-6868\n\n"
        "Want to calculate how much ₹1.5L/year grows in 15 years at 7.1%?",

    # ── PMJJBY ────────────────────────────────────────────────────────────────
    ('pmjjby', 'jeevan jyoti', 'life insurance', 'life cover', 'pradhan mantri jeevan jyoti',
     'cheap life insurance'):
        "**PMJJBY** — ₹2 lakh life cover at just ₹436/year\n\n"
        "**How to Apply:**\n"
        "1. Visit your bank branch or use banking app\n"
        "2. Ask for 'PMJJBY enrolment' or find in insurance section\n"
        "3. Fill consent + nominee form\n"
        "4. ₹436 auto-debited annually from your savings account\n\n"
        "**Coverage:** ₹2 lakh paid to nominee on death (any cause)\n\n"
        "**Eligibility:** Age 18-50 | Active savings bank account\n"
        "**Docs:** Aadhaar, Bank passbook, Nominee's details\n"
        "📞 1800-180-1111\n\n"
        "Shall I also tell you about PMSBY accident insurance (₹2L for just ₹20/year)?",

    # ── PMSBY ─────────────────────────────────────────────────────────────────
    ('pmsby', 'suraksha bima', 'accident insurance', 'accident cover', 'pradhan mantri suraksha',
     'cheap accident insurance'):
        "**PMSBY** — ₹2 lakh accident cover at just ₹20/year\n\n"
        "**How to Apply:**\n"
        "1. Visit bank branch or banking app\n"
        "2. Select 'PMSBY Enrolment'\n"
        "3. Submit consent form with nominee details\n"
        "4. ₹20 auto-debited annually\n\n"
        "**Coverage:**\n"
        "• ₹2 lakh — accidental death / permanent total disability\n"
        "• ₹1 lakh — permanent partial disability\n\n"
        "**Eligibility:** Age 18-70 | Active savings bank account\n"
        "**Docs:** Aadhaar, Bank passbook\n"
        "📞 1800-180-1111\n\n"
        "Should I tell you about PMJJBY life insurance too (₹2L cover for ₹436/year)?",

    # ── Atal Pension ──────────────────────────────────────────────────────────
    ('atal pension', 'apy', 'pension scheme', 'retirement pension', 'atal pension yojana',
     'government pension'):
        "**Atal Pension Yojana (APY)** — Guaranteed ₹1,000–₹5,000/month pension after age 60\n\n"
        "**How to Apply:**\n"
        "1. Visit bank branch or use net banking\n"
        "2. Fill APY registration form with nominee details\n"
        "3. Choose pension amount (₹1K/₹2K/₹3K/₹4K/₹5K per month)\n"
        "4. Monthly contribution auto-debited from savings account\n\n"
        "**Example:** Join at 18 → ₹5,000/month pension → only ₹210/month contribution\n"
        "**Example:** Join at 30 → ₹5,000/month pension → ₹577/month contribution\n\n"
        "**Eligibility:** Age 18-40 | Not an income tax payer | Savings bank account\n"
        "**Docs:** Aadhaar, Bank passbook, Mobile number\n"
        "📞 1800-222-080\n\n"
        "Want to calculate your monthly contribution based on your age?",

    # ── NPS ───────────────────────────────────────────────────────────────────
    ('nps', 'national pension system', 'national pension', 'retirement savings nps',
     'nps account', 'enps'):
        "**National Pension System (NPS)** — Market-linked retirement savings + tax benefits\n\n"
        "**How to Apply:**\n"
        "1. Visit enps.nsdl.com or eNPS portal\n"
        "2. Register with Aadhaar / PAN\n"
        "3. Choose investment option (Auto/Active) and fund manager\n"
        "4. Contribute minimum ₹500/year (Tier 1)\n"
        "5. Get PRAN (Permanent Retirement Account Number)\n\n"
        "**Tax Benefits:**\n"
        "• Section 80C: up to ₹1.5L\n"
        "• Section 80CCD(1B): additional ₹50,000\n\n"
        "**Eligibility:** 18-70 years | Any employment type\n"
        "**Docs:** Aadhaar, PAN, Bank passbook, Photo\n"
        "🌐 enps.nsdl.com\n"
        "📞 1800-222-080\n\n"
        "Want to understand the difference between APY and NPS?",

    # ── PMEGP ─────────────────────────────────────────────────────────────────
    ('pmegp', 'employment generation', 'enterprise subsidy', 'kvic loan',
     'micro enterprise', 'self employment loan', 'pmegp loan'):
        "**PMEGP** — 15-35% government subsidy to start a micro-enterprise\n\n"
        "**How to Apply:**\n"
        "1. Visit pmegpeportal.kvic.gov.in\n"
        "2. Register → fill project/business details\n"
        "3. Submit project report + documents\n"
        "4. Interview at KVIC/KVIB/DIC office\n"
        "5. Bank sanctions loan → subsidy credited after 3 years\n\n"
        "**Subsidy Rates:**\n"
        "• General (Urban): 15% | General (Rural): 25%\n"
        "• SC/ST/OBC/Women/NE/Minorities: 25% (Urban) | 35% (Rural)\n\n"
        "**Eligibility:** Age 18+ | Min Class 8 (for projects >₹10L)\n"
        "**Docs:** Aadhaar, Educational cert, Project report, Caste cert (if applicable)\n"
        "🌐 pmegpeportal.kvic.gov.in\n"
        "📞 1800-3000-0034\n\n"
        "Want help preparing your project report?",

    # ── Startup India ─────────────────────────────────────────────────────────
    ('startup india', 'startup recognition', 'dpiit', 'startup registration',
     'dpiit recognition', 'startup tax benefit', 'startup funding'):
        "**Startup India** — DPIIT Recognition + Tax benefits + Funding access\n\n"
        "**How to Get DPIIT Recognition:**\n"
        "1. Visit startupindia.gov.in → 'Get DPIIT Recognized'\n"
        "2. Register as a company/LLP/partnership\n"
        "3. Fill online form → describe innovative product/service\n"
        "4. Recognition issued in 2-3 working days (free)\n\n"
        "**Benefits:**\n"
        "• 3-year income tax exemption (Sec 80-IAC)\n"
        "• Fast-track patent filing (80% fee rebate)\n"
        "• SIDBI Fund of Funds access\n"
        "• Self-certify labour/environment compliances\n\n"
        "**Eligibility:** Incorporated <10 years | Turnover <₹100 crore | Working on innovation\n"
        "🌐 startupindia.gov.in\n"
        "📞 1800-115-565\n\n"
        "Need help writing your startup's innovation description for DPIIT?",

    # ── PM-Vidyalaxmi ─────────────────────────────────────────────────────────
    ('vidyalaxmi', 'pm vidyalaxmi', 'education loan', 'college loan', 'study loan',
     'higher education loan', 'student loan india'):
        "**PM-Vidyalaxmi** — Collateral-free education loan up to ₹10 lakh\n\n"
        "**How to Apply:**\n"
        "1. Visit pmvidyalaxmi.gov.in\n"
        "2. Register with Aadhaar + PAN\n"
        "3. Fill loan application → select bank\n"
        "4. Upload documents\n"
        "5. Bank processes in 15-30 days\n"
        "6. 3% interest subsidy if family income ≤₹8L/year\n\n"
        "**Eligibility:** Admitted to quality HEI (NAAC A/A+/NIRF top 100) | Age 17-25\n"
        "**Docs:** Aadhaar, PAN, Admission letter, Income certificate, 10th/12th marksheets, Bank passbook\n"
        "🌐 pmvidyalaxmi.gov.in\n"
        "📞 1800-11-8111\n\n"
        "Want me to check if your college qualifies for PM-Vidyalaxmi?",

    # ── Scholarships general ──────────────────────────────────────────────────
    ('scholarship', 'scholarships', 'obc scholarship', 'sc scholarship', 'st scholarship',
     'yasasvi', 'pragati', 'saksham', 'swanath', 'merit scholarship', 'government scholarship'):
        "Here are the main government scholarships on scholarships.gov.in:\n\n"
        "• **PM-USP CSSS** — Top 20 percentile Class 12, income <₹4.5L → ₹12K-20K/yr\n"
        "• **AICTE Pragati** — Girl students in technical courses → ₹50K/yr\n"
        "• **AICTE Saksham** — Differently-abled in technical courses → ₹50K/yr\n"
        "• **PM-YASASVI** — OBC/EBC/DNT students → up to ₹57K/yr\n"
        "• **Post-Matric SC** — SC students Class 11+ → tuition + maintenance\n"
        "• **AICTE Swanath** — Orphans/martyrs wards → ₹50K/yr\n"
        "• **National ST Scholarship** — ST students all levels\n"
        "• **Top Class SC** — SC at IIT/IIM/NIT → full fees paid\n\n"
        "**Apply at:** scholarships.gov.in\n"
        "📞 0120-6619540\n\n"
        "Tell me your category (SC/ST/OBC/General) and course for best match.",

    # ── National Overseas Scholarship ────────────────────────────────────────
    ('national overseas', 'overseas scholarship', 'study abroad scholarship',
     'scholarship abroad india', 'foreign study scholarship'):
        "**National Overseas Scholarship (NOS)** — Full funding to study abroad (SC/ST)\n\n"
        "**Coverage:** Tuition + living allowance + travel + visa\n\n"
        "**How to Apply:**\n"
        "1. Visit nosmsje.gov.in\n"
        "2. Register → fill scholarship application\n"
        "3. Submit proof of admission to foreign university\n"
        "4. Merit list released by Ministry of Social Justice\n\n"
        "**Eligibility:**\n"
        "• SC / ST / DNT students | Age ≤35 years\n"
        "• Family income <₹6L/year\n"
        "• Must have secured admission to top foreign university\n\n"
        "**Docs:** Aadhaar, Caste certificate, Income cert, Admission letter, Marksheets\n"
        "🌐 nosmsje.gov.in\n"
        "📞 011-23389337\n\n"
        "Which country and course are you planning for?",

    # ── CSIS ──────────────────────────────────────────────────────────────────
    ('csis', 'interest subsidy', 'education loan subsidy', 'central sector interest subsidy'):
        "**Central Sector Interest Subsidy (CSIS)** — Education loan interest subsidy\n\n"
        "• Full interest subsidy during moratorium (course + 1 year)\n"
        "• For loans up to ₹7.5 lakh from scheduled banks\n\n"
        "**How to Apply:**\n"
        "1. Take education loan from any scheduled bank\n"
        "2. Apply for CSIS through the same bank\n"
        "3. Bank claims subsidy from government on your behalf\n\n"
        "**Eligibility:** Family income ≤₹4.5L/year | Professional/Technical courses at NAAC/NBA approved colleges\n"
        "**Docs:** Aadhaar, Admission letter, Income cert, Bank loan account details\n"
        "🌐 education.gov.in\n"
        "📞 011-23383936\n\n"
        "Want to know the difference between CSIS and PM-Vidyalaxmi?",

    # ── PM-DAKSH ──────────────────────────────────────────────────────────────
    ('pm daksh', 'pmdaksh', 'daksh scheme', 'obc skill training', 'free skill sc obc'):
        "**PM-DAKSH** — Free skill training for OBC, SC, Safai Karamcharis\n\n"
        "**How to Apply:**\n"
        "1. Visit pmdaksh.dosje.gov.in\n"
        "2. Register → select course and training centre\n"
        "3. Submit documents\n"
        "4. Training is completely free\n"
        "5. Stipend provided during training (up to ₹1,500/month)\n\n"
        "**Eligibility:** SC / OBC / Safai Karamcharis | Age 18-45 | Income ≤₹3L/year\n"
        "**Docs:** Aadhaar, Caste/community certificate, Income certificate\n"
        "🌐 pmdaksh.dosje.gov.in\n"
        "📞 011-23383488\n\n"
        "Which skill or trade are you interested in?",

    # ── Post Matric SC ────────────────────────────────────────────────────────
    ('post matric', 'post-matric', 'sc scholarship class 11', 'sc student scholarship',
     'scheduled caste scholarship'):
        "**Post-Matric Scholarship for SC Students**\n\n"
        "**Coverage:** Full tuition fee + maintenance allowance\n\n"
        "**How to Apply:**\n"
        "1. Visit scholarships.gov.in\n"
        "2. Register → select 'Post Matric Scholarship for SC'\n"
        "3. Fill details → upload documents\n"
        "4. Verification by institution → state approval\n"
        "5. Scholarship credited to bank account\n\n"
        "**Eligibility:** SC student | Class 11 onwards | Family income ≤₹2.5L/year\n"
        "**Docs:** Aadhaar, Caste certificate, Income cert, Marksheets, Bank passbook, Institution ID\n"
        "🌐 scholarships.gov.in\n"
        "📞 0120-6619540\n\n"
        "Are you currently in college or still in school?",

    # ── Top Class SC ──────────────────────────────────────────────────────────
    ('top class', 'top class sc', 'iit scholarship', 'iim scholarship', 'nit scholarship',
     'premier institution scholarship'):
        "**Top Class Education Scheme for SC Students** — Full fees at IIT/IIM/NIT/AIIMS\n\n"
        "**Coverage:** Full tuition + non-refundable fees + living expenses\n\n"
        "**How to Apply:**\n"
        "1. Visit scholarships.gov.in\n"
        "2. Select 'Top Class Education for SC'\n"
        "3. Fill application + upload admission proof from listed institute\n"
        "4. Institution verifies → Ministry approves\n\n"
        "**Eligibility:** SC student | Admitted to one of 266 premier institutions listed by Ministry\n"
        "• Family income ≤₹8L/year\n\n"
        "**Docs:** Aadhaar, Caste cert, Income cert, Admission letter, Fee receipt, Bank passbook\n"
        "🌐 scholarships.gov.in\n"
        "📞 0120-6619540\n\n"
        "Is your college on the list of approved premier institutions?",

    # ── Eligibility check ─────────────────────────────────────────────────────
    ('am i eligible', 'check eligibility', 'which schemes am i eligible',
     'eligible for schemes', 'what schemes can i apply', 'schemes for me',
     'which scheme is for me', 'scheme eligibility'):
        "To check your eligibility for all 23 schemes, use the **Eligibility Checker** in the app!\n\n"
        "**Go to:** Dashboard → 'Eligibility Checker'\n\n"
        "Or tell me your details here and I'll help:\n"
        "• Age\n"
        "• Category (General/SC/ST/OBC)\n"
        "• Annual family income\n"
        "• Course/qualification\n"
        "• State\n\n"
        "Example: 'I am 20, OBC, income ₹2L, studying B.Tech in Telangana — what am I eligible for?'\n\n"
        "What are your details?",

    # ── Required documents for schemes ───────────────────────────────────────
    ('documents required', 'what documents required', 'docs needed', 'documents needed',
     'which documents', 'required documents', 'documents for scheme', 'what docs do i need'):
        "**Common Documents Required for Most Government Schemes:**\n\n"
        "✅ **Identity:** Aadhaar Card (mandatory for almost all)\n"
        "✅ **Income:** Income Certificate (issued by Tahsildar)\n"
        "✅ **Category:** Caste/Community Certificate (SC/ST/OBC applicants)\n"
        "✅ **Education:** Class 10 & 12 marksheets + Current year admission proof\n"
        "✅ **Banking:** Bank passbook / cancelled cheque (for direct benefit transfer)\n"
        "✅ **Photo:** 2-6 passport size photos\n"
        "✅ **PAN Card** (for loans and financial schemes)\n\n"
        "**Scheme-specific extras:**\n"
        "• Scholarships: Rank certificate (INSPIRE), Institution bonafide\n"
        "• Loans: Business plan (Mudra), Project report (PMEGP)\n"
        "• Insurance: Nominee details\n\n"
        "Which specific scheme's documents do you want to know?",

    # ── How to apply general ──────────────────────────────────────────────────
    ('how to apply', 'application process', 'apply online', 'steps to apply',
     'how do i apply', 'apply for government scheme'):
        "**How to Apply for Government Schemes — General Steps:**\n\n"
        "1. **Check Eligibility** — Use our Eligibility Checker or ask me\n"
        "2. **Gather Documents** — Aadhaar, Income cert, Category cert, Marksheets, Bank passbook\n"
        "3. **Register Online** — Go to official portal (usually gov.in domain)\n"
        "4. **Fill Application** — Personal details, educational details, bank details\n"
        "5. **Upload Documents** — PDF/JPG format, usually <2MB per file\n"
        "6. **Submit & Save** — Note your application/reference number\n"
        "7. **Track Status** — Log in to portal to track\n"
        "8. **Benefit Transfer** — Scholarship/subsidy credited directly to bank\n\n"
        "**Main Portals:**\n"
        "• Scholarships: scholarships.gov.in\n"
        "• Skills: skillindiadigital.gov.in\n"
        "• Business loans: mudra.org.in\n"
        "• Education loan: pmvidyalaxmi.gov.in\n\n"
        "Which specific scheme do you want to apply for?",

    # ── About the app ─────────────────────────────────────────────────────────
    ('about civicai', 'what is civicai', 'about this app', 'what is this app',
     'tell me about civicai', 'civic ai'):
        "**CivicAI** — Your AI guide to government schemes for students under 25\n\n"
        "**What we cover:**\n"
        "• 23 government schemes (Education + Finance)\n"
        "• Government service guides (Driving Licence, Passport, Voter ID, Aadhaar, PAN, etc.)\n\n"
        "**Key Features:**\n"
        "🔍 **Eligibility Checker** — Enter your details, get matched schemes\n"
        "📂 **Document Vault** — Secure storage for your important documents\n"
        "🔖 **Saved Schemes** — Bookmark schemes for later\n"
        "🌐 **Multilingual** — English, Telugu, Kannada, Hindi\n"
        "💬 **AI Chat** — Ask anything about schemes or government services\n\n"
        "Built to reduce the barrier between young citizens and government benefits.\n\n"
        "What would you like to explore today?",

    # ── Notifications ─────────────────────────────────────────────────────────
    ('notifications', 'my notifications', 'alerts', 'scheme updates', 'new schemes'):
        "Your notifications are in the **Notifications** section in the sidebar.\n\n"
        "**Types of notifications you get:**\n"
        "• New government scheme announcements\n"
        "• Application deadline reminders\n"
        "• Document verification status updates\n"
        "• Eligibility match alerts\n\n"
        "To never miss a scheme, make sure to:\n"
        "1. Complete your profile (age, category, income, state)\n"
        "2. Run the Eligibility Checker\n"
        "3. Save schemes you're interested in\n\n"
        "Is there a specific scheme update you're looking for?",

    # ── Saved schemes ─────────────────────────────────────────────────────────
    ('saved schemes', 'bookmarked schemes', 'my saved schemes', 'favourite schemes'):
        "Your **Saved Schemes** are in the sidebar under 'Saved Schemes'.\n\n"
        "**To save a scheme:**\n"
        "1. Go to Eligibility Checker\n"
        "2. Run your eligibility check\n"
        "3. Click the bookmark/save icon on any scheme card\n\n"
        "**To apply from saved:**\n"
        "• Click on any saved scheme → 'Apply Now' button opens the official portal\n"
        "• Or click 'Get Apply Guide' for a personalised step-by-step guide\n\n"
        "Have you run your eligibility check yet?",

    # ── Compare schemes ───────────────────────────────────────────────────────
    ('compare schemes', 'difference between', 'apy vs nps', 'mudra vs pmegp',
     'pmjjby vs pmsby', 'which is better'):
        "I can compare any two schemes for you!\n\n"
        "**Common comparisons:**\n"
        "• **APY vs NPS** — APY is guaranteed fixed pension; NPS is market-linked flexible\n"
        "• **Mudra vs PMEGP** — Mudra is a loan only; PMEGP gives 15-35% subsidy + loan\n"
        "• **PMJJBY vs PMSBY** — JJBY covers all death causes (₹436/yr); SBY covers accidents only (₹20/yr)\n"
        "• **PMKVY vs NATS** — PMKVY is classroom skill training; NATS is paid industry apprenticeship\n\n"
        "Tell me which two schemes to compare and I'll give a full side-by-side table.",

    # ── Language questions ─────────────────────────────────────────────────────
    ('telugu', 'నమస్కారం', 'మీరు తెలుగు మాట్లాడగలరా'):
        "నమస్కారం! నేను CivicAI — 25 సంవత్సరాల లోపు విద్యార్థులకు 23 ప్రభుత్వ పథకాల మార్గదర్శి.\n\n"
        "విద్యా రుణాలు, స్కాలర్‌షిప్‌లు, వ్యాపార రుణాలు, పెన్షన్, బీమా పథకాల గురించి అడగండి!\n"
        "డ్రైవింగ్ లైసెన్స్, పాస్‌పోర్ట్, వోటర్ ID గురించి కూడా సహాయం చేస్తాను.\n\n"
        "ఏ పథకం గురించి తెలుసుకోవాలనుకుంటున్నారు?",

    ('kannada', 'ನಮಸ್ಕಾರ'):
        "ನಮಸ್ಕಾರ! ನಾನು CivicAI — 25 ವರ್ಷದೊಳಗಿನ ವಿದ್ಯಾರ್ಥಿಗಳಿಗಾಗಿ 23 ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಮಾರ್ಗದರ್ಶಿ.\n\n"
        "ಶಿಕ್ಷಣ ಸಾಲ, ವಿದ್ಯಾರ್ಥಿ ವೇತನ, ವ್ಯಾಪಾರ ಸಾಲ, ಪಿಂಚಣಿ, ವಿಮೆ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಕೇಳಿ!\n\n"
        "ಯಾವ ಯೋಜನೆಯ ಬಗ್ಗೆ ತಿಳಿಯಬೇಕು?",

    ('hindi', 'नमस्ते', 'हिंदी'):
        "नमस्ते! मैं CivicAI हूँ — 25 वर्ष से कम उम्र के छात्रों के लिए 23 सरकारी योजनाओं का मार्गदर्शक।\n\n"
        "शिक्षा ऋण, छात्रवृत्ति, व्यापार ऋण, पेंशन, बीमा और ड्राइविंग लाइसेंस जैसी सेवाओं के बारे में पूछें!\n\n"
        "किस योजना के बारे में जानना चाहते हैं?",

    # ── Scheme count / education vs finance ───────────────────────────────────
    ('how many schemes', 'how many education schemes', 'how many finance schemes',
     'education schemes', 'finance schemes', 'types of schemes'):
        "CivicAI covers **23 government schemes** in total:\n\n"
        "**Education Schemes (15):** Scholarships, education loans, skill training, apprenticeships\n"
        "**Finance Schemes (8):** Business loans, enterprise subsidy, life insurance, accident insurance, pension, savings\n\n"
        "All schemes are targeted at students and young citizens under 25 (some up to 40 for pension).\n\n"
        "Type 'all schemes' to see the full list, or tell me your profile for personalised matches.",

    # ── Helpline / contact numbers ─────────────────────────────────────────────
    ('helpline', 'contact number', 'toll free', 'helpline number', 'customer care',
     'phone number scheme', 'government helpline'):
        "**Key Government Helplines:**\n\n"
        "• Scholarships (NSP): 0120-6619540\n"
        "• PM-Vidyalaxmi: 1800-11-8111\n"
        "• PMKVY / Skill India: 1800-123-9626\n"
        "• PM Mudra / PMJJBY / PMSBY: 1800-180-1111\n"
        "• APY / NPS: 1800-222-080\n"
        "• PMEGP / KVIC: 1800-3000-0034\n"
        "• Startup India: 1800-115-565\n"
        "• INSPIRE Scholarship: 011-26590975\n"
        "• NATS Apprenticeship: 044-22542117\n"
        "• Aadhaar (UIDAI): 1947\n"
        "• Passport: 1800-258-1800\n"
        "• Voter ID: 1950\n"
        "• Ration Card (NFSA): 1967\n"
        "• Driving Licence (Parivahan): 0120-2459169\n"
        "• MeeSeva (Telangana): 1100\n\n"
        "Which service do you need help with?",

    # ── Thank you / bye ────────────────────────────────────────────────────────
    ('thank you', 'thanks', 'thank u', 'ok thanks', 'bye', 'goodbye', 'that is all',
     'done', 'got it', 'understood', 'helpful'):
        "You're welcome! 😊\n\n"
        "Here's a quick reminder of what CivicAI can help you with anytime:\n"
        "• Government schemes (education + finance)\n"
        "• How to apply for Driving Licence, Passport, PAN, Aadhaar, Voter ID\n"
        "• Your Document Vault\n"
        "• Eligibility checks\n\n"
        "Come back anytime you need help navigating government services. Good luck! 🇮🇳",

}

# ── Fallback responses ──────────────────────────────────────────────────────────
FALLBACK = {
    'en': (
        "I can help you with:\n"
        "• 23 government schemes (scholarships, loans, insurance, pension)\n"
        "• Government services (Driving Licence, Passport, Voter ID, Aadhaar, PAN, Ration Card)\n"
        "• Your Document Vault\n\n"
        "Ask about any specific scheme or service, or type 'all schemes' for the full list."
    ),
    'te': "నేను 25 సంవత్సరాల లోపు విద్యార్థులకు 23 ప్రభుత్వ పథకాల గురించి సహాయం చేయగలను. ఏ పథకం గురించి అడగాలనుకుంటున్నారు?",
    'kn': "ನಾನು 25 ವರ್ಷದೊಳಗಿನ ವಿದ್ಯಾರ್ಥಿಗಳಿಗಾಗಿ 23 ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. ಯಾವ ಯೋಜನೆಯ ಬಗ್ಗೆ ತಿಳಿಯಬೇಕು?",
    'hi': "मैं 25 वर्ष से कम उम्र के छात्रों के लिए 23 सरकारी योजनाओं में मदद कर सकता हूँ। किस योजना के बारे में जानना चाहते हैं?",
}


# ══════════════════════════════════════════════════════════════════════════════
# Document vault — user-specific live answers
# Called from get_response_with_docs when a doc question is detected
# ══════════════════════════════════════════════════════════════════════════════
def _build_doc_vault_response(doc_text: str, profile_context: str) -> str:
    """Build a human-readable response listing the user's uploaded documents."""
    if not doc_text or doc_text.strip() == '':
        return (
            "Your Document Vault is currently empty.\n\n"
            "To upload documents:\n"
            "1. Go to **Document Vault** in the sidebar\n"
            "2. Click **Upload Document**\n"
            "3. Select PDF, JPG, or PNG files\n\n"
            "Suggested documents to upload:\n"
            "• Aadhaar Card\n"
            "• PAN Card\n"
            "• Income Certificate\n"
            "• Class 10 & 12 Marksheets\n"
            "• Bank Passbook\n\n"
            "Once uploaded, I can read and tell you exactly what each document contains!"
        )

    # Parse name from profile context
    user_name = ""
    if profile_context:
        m = re.search(r'Name=([^,]+)', profile_context)
        if m:
            user_name = m.group(1).strip()

    # Count and list docs
    lines = []
    doc_entries = [b.strip() for b in doc_text.split('---') if b.strip()]

    response = f"Here are the documents in your vault"
    if user_name:
        response += f" ({user_name})"
    response += f" — {len(doc_entries)} document(s) found:\n\n"

    for i, entry in enumerate(doc_entries, 1):
        # Extract document name
        name_match = re.search(r'Document(?:: | uploaded: )(.+?)(?:\n|$)', entry)
        doc_name = name_match.group(1).strip() if name_match else f"Document {i}"

        # Try to extract key fields from text
        pan_match = re.search(r'\b([A-Z]{5}[0-9]{4}[A-Z])\b', entry)
        dob_match = re.search(r'(?:DOB|Date of Birth|Born)[:\s]+([0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})', entry, re.IGNORECASE)
        # "Name: JOHN DOE" / "Name  JOHN DOE" — upper-case name on the same line
        name_in_doc = re.search(r'\bName\b[ \t:]+([A-Z][A-Z .]{3,40}?)[ \t]*(?:\n|$)', entry)

        response += f"**{i}. {doc_name}**\n"
        if pan_match:
            response += f"   • PAN Number: {pan_match.group(1)}\n"
        if dob_match:
            response += f"   • Date of Birth: {dob_match.group(1)}\n"
        if name_in_doc:
            response += f"   • Name: {name_in_doc.group(1).strip()}\n"
        response += "\n"

    response += "Want me to explain what any of these documents are used for in government scheme applications?"
    return response


# ══════════════════════════════════════════════════════════════════════════════
# Document question detector
# ══════════════════════════════════════════════════════════════════════════════
_DOC_QUESTION_PATTERNS = [
    r'\bmy doc(ument)?s?\b',
    r'\bdoc(ument)? vault\b',
    r'\bwhat (doc|document)s?\b',
    r'\bshow.*doc(ument)?s?\b',
    r'\blist.*doc(ument)?s?\b',
    r'\buploaded doc(ument)?s?\b',
    r'\bwhat (have i|did i) upload\b',
    r'\bwhat (is|are) in my vault\b',
    r'\bwhat pan\b',
    r'\bmy pan\b',
    r'\bwhat aadhaar\b',
    r'\bmy aadhaar\b',
    r'\bwhich documents (do i|have i)\b',
]

def _is_doc_question(message: str) -> bool:
    msg = message.lower()
    for pattern in _DOC_QUESTION_PATTERNS:
        if re.search(pattern, msg):
            return True
    return False


# ══════════════════════════════════════════════════════════════════════════════
# OpenRouter API call
# ══════════════════════════════════════════════════════════════════════════════
def _post_openrouter(model: str, messages: list, headers: dict) -> requests.Response:
    payload = {"model": model, "messages": messages, "max_tokens": 600, "temperature": 0.3}
    return requests.post(OPENROUTER_URL, headers=headers, json=payload, timeout=15)


def _call_openrouter(messages: list) -> str:
    """Call OpenRouter: retries rate limits/timeouts, switches model if one is retired."""
    global ACTIVE_MODEL
    if not OPENROUTER_API_KEY:
        raise Exception("NO_API_KEY: set OPENROUTER_API_KEY in backend/.env")
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://civicai.app",
        "X-Title": "CivicAI",
    }
    models = [ACTIVE_MODEL] + [m for m in _candidate_models() if m != ACTIVE_MODEL]
    model_idx, timeouts = 0, 0

    for _attempt in range(len(models) + 2):
        model = models[model_idx]
        try:
            resp = _post_openrouter(model, messages, headers)
        except requests.Timeout:
            timeouts += 1
            print(f"[AI] Timeout ({model})")
            if model_idx + 1 < len(models) and timeouts < 3:
                model_idx += 1          # slow / overloaded → try the next model
                continue
            _set_ai_status('error', 'The AI service timed out')
            raise Exception("TIMEOUT")
        except requests.RequestException as e:
            _set_ai_status('error', f'Could not reach OpenRouter: {type(e).__name__}')
            raise Exception(f"NETWORK_ERROR: {type(e).__name__}")

        if resp.status_code == 200:
            try:
                text = (resp.json()["choices"][0]["message"]["content"] or "").strip()
            except (ValueError, KeyError, IndexError, TypeError):
                text = ""
            if not text:
                raise Exception("EMPTY_RESPONSE")
            if model != ACTIVE_MODEL:
                print(f"[AI] Switched to model '{model}'")
                ACTIVE_MODEL = model
            _set_ai_status('ok')
            return text
        if resp.status_code in (401, 403):
            _set_ai_status('invalid_key', 'The OpenRouter key was rejected (expired or revoked)')
            raise Exception(f"API error {resp.status_code}")
        if resp.status_code == 402:
            print("[OpenRouter] Insufficient credits.")
            _set_ai_status('no_credits', 'The OpenRouter account has no credits left')
            raise Exception("QUOTA_EXCEEDED")
        if resp.status_code == 429:
            print(f"[AI] Rate limited ({model})")
            if model_idx + 1 < len(models):
                model_idx += 1
            else:
                time.sleep(2)
            continue
        # 404 = model retired, 400 = model id rejected, 5xx = overloaded → try the next model
        print(f"[AI] Error {resp.status_code} ({model}): {resp.text[:160]}")
        if (resp.status_code in (400, 404) or resp.status_code >= 500) and model_idx + 1 < len(models):
            model_idx += 1
            continue
        _set_ai_status('error', f'OpenRouter returned HTTP {resp.status_code} for model {model}')
        raise Exception(f"API error {resp.status_code}")

    raise Exception("All retries exhausted")


# ══════════════════════════════════════════════════════════════════════════════
# Keyword match  — no word-count cap so longer questions still match
# ══════════════════════════════════════════════════════════════════════════════
# Small-talk groups are only used when no specific topic matched, so that
# "hello, how do I apply for a passport?" answers the passport question.
_SMALL_TALK_TRIGGERS = {'hello', 'what can you do', 'thank you'}


def _kw_in(kw: str, msg: str) -> bool:
    """Whole-word / whole-phrase match ('done' must not match 'abandoned')."""
    if kw == msg:
        return True
    if len(kw) <= 3:          # very short keys ('hi', 'apy', 'nps') only as the whole message
        return False
    return re.search(r'(?<!\w)' + re.escape(kw) + r'(?!\w)', msg) is not None


def _keyword_match(message: str, lang: str = 'en') -> str | None:
    """Return instant answer if any keyword matches; None to fall through to API."""
    msg = re.sub(r'\s+', ' ', message.lower().strip())
    small_talk = None
    for keywords, answer in QUICK_ANSWERS.items():
        if not any(_kw_in(kw, msg) for kw in keywords):
            continue
        # Document vault placeholder — handled at runtime with live doc data
        if answer == "__DOC_VAULT_RESPONSE__":
            continue
        if _SMALL_TALK_TRIGGERS.intersection(keywords):
            small_talk = small_talk or answer
            continue
        return answer
    return small_talk


def _is_english_text(text: str) -> bool:
    return not re.search(r'[ऀ-ॿఀ-౿ಀ-೿]', text)


_PERSONAL_RE = re.compile(
    r"\b(i am|i'm|im|my|me|mine|for me|should i|can i|am i|which is best|best for)\b|\d", re.I)


def _is_personal_question(message: str) -> bool:
    """True for questions about the user's own situation (needs reasoning, not a canned list)."""
    return len(message.split()) >= 6 and bool(_PERSONAL_RE.search(message))


def _fallback_response(message: str, lang: str) -> str:
    return FALLBACK.get(lang, FALLBACK['en'])


# ══════════════════════════════════════════════════════════════════════════════
# Public API
# ══════════════════════════════════════════════════════════════════════════════
def get_response(message: str, lang: str = 'en') -> str:
    return get_response_with_docs(message=message, lang=lang)


def get_response_with_docs(message: str, lang: str = 'en',
                           doc_text: str = '', profile_context: str = '',
                           history: list = None) -> str:
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'

    # ── 1. Document vault question — always answer from live data ──────────────
    if _is_doc_question(message):
        return _build_doc_vault_response(doc_text, profile_context)

    # ── 2. Instant keyword match ───────────────────────────────────────────────
    # Canned answers are mostly English. For Telugu/Kannada/Hindi users, ask the
    # model (so the reply is in their language) and keep the canned answer as fallback.
    # Personal questions ("I am 20, OBC, income 2 lakh - which is best for me?")
    # also go to the model, which sees the user's profile and documents.
    kw = _keyword_match(message, safe_lang)
    ai_usable = bool(OPENROUTER_API_KEY) and AI_STATUS['state'] not in ('invalid_key', 'no_credits')
    if kw and (not ai_usable or
               (safe_lang == 'en' and not _is_personal_question(message)) or
               (safe_lang != 'en' and not _is_english_text(kw))):
        return kw

    # ── 3. API call (OpenRouter) ───────────────────────────────────────────────
    system_content = SYSTEM_PROMPT
    lang_hint = LANG_HINTS.get(safe_lang, "")
    if lang_hint:
        system_content += f"\n\n{lang_hint}"
    if profile_context:
        system_content += f"\n\nUSER PROFILE: {profile_context}"
    if doc_text:
        system_content += (
            f"\n\nUSER'S UPLOADED DOCUMENTS:\n{doc_text[:3000]}\n"
            "If the user asks about their documents, vault, or what files they have — "
            "list each document by name and mention key details (PAN number, DOB, name on document, etc.). "
            "Be specific, not generic."
        )

    messages = [{"role": "system", "content": system_content}]

    if history:
        for turn in history[-6:]:
            role = "user" if turn.get('role') == 'user' else "assistant"
            messages.append({"role": role, "content": turn.get('message', '')[:300]})

    messages.append({"role": "user", "content": message})

    try:
        return _call_openrouter(messages)
    except Exception as e:
        err = str(e)
        print(f"[OpenRouter error] {err[:150]}")
        if "QUOTA_EXCEEDED" in err:
            quota = {
                'en': (
                    "API credits exhausted. I can still answer directly — "
                    "ask me about any of the 23 schemes or government services like "
                    "Driving Licence, Passport, PAN Card, Voter ID, etc."
                ),
                'te': "API క్రెడిట్లు ముగిసాయి. నేను నేరుగా 23 పథకాల గురించి సమాచారం ఇవ్వగలను. ఏ పథకం గురించి అడగాలనుకుంటున్నారు?",
                'kn': "API ಕ್ರೆಡಿಟ್ ಮುಗಿದಿದೆ. 23 ಯೋಜನೆಗಳ ಬಗ್ಗೆ ನೇರ ಮಾಹಿತಿ ನೀಡಬಲ್ಲೆ.",
                'hi': "API क्रेडिट समाप्त। 23 योजनाओं के बारे में सीधे जवाब दे सकता हूँ।",
            }
            return kw or quota.get(safe_lang, quota['en'])
        return kw or _fallback_response(message, safe_lang)


def _bullets(items, numbered=False) -> str:
    return "\n".join(f"{i}. {x}" if numbered else f"- {x}"
                     for i, x in enumerate(items or [], 1))


def build_offline_guide(scheme: dict, doc_names: list = None) -> str:
    """Application guide built from schemes.json (used when the AI is unavailable)."""
    have = [d.lower() for d in (doc_names or [])]

    def doc_line(doc):
        key = doc.lower().split('(')[0].split()[0] if doc.strip() else ''
        ok = bool(key) and any(key in h for h in have)
        return f"{'✓' if ok else '✗'} {doc}"

    parts = [f"## How to apply: {scheme.get('name', 'this scheme')}",
             f"**Benefit:** {scheme.get('benefit', '-')}"]
    if scheme.get('eligibility_criteria'):
        parts.append("## Eligibility Check\n" + _bullets(scheme['eligibility_criteria']))
    if scheme.get('required_docs'):
        parts.append("## Documents Status (✓ in your vault / ✗ still needed)\n"
                     + _bullets([doc_line(d) for d in scheme['required_docs']]))
    if scheme.get('how_to_apply'):
        parts.append("## Step-by-Step Application\n" + _bullets(scheme['how_to_apply'], numbered=True))
    contact = []
    if scheme.get('portal'):
        contact.append(f"- Portal: {scheme['portal']}")
    if scheme.get('helpline'):
        contact.append(f"- Helpline: {scheme['helpline']}")
    contact.append("- Or visit your nearest Common Service Centre (CSC)")
    parts.append("## Contact\n" + "\n".join(contact))
    parts.append("_Offline guide generated from the scheme database (AI unavailable)._")
    return "\n\n".join(parts)


def build_offline_comparison(schemes: list) -> str:
    """Plain comparison built from schemes.json (used when the AI is unavailable)."""
    lines = ["## Scheme comparison"]
    for s in schemes:
        age = f"{s.get('min_age', 0)}-{s.get('max_age', 100)}"
        inc = s.get('max_income') or 0
        inc_txt = 'No income limit' if inc >= 99999999 else f"Family income up to ₹{inc:,}"
        lines.append(
            f"**{s['name']}** ({s.get('category', '').title()})\n"
            f"- Benefit: {s.get('benefit', '-')}\n"
            f"- Age: {age} · {inc_txt}\n"
            f"- Categories: {', '.join(s.get('categories') or []) or 'All'}\n"
            f"- Key documents: {', '.join((s.get('required_docs') or [])[:4])}\n"
            f"- Apply: {s.get('portal', '-')}")
    lines.append("_Offline comparison generated from the scheme database (AI unavailable)._")
    return "\n\n".join(lines)


def get_apply_guide(scheme_name: str, scheme_details: str = '',
                    profile_context: str = '', doc_text: str = '',
                    lang: str = 'en', scheme: dict = None, doc_names: list = None) -> str:
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'
    lang_hint = LANG_HINTS.get(safe_lang, "")

    system = f"You are CivicAI. Give a personalised application guide for: {scheme_name}. {lang_hint}"
    if scheme_details and scheme_details != scheme_name:
        system += f"\nScheme details: {scheme_details[:500]}"
    if profile_context:
        system += f"\nApplicant: {profile_context}"

    user_content = (
        "Provide:\n"
        "## Eligibility Check\n"
        "## Documents Status (✓ have / ✗ need)\n"
        "## Step-by-Step Application\n"
        "## Key Dates\n"
        "## Contact\n"
        "Under 300 words."
    )
    if doc_text:
        user_content = f"Uploaded docs:\n{doc_text[:1200]}\n\n" + user_content

    try:
        return _call_openrouter([
            {"role": "system", "content": system},
            {"role": "user", "content": user_content}
        ])
    except Exception as e:
        print(f"[apply-guide error] {e}")
        if scheme:
            return build_offline_guide(scheme, doc_names)
        return (
            f"## How to Apply for {scheme_name}\n\n"
            "1. Visit the official government portal\n"
            "2. Fill the application form with your personal details\n"
            "3. Upload: Aadhaar, income certificate, bank passbook, marksheets\n"
            "4. Submit and save your application reference number\n"
            "5. Track status on the portal\n\n"
            "For help: visit nearest Common Service Centre (CSC) or call 1800-11-0001"
        )


def get_scheme_comparison(scheme_names: list, lang: str = 'en', schemes: list = None) -> str:
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'
    lang_hint = LANG_HINTS.get(safe_lang, "")
    try:
        return _call_openrouter([
            {"role": "system", "content": f"{SYSTEM_PROMPT}\n{lang_hint}"},
            {"role": "user", "content": (
                f"Compare these schemes: {', '.join(scheme_names)}\n"
                "For each scheme give a short bulleted section (Benefit, Who is eligible, Key documents, "
                "Portal). End with a '## Which one to choose' section with 2-3 practical tips. "
                "Use markdown headings and bullets, not tables. Under 300 words."
            )}
        ])
    except Exception as e:
        print(f"[compare error] {e}")
        if schemes:
            return build_offline_comparison(schemes)
        return "Could not compare right now. Please ask about each scheme individually."
