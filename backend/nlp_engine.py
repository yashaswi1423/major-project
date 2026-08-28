"""
CivicAI NLP Engine ΓÇö powered by Google Gemini 2.5 Flash
Falls back to rule-based responses if Gemini is unavailable.
"""

import os
import re
import google.generativeai as genai

# ΓöÇΓöÇ Gemini setup ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL   = "gemini-3.6-flash"

genai.configure(api_key=GEMINI_API_KEY)
_gemini_model = genai.GenerativeModel(GEMINI_MODEL)

# ΓöÇΓöÇ System prompt ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
SYSTEM_PROMPT = """You are CivicAI, an intelligent assistant for Indian government services.
Your focus areas are:
1. Financial schemes ΓÇö PM Mudra Yojana, Atal Pension Yojana, PM Jeevan Jyoti Bima, PM Suraksha Bima, Stand Up India, Startup India Seed Fund, PM SVANidhi, DDU-GKY, PM Kisan, PM Fasal Bima, Jal Jeevan Mission, PM Ujjwala, PM Garib Kalyan Anna Yojana, NSAP
2. Educational schemes ΓÇö National Scholarship Portal (NSP), PM Scholarship Scheme (PMSS), Beti Bachao Beti Padhao, Sukanya Samriddhi Yojana, National Apprenticeship Promotion Scheme

Rules:
- Answer concisely and clearly
- Always mention eligibility criteria, required documents, and how to apply when relevant
- If asked about a scheme outside your focus (housing, health), briefly mention it but redirect to financial/educational schemes
- Use bullet points for lists
- Include helpline numbers and portal links when available
- Be empathetic and helpful ΓÇö users are ordinary Indian citizens
- Support questions in English, Hindi (αñ╣αñ┐αñéαñªαÑÇ), Telugu (α░ñα▒åα░▓α▒üα░ùα▒ü), and Kannada (α▓òα▓¿α│ìα▓¿α▓í)
- Always respond in the SAME language the user wrote in
- Keep responses under 300 words unless more detail is specifically requested
"""

# ΓöÇΓöÇ Language detection hint ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
LANG_HINTS = {
    'te': "The user is using Telugu language UI. If the message contains Telugu script or seems to be about Telugu-speaking regions, respond in Telugu.",
    'kn': "The user is using Kannada language UI. If the message contains Kannada script or seems to be about Karnataka, respond in Kannada.",
    'hi': "The user is using Hindi language UI. If the message contains Hindi/Devanagari script, respond in Hindi.",
    'en': "",
}

# ΓöÇΓöÇ Fallback rule-based responses ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
FALLBACK_RESPONSES = {
    'en': "I can help you with Indian government schemes for financial assistance and education. Could you please be more specific? For example:\nΓÇó 'Am I eligible for PM Mudra Yojana?'\nΓÇó 'Documents needed for National Scholarship'\nΓÇó 'How to apply for Atal Pension Yojana?'",
    'te': "α░¿α▒çα░¿α▒ü α░åα░░α▒ìα░Ñα░┐α░ò α░╕α░╣α░╛α░»α░é α░«α░░α░┐α░»α▒ü α░╡α░┐α░ªα▒ìα░»α░òα▒ü α░╕α░éα░¼α░éα░ºα░┐α░éα░Üα░┐α░¿ α░¬α▒ìα░░α░¡α▒üα░ñα▒ìα░╡ α░¬α░Ñα░òα░╛α░▓α▒ìα░▓α▒ï α░╕α░╣α░╛α░»α░é α░Üα▒çα░»α░ùα░▓α░¿α▒ü. α░ªα░»α░Üα▒çα░╕α░┐ α░«α░░α░┐α░éα░ñ α░╕α▒ìα░¬α░╖α▒ìα░ƒα░éα░ùα░╛ α░àα░íα░ùα░éα░íα░┐.",
    'kn': "α▓¿α▓╛α▓¿α│ü α▓åα▓░α│ìα▓Ñα▓┐α▓ò α▓¿α│åα▓░α▓╡α│ü α▓«α▓ñα│ìα▓ñα│ü α▓╢α▓┐α▓òα│ìα▓╖α▓ú α▓»α│ïα▓£α▓¿α│åα▓ùα▓│ α▓¼α▓ùα│ìα▓ùα│å α▓╕α▓╣α▓╛α▓» α▓«α▓╛α▓íα▓¼α▓▓α│ìα▓▓α│å. α▓ªα▓»α▓╡α▓┐α▓ƒα│ìα▓ƒα│ü α▓╣α│åα▓Üα│ìα▓Üα│ü α▓¿α▓┐α▓ûα▓░α▓╡α▓╛α▓ùα▓┐ α▓òα│çα▓│α▓┐.",
    'hi': "αñ«αÑêαñé αñ╡αñ┐αññαÑìαññαÑÇαñ» αñ╕αñ╣αñ╛αñ»αññαñ╛ αñöαñ░ αñ╢αñ┐αñòαÑìαñ╖αñ╛ αñ╕αÑç αñ╕αñéαñ¼αñéαñºαñ┐αññ αñ╕αñ░αñòαñ╛αñ░αÑÇ αñ»αÑïαñ£αñ¿αñ╛αñôαñé αñ«αÑçαñé αñ«αñªαñª αñòαñ░ αñ╕αñòαññαñ╛ αñ╣αÑéαñüαÑñ αñòαÑâαñ¬αñ»αñ╛ αñàαñºαñ┐αñò αñ╡αñ┐αñ╢αñ┐αñ╖αÑìαñƒ αñ░αÑéαñ¬ αñ╕αÑç αñ¬αÑéαñ¢αÑçαñéαÑñ",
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
        return f"To apply for {scheme_name}, please visit the official government portal or your nearest Common Service Centre (CSC). Helpline: 1800-11-0001"


def _fallback_response(message: str, lang: str) -> str:
    """Simple keyword fallback if Gemini is unavailable."""
    msg = message.lower()

    if any(w in msg for w in ['mudra', 'loan', 'business']):
        return "PM Mudra Yojana offers collateral-free loans up to Γé╣10 lakh for small businesses. Apply at any bank or mudra.org.in"
    if any(w in msg for w in ['scholarship', 'nsp', 'education', 'student']):
        return "National Scholarship Portal (NSP) offers up to Γé╣50,000/year for SC/ST/OBC students with family income below Γé╣2.5 lakh. Apply at scholarships.gov.in"
    if any(w in msg for w in ['pension', 'atal', 'retirement']):
        return "Atal Pension Yojana guarantees Γé╣1,000ΓÇô5,000/month pension after age 60 for workers aged 18ΓÇô40. Enroll at your bank."
    if any(w in msg for w in ['kisan', 'farmer', 'agriculture']):
        return "PM Kisan gives Γé╣6,000/year to small farmers in 3 installments. Register at pmkisan.gov.in or nearest CSC."
    if any(w in msg for w in ['hello', 'hi', 'namaste', 'α░¿α░«α░╕α▒ìα░òα░╛α░░α░é', 'α▓¿α▓«α▓╕α│ìα▓òα▓╛α▓░', 'αñ¿αñ«αñ╕αÑìαññαÑç']):
        return FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['en'])

    return FALLBACK_RESPONSES.get(lang, FALLBACK_RESPONSES['en'])

