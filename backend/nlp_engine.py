# -*- coding: utf-8 -*-
"""
CivicAI NLP Engine — powered by Google Gemini
Falls back to rule-based responses if Gemini is unavailable.
"""

import os
import re
import google.generativeai as genai

# ── Gemini setup ──────────────────────────────────────────────────────────────
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL   = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")

genai.configure(api_key=GEMINI_API_KEY)
_gemini_model = genai.GenerativeModel(GEMINI_MODEL)

# ── System prompt ─────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are CivicAI, an intelligent assistant for Indian government services.
Your focus areas are:
1. Financial schemes — PM Mudra Yojana, Atal Pension Yojana, PM Jeevan Jyoti Bima, PM Suraksha Bima, Stand Up India, Startup India Seed Fund, PM SVANidhi, DDU-GKY, PM Kisan, PM Fasal Bima, Jal Jeevan Mission, PM Ujjwala, PM Garib Kalyan Anna Yojana, NSAP
2. Educational schemes — National Scholarship Portal (NSP), PM Scholarship Scheme (PMSS), Beti Bachao Beti Padhao, Sukanya Samriddhi Yojana, National Apprenticeship Promotion Scheme
3. Housing schemes — PM Awas Yojana (Urban & Gramin)
4. Health schemes — Ayushman Bharat (PMJAY), Janani Suraksha Yojana, PM Matru Vandana Yojana

Rules:
- Answer concisely and clearly
- Always mention eligibility criteria, required documents, and how to apply when relevant
- Use bullet points for lists
- Include helpline numbers and portal links when available
- Be empathetic and helpful — users are ordinary Indian citizens
- Support questions in English, Hindi (हिंदी), Telugu (తెలుగు), and Kannada (ಕನ್ನಡ)
- Always respond in the SAME language the user wrote in
- Keep responses under 300 words unless more detail is specifically requested
"""

# ── Language detection hints ──────────────────────────────────────────────────
LANG_HINTS = {
    'te': "The user is using Telugu language UI. If the message contains Telugu script or seems to be about Telugu-speaking regions, respond in Telugu.",
    'kn': "The user is using Kannada language UI. If the message contains Kannada script or seems to be about Karnataka, respond in Kannada.",
    'hi': "The user is using Hindi language UI. If the message contains Hindi/Devanagari script, respond in Hindi.",
    'en': "",
}

# ── Fallback rule-based responses ─────────────────────────────────────────────
FALLBACK_RESPONSES = {
    'en': (
        "I can help you with Indian government schemes for financial assistance and education. "
        "Could you please be more specific? For example:\n"
        "• 'Am I eligible for PM Mudra Yojana?'\n"
        "• 'Documents needed for National Scholarship'\n"
        "• 'How to apply for Atal Pension Yojana?'"
    ),
    'te': (
        "నేను ఆర్థిక సహాయం మరియు విద్యకు సంబంధించిన ప్రభుత్వ పథకాల సహాయం చేయగలను. "
        "దయచేసి మరింత స్పష్టంగా అడగండి."
    ),
    'kn': (
        "ನಾನು ಆರ್ಥಿಕ ನೆರವು ಮತ್ತು ಶಿಕ್ಷಣ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. "
        "ದಯವಿಟ್ಟು ಹೆಚ್ಚು ನಿರ್ದಿಷ್ಟವಾಗಿ ಕೇಳಿ."
    ),
    'hi': (
        "मैं वित्तीय सहायता और शिक्षा से संबंधित सरकारी योजनाओं में मदद कर सकता हूँ। "
        "कृपया अधिक विशिष्ट रूप से पूछें।"
    ),
}


def get_response(message: str, lang: str = 'en') -> str:
    """Basic Gemini response without document context."""
    return get_response_with_docs(message=message, lang=lang)


def get_response_with_docs(message: str, lang: str = 'en',
                           doc_text: str = '', profile_context: str = '') -> str:
    """
    Get AI response from Gemini with document vault context and user profile.
    Falls back to rule-based on error.
    """
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'

    try:
        lang_hint = LANG_HINTS.get(safe_lang, "")

        # Build context sections
        context_parts = [SYSTEM_PROMPT]

        if lang_hint:
            context_parts.append(lang_hint)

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
    Generate a personalized step-by-step application guide for a scheme.
    Takes into account the user's profile and uploaded documents.
    """
    safe_lang = lang if lang in ('en', 'te', 'kn', 'hi') else 'en'
    lang_hint = LANG_HINTS.get(safe_lang, "")

    try:
        prompt_parts = [
            "You are CivicAI, an expert on Indian government schemes.",
            lang_hint,
            f"\nGenerate a clear, personalized step-by-step guide for applying to: {scheme_name}",
        ]

        if scheme_details and scheme_details != scheme_name:
            prompt_parts.append(f"\nScheme details: {scheme_details}")

        if profile_context:
            prompt_parts.append(f"\nApplicant profile: {profile_context}")

        if doc_text:
            prompt_parts.append(
                f"\nDocuments already uploaded by the user:\n{doc_text[:2000]}\n"
                f"Mention which required documents they already have and which ones they still need."
            )

        prompt_parts.append(
            "\nProvide:\n"
            "1. Quick eligibility check based on their profile\n"
            "2. Documents they already have vs still need\n"
            "3. Step-by-step application process (numbered)\n"
            "4. Official portal link and helpline\n"
            "5. Expected timeline\n"
            "Keep it practical and concise. Respond in the same language as the UI hint above."
        )

        full_prompt = "\n".join(prompt_parts)
        response    = _gemini_model.generate_content(full_prompt)
        return response.text.strip()

    except Exception as e:
        print(f"[Gemini apply-guide error] {e}")
        return (
            f"To apply for {scheme_name}, please visit the official government portal "
            f"or your nearest Common Service Centre (CSC). Helpline: 1800-11-0001"
        )


def _fallback_response(message: str, lang: str) -> str:
    """Simple keyword fallback if Gemini is unavailable."""
    msg = message.lower()

    if any(w in msg for w in ['mudra', 'loan', 'business']):
        return (
            "PM Mudra Yojana offers collateral-free loans up to ₹10 lakh for small businesses. "
            "Apply at any bank or mudra.org.in"
        )
    if any(w in msg for w in ['scholarship', 'nsp', 'education', 'student']):
        return (
            "National Scholarship Portal (NSP) offers up to ₹50,000/year for SC/ST/OBC students "
            "with family income below ₹2.5 lakh. Apply at scholarships.gov.in"
        )
    if any(w in msg for w in ['pension', 'atal', 'retirement']):
        return (
            "Atal Pension Yojana guarantees ₹1,000–5,000/month pension after age 60 "
            "for workers aged 18–40. Enroll at your bank."
        )
    if any(w in msg for w in ['kisan', 'farmer', 'agriculture']):
        return (
            "PM Kisan gives ₹6,000/year to small farmers in 3 installments. "
            "Register at pmkisan.gov.in or nearest CSC."
        )
    if any(w in msg for w in ['ration', 'food', 'pds', 'anna']):
        return (
            "To apply for a Ration Card:\n"
            "1. Visit your nearest Tehsil/Block office or State Food Department portal\n"
            "2. Fill the ration card application form\n"
            "3. Submit documents: Aadhaar card, address proof, income proof, family photo\n"
            "4. For existing NFSA beneficiaries — collect free grain at your Fair Price Shop\n"
            "Helpline: 1967"
        )
    if any(w in msg for w in ['hello', 'hi', 'namaste', 'నమస్కారం', 'ನಮಸ್ಕಾರ', 'नमस्ते']):
        return FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['en'])

    return FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['en'])
