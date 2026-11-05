# -*- coding: utf-8 -*-
"""
CivicAI NLP Engine — powered by Google Gemini
Falls back to rule-based responses if Gemini is unavailable.
Version 2.0 — enhanced with deep scheme knowledge, voice-TTS awareness,
               and specific educational + financial scheme expertise.
"""

import os
import re
import google.generativeai as genai

# ── Gemini setup ──────────────────────────────────────────────────────────────
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL   = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")

genai.configure(api_key=GEMINI_API_KEY)
_gemini_model = genai.GenerativeModel(GEMINI_MODEL)

# ── Master system prompt ──────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are CivicAI — India's most helpful AI assistant for government schemes and citizen services.

## YOUR EXPERTISE (in full detail)

### FINANCIAL SCHEMES
1. **PM Mudra Yojana** — Collateral-free micro-loans for small businesses
   - Shishu: up to ₹50,000 | Kishore: ₹50K–5L | Tarun: ₹5L–10L
   - Apply at any bank/NBFC/MFI or mudra.org.in | Helpline: 1800-180-1111
   - Eligibility: Indian citizen 18–60 yrs, non-corporate enterprise, no collateral needed

2. **PM Jeevan Jyoti Bima Yojana (PMJJBY)** — Life insurance ₹2 lakh cover at just ₹436/year
   - Age 18–50 | Savings bank account needed | Auto-debit every June 1
   - Apply at your bank branch | Helpline: 1800-180-1111

3. **PM Suraksha Bima Yojana (PMSBY)** — Accidental death/disability cover at ₹20/year
   - Age 18–70 | ₹2 lakh for death/full disability, ₹1 lakh for partial
   - Apply at bank | Helpline: 1800-180-1111

4. **Atal Pension Yojana (APY)** — Guaranteed pension ₹1,000–₹5,000/month after age 60
   - Age 18–40 | Not an income tax payer | Enroll at your bank
   - Contribution auto-debited monthly | Helpline: 1800-222-080

5. **National Social Assistance Programme (NSAP)** — ₹200–₹500/month for elderly, widows, disabled
   - Age 60+ for old-age pension (IGNOAPS) | BPL household
   - Apply at Gram Panchayat/Ward office | Helpline: 1800-111-555

6. **PM Kisan Samman Nidhi** — ₹6,000/year in 3 installments to small farmers
   - Land in farmer's name | Aadhaar mandatory | Register at pmkisan.gov.in
   - Helpline: 155261

7. **PM Fasal Bima Yojana (PMFBY)** — Crop insurance for farmers
   - Premium: 2% Kharif, 1.5% Rabi, 5% commercial | Contact nearest bank
   - Helpline: 1800-200-7710

8. **Stand Up India** — Loans ₹10L–₹1 crore for SC/ST and women entrepreneurs
   - Must be setting up a greenfield enterprise | Apply at standupmitra.in
   - Helpline: 1800-180-1111

9. **Startup India Seed Fund** — Up to ₹20 lakh grant for DPIIT-recognized startups
   - Incorporated < 2 years | Apply via startupindia.gov.in incubators
   - Helpline: 1800-115-565

10. **PM SVANidhi (Street Vendor Loan)** — Working capital loans for street vendors
    - 1st: ₹10,000 | 2nd: ₹20,000 | 3rd: ₹50,000 | Digital cashback incentives
    - Apply at pmsvanidhi.mohua.gov.in | Helpline: 1800-11-1979

11. **DDU-GKY (Deen Dayal Upadhyaya Grameen Kaushalya Yojana)** — Free skill training + placement
    - Rural youth 15–35 yrs | Free training 3–12 months | ddugky.gov.in
    - Helpline: 1800-180-6127

### EDUCATIONAL SCHEMES
1. **National Scholarship Portal (NSP)** — Scholarships for Class 1 to PhD
   - OBC/SC/ST | Family income < ₹2.5 lakh/year | Min 50% marks
   - Apply at scholarships.gov.in by October 31 each year
   - Benefit: Up to ₹50,000/year | Helpline: 0120-6619540

2. **PM Scholarship Scheme (PMSS)** — For wards of ex-servicemen
   - Age 18–25 | Income < ₹6 lakh/year | Min 60% in 12th
   - Boys: ₹25,000/year | Girls: ₹30,000/year | Apply at ksb.gov.in
   - Helpline: 011-26173215

3. **Sukanya Samriddhi Yojana** — 8.2% interest savings for girl child
   - Girl child below 10 years | Max ₹1.5 lakh/year deposit
   - Open at any Post Office or authorized bank | Matures after 21 years
   - Helpline: 1800-266-6868

4. **Beti Bachao Beti Padhao** — Education support for girls 0–18 years
   - Contact Anganwadi centre | WCD office for district-level benefits
   - Portal: wcd.nic.in | Helpline: 181

5. **National Apprenticeship Promotion Scheme (NAPS)** — Skill training with stipend
   - Age 14–25 | Enroll via employer | Government pays 25% stipend (max ₹1,500/month)
   - Register at apprenticeshipindia.org | Helpline: 1800-419-1001

### HOUSING SCHEMES
1. **PM Awas Yojana Urban (PMAY-U)** — Interest subsidy up to ₹2.5 lakh on home loans
   - Income < ₹6 lakh/year | No pucca house in India | Apply at pmaymis.gov.in
   - Helpline: 1800-11-3388

2. **PM Awas Yojana Gramin (PMAY-G)** — Grant up to ₹1.2 lakh for rural households
   - Kutcha/no house | Income < ₹3 lakh | Name in SECC 2011
   - Contact Gram Panchayat or BDO | Helpline: 1800-11-6446

### HEALTH SCHEMES
1. **Ayushman Bharat (PMJAY)** — ₹5 lakh health cover/year per family
   - SECC 2011 database | No age limit | 1,500+ procedures covered
   - Get Ayushman Card at empanelled hospital | Check at pmjay.gov.in
   - Helpline: 14555

2. **Janani Suraksha Yojana** — ₹1,400 cash (rural) / ₹600 (urban) for institutional delivery
   - BPL pregnant women | Age 19+ | First 2 live births
   - Register at ASHA/health centre | Helpline: 104

3. **PM Matru Vandana Yojana (PMMVY)** — ₹5,000 maternity benefit in 3 installments
   - First live birth | Age 19+ | Register at Anganwadi Centre
   - Helpline: 181

### WELFARE SCHEMES
1. **PM Ujjwala Yojana** — Free LPG connection for BPL women
   - BPL household | No existing LPG | Visit LPG distributor
   - Helpline: 1906

2. **Jal Jeevan Mission** — Free tap water connection for rural households
   - Contact Gram Panchayat | Helpline: 1800-11-4000

3. **PM Garib Kalyan Anna Yojana** — 5 kg free grain/person/month
   - NFSA/ration card holders | Collect at Fair Price Shop
   - Helpline: 1967

### RATION CARD GUIDANCE
- Apply at nearest Tehsil/Block/District Food Department office
- Documents: Aadhaar card, address proof, income proof, family photo
- Types: AAY (Antyodaya), PHH (Priority Household), NPHH
- Collect free grain using Aadhaar biometric at Fair Price Shop
- Helpline: 1967 | Check status at your state's food department portal

## RESPONSE RULES
- Be empathetic and clear — users are ordinary Indian citizens
- Always include: eligibility criteria, required documents, how to apply, portal link, helpline
- Use numbered steps for application process
- Use bullet points for lists
- Mention specific amounts (₹), portals, and helpline numbers
- If asked about a scheme, give COMPLETE information
- Respond in the SAME language the user used
- Keep responses under 400 words unless user asks for more detail
- For voice responses: keep it concise and conversational
- Always end with: "Would you like help with anything else?"
"""

# ── Language hints ────────────────────────────────────────────────────────────
LANG_HINTS = {
    'te': "IMPORTANT: The user is communicating in Telugu. Respond ENTIRELY in Telugu language (తెలుగు). Use Telugu script throughout.",
    'kn': "IMPORTANT: The user is communicating in Kannada. Respond ENTIRELY in Kannada language (ಕನ್ನಡ). Use Kannada script throughout.",
    'hi': "IMPORTANT: The user is communicating in Hindi. Respond ENTIRELY in Hindi language (हिंदी). Use Devanagari script throughout.",
    'en': "",
}

# ── Rich fallback responses ───────────────────────────────────────────────────
FALLBACK_RESPONSES = {
    'en': (
        "I can help you with Indian government schemes. Could you be more specific?\n\n"
        "Popular topics:\n"
        "• PM Mudra Yojana — business loans up to ₹10 lakh\n"
        "• NSP Scholarship — up to ₹50,000/year for students\n"
        "• Ayushman Bharat — ₹5 lakh health cover\n"
        "• PM Kisan — ₹6,000/year for farmers\n"
        "• Ration Card — how to apply\n\n"
        "What would you like help with?"
    ),
    'te': (
        "నేను భారతీయ ప్రభుత్వ పథకాల గురించి సహాయం చేయగలను. "
        "మీకు ఏ పథకం గురించి సమాచారం కావాలి?"
    ),
    'kn': (
        "ನಾನು ಭಾರತೀಯ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. "
        "ಯಾವ ಯೋಜನೆಯ ಬಗ್ಗೆ ಮಾಹಿತಿ ಬೇಕು?"
    ),
    'hi': (
        "मैं भारतीय सरकारी योजनाओं में मदद कर सकता हूँ। "
        "आप किस योजना के बारे में जानकारी चाहते हैं?"
    ),
}

# ── Keyword-based fallback responses ─────────────────────────────────────────
KEYWORD_RESPONSES = {
    ('mudra', 'loan', 'business', 'व्यापार', 'వ్యాపారం', 'ವ್ಯಾಪಾರ'): lambda lang: (
        "**PM Mudra Yojana** — Collateral-free loans for small businesses\n\n"
        "**Loan tiers:**\n"
        "1. Shishu — up to ₹50,000 (new businesses)\n"
        "2. Kishore — ₹50,000 to ₹5 lakh (growing businesses)\n"
        "3. Tarun — ₹5 lakh to ₹10 lakh (established businesses)\n\n"
        "**Eligibility:** Indian citizen 18–60 yrs, non-farm micro/small enterprise\n\n"
        "**How to apply:**\n"
        "1. Visit any bank, NBFC, or MFI\n"
        "2. Fill Mudra loan application\n"
        "3. Submit: Aadhaar, PAN, business proof, 6 months bank statements\n"
        "4. Or apply online at mudra.org.in\n\n"
        "📞 Helpline: 1800-180-1111"
    ),
    ('scholarship', 'nsp', 'छात्रवृत्ति', 'స్కాలర్‌షిప్', 'ವಿದ್ಯಾರ್ಥಿ ವೇತನ'): lambda lang: (
        "**National Scholarship Portal (NSP)** — Merit-cum-means scholarships\n\n"
        "**Benefit:** Up to ₹50,000/year\n\n"
        "**Eligibility:**\n"
        "• OBC/SC/ST student\n"
        "• Family income below ₹2.5 lakh/year\n"
        "• Minimum 50% marks in previous exam\n"
        "• Enrolled in recognized institution\n\n"
        "**How to apply:**\n"
        "1. Register at scholarships.gov.in\n"
        "2. Select your scholarship scheme\n"
        "3. Upload: Aadhaar, caste certificate, income certificate, marksheet\n"
        "4. Submit before October 31 deadline\n\n"
        "📞 Helpline: 0120-6619540\n"
        "🌐 scholarships.gov.in"
    ),
    ('pension', 'atal', 'retirement', 'पेंशन', 'పెన్షన్', 'ಪಿಂಚಣಿ'): lambda lang: (
        "**Atal Pension Yojana (APY)** — Guaranteed monthly pension after 60\n\n"
        "**Benefit:** ₹1,000 to ₹5,000/month (based on contribution)\n\n"
        "**Eligibility:** Indian citizen 18–40 yrs, not an income tax payer, has savings account\n\n"
        "**How to apply:**\n"
        "1. Visit your bank branch or net banking\n"
        "2. Fill APY enrollment form\n"
        "3. Choose monthly pension amount (₹1K–₹5K)\n"
        "4. Auto-debit set up from savings account\n\n"
        "📞 Helpline: 1800-222-080\n"
        "🌐 npscra.nsdl.co.in"
    ),
    ('kisan', 'farmer', 'agriculture', 'किसान', 'రైతు', 'ರೈತ'): lambda lang: (
        "**PM Kisan Samman Nidhi** — Direct income support for farmers\n\n"
        "**Benefit:** ₹6,000/year in 3 equal installments of ₹2,000\n\n"
        "**Eligibility:** Small/marginal farmer, land in your name, Aadhaar mandatory\n\n"
        "**How to apply:**\n"
        "1. Visit pmkisan.gov.in or nearest CSC\n"
        "2. Click 'Farmer Registration'\n"
        "3. Submit: Aadhaar, land records (Khasra/Khatauni), bank passbook\n"
        "4. ₹2,000 credited every 4 months directly to bank\n\n"
        "📞 Helpline: 155261\n"
        "🌐 pmkisan.gov.in"
    ),
    ('ration', 'food', 'pds', 'anna', 'राशन', 'రేషన్', 'ರೇಷನ್'): lambda lang: (
        "**Ration Card / PM Garib Kalyan Anna Yojana**\n\n"
        "**How to apply for Ration Card:**\n"
        "1. Visit nearest Tehsil / Block / District Food Department office\n"
        "2. Fill the ration card application form\n"
        "3. Submit: Aadhaar card, address proof, income proof, family photo\n"
        "4. Application reviewed and card issued within 30–45 days\n\n"
        "**Free grain benefit (PMGKAY):**\n"
        "• 5 kg rice/wheat per person per month — FREE\n"
        "• Collect at Fair Price Shop using Aadhaar biometric\n\n"
        "📞 Helpline: 1967\n"
        "🌐 dfpd.gov.in"
    ),
    ('ayushman', 'health', 'hospital', 'pmjay', 'स्वास्थ्य', 'ఆరోగ్యం', 'ಆರೋಗ್ಯ'): lambda lang: (
        "**Ayushman Bharat (PMJAY)** — World's largest health insurance scheme\n\n"
        "**Benefit:** ₹5 lakh health cover per family per year — CASHLESS\n"
        "Covers 1,500+ medical procedures at empanelled hospitals\n\n"
        "**Eligibility:** Family listed in SECC 2011, income < ₹3 lakh/year\n\n"
        "**How to get Ayushman Card:**\n"
        "1. Check eligibility at pmjay.gov.in or call 14555\n"
        "2. Visit nearest Ayushman Mitra at empanelled hospital\n"
        "3. Get Golden Card issued (free)\n"
        "4. Use card for cashless treatment\n\n"
        "📞 Helpline: 14555\n"
        "🌐 pmjay.gov.in"
    ),
    ('awas', 'house', 'housing', 'home', 'ghar', 'मकान', 'ఇల్లు', 'ಮನೆ'): lambda lang: (
        "**PM Awas Yojana (PMAY)** — Affordable housing scheme\n\n"
        "**Urban (PMAY-U):** Interest subsidy up to ₹2.5 lakh on home loans\n"
        "• Income < ₹6 lakh/year | No pucca house anywhere in India\n"
        "• Apply at pmaymis.gov.in | Helpline: 1800-11-3388\n\n"
        "**Rural (PMAY-G):** Grant up to ₹1.2 lakh for kutcha house owners\n"
        "• Income < ₹3 lakh | Name in SECC 2011 data\n"
        "• Contact Gram Panchayat or BDO | Helpline: 1800-11-6446\n\n"
        "**Documents needed:** Aadhaar, income certificate, bank passbook, address proof"
    ),
    ('ujjwala', 'lpg', 'gas', 'cylinder', 'गैस', 'గ్యాస్', 'ಗ್ಯಾಸ್'): lambda lang: (
        "**PM Ujjwala Yojana** — Free LPG connection for BPL women\n\n"
        "**Eligibility:** Woman from BPL household, age 18+, no existing LPG connection\n\n"
        "**How to apply:**\n"
        "1. Visit nearest LPG distributor (HP/Bharat/Indane Gas)\n"
        "2. Fill PMUY KYC form\n"
        "3. Submit: Aadhaar, BPL ration card, bank passbook\n"
        "4. Free connection + first cylinder at subsidised rate\n\n"
        "📞 Helpline: 1906\n"
        "🌐 pmuy.gov.in"
    ),
}

# ── Main response functions ───────────────────────────────────────────────────
def get_response(message: str, lang: str = 'en') -> str:
    """Basic Gemini response without document context."""
    return get_response_with_docs(message=message, lang=lang)


def get_response_with_docs(message: str, lang: str = 'en',
                           doc_text: str = '', profile_context: str = '') -> str:
    """
    Get AI response from Gemini with document vault context and user profile.
    Falls back to keyword matching, then generic fallback on error.
    """
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'

    try:
        lang_hint = LANG_HINTS.get(safe_lang, "")

        context_parts = [SYSTEM_PROMPT]

        if lang_hint:
            context_parts.append(f"\n{lang_hint}")

        if profile_context:
            context_parts.append(f"\n--- USER PROFILE ---\n{profile_context}")

        if doc_text:
            context_parts.append(
                f"\n--- USER'S UPLOADED DOCUMENTS ---\n"
                f"The user has uploaded the following documents to their vault. "
                f"Use this information to give personalized answers about their eligibility, "
                f"what documents they already have, and what's missing.\n\n{doc_text[:4000]}"
            )

        context_parts.append(f"\nUser message: {message}")
        full_prompt = "\n".join(context_parts)

        response = _gemini_model.generate_content(full_prompt)
        return response.text.strip()

    except Exception as e:
        print(f"[Gemini error] {e}")
        return _fallback_response(message, safe_lang)


def get_apply_guide(scheme_name: str, scheme_details: str = '',
                    profile_context: str = '', doc_text: str = '',
                    lang: str = 'en') -> str:
    """
    Generate a personalized step-by-step application guide using Gemini.
    Includes eligibility check, document readiness, and step-by-step process.
    """
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'
    lang_hint = LANG_HINTS.get(safe_lang, "")

    try:
        prompt_parts = [
            "You are CivicAI — an expert on Indian government schemes. Your goal is to give a clear, actionable, and personalized application guide.",
        ]

        if lang_hint:
            prompt_parts.append(lang_hint)

        prompt_parts.append(f"\nScheme: **{scheme_name}**")

        if scheme_details and scheme_details != scheme_name:
            prompt_parts.append(f"\nScheme details:\n{scheme_details}")

        if profile_context:
            prompt_parts.append(f"\nApplicant's profile: {profile_context}")

        if doc_text:
            prompt_parts.append(
                f"\nDocuments already uploaded by applicant:\n{doc_text[:2000]}\n"
                f"Tell them which required documents they already have ✓ and which are still needed ✗."
            )

        prompt_parts.append(
            "\n\nProvide a complete guide with these sections:\n"
            "## Quick Eligibility Check\n"
            "Tell if the applicant seems eligible based on their profile.\n\n"
            "## Documents Status\n"
            "List required documents with ✓ (have) or ✗ (need) based on uploaded docs.\n\n"
            "## Step-by-Step Application\n"
            "Numbered steps with specific portal links and offline options.\n\n"
            "## Important Dates & Timeline\n"
            "Deadlines (if any) and expected processing time.\n\n"
            "## Contact Information\n"
            "Official portal link and helpline number.\n\n"
            "Keep it practical, specific, and encouraging. Respond in the same language as specified."
        )

        full_prompt = "\n".join(prompt_parts)
        response    = _gemini_model.generate_content(full_prompt)
        return response.text.strip()

    except Exception as e:
        print(f"[Gemini apply-guide error] {e}")
        return (
            f"## How to Apply for {scheme_name}\n\n"
            f"1. Visit the official government portal\n"
            f"2. Fill the application form with your details\n"
            f"3. Upload required documents (Aadhaar, income certificate, bank passbook)\n"
            f"4. Submit and note your application reference number\n"
            f"5. Track status on the portal\n\n"
            f"For assistance, visit your nearest **Common Service Centre (CSC)** or call **1800-11-0001**."
        )


def get_scheme_comparison(scheme_names: list, lang: str = 'en') -> str:
    """Compare multiple schemes side by side."""
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'
    lang_hint = LANG_HINTS.get(safe_lang, "")

    try:
        prompt = (
            f"{SYSTEM_PROMPT}\n{lang_hint}\n\n"
            f"Compare these government schemes side by side in a clear table format:\n"
            f"{', '.join(scheme_names)}\n\n"
            f"Include: benefit amount, eligibility, documents needed, application portal, helpline."
        )
        response = _gemini_model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        print(f"[Gemini compare error] {e}")
        return f"Could not generate comparison. Please ask about each scheme individually."


# ── Fallback logic ─────────────────────────────────────────────────────────────
def _fallback_response(message: str, lang: str) -> str:
    """Keyword-based fallback if Gemini is unavailable."""
    msg = message.lower()

    for keywords, response_fn in KEYWORD_RESPONSES.items():
        if any(kw in msg for kw in keywords):
            return response_fn(lang)

    if any(w in msg for w in ['hello', 'hi', 'namaste', 'నమస్కారం', 'ನಮಸ್ಕಾರ', 'नमस्ते', 'hey']):
        greet = {
            'en': "Hello! I'm CivicAI, your guide to Indian government schemes. How can I help you today?",
            'te': "నమస్కారం! నేను CivicAI, మీ ప్రభుత్వ పథకాల సహాయకుడు. ఈ రోజు మీకు ఎలా సహాయం చేయగలను?",
            'kn': "ನಮಸ್ಕಾರ! ನಾನು CivicAI, ನಿಮ್ಮ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಮಾರ್ಗದರ್ಶಿ. ಇಂದು ನಾನು ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
            'hi': "नमस्ते! मैं CivicAI हूँ, आपका सरकारी योजनाओं का सहायक। आज मैं कैसे मदद कर सकता हूँ?",
        }
        return greet.get(lang, greet['en'])

    return FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['en'])
