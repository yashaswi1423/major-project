# CivicAI — Flow Diagrams

---

## Level 0 — Application Flow (System Overview)

```mermaid
flowchart TD
    U([🧑 Citizen / User])
    A([⚙️ Admin])

    subgraph FRONTEND["Frontend — React + Vite"]
        L[Landing Page]
        AUTH[Auth — Register / Login]
        APP[Main App Shell\nSidebar + Views]
    end

    subgraph BACKEND["Backend — Flask + Python"]
        API[REST API\nFlask Server :5000]
        NLP[NLP Engine\nKeyword answers + OpenRouter LLM]
        OCR[Document Parser\nPyPDF2 + Tesseract OCR]
        SCH[Scheme Engine\nschemes.json × 23 schemes]
        APJ[APScheduler\nDeadline Notifier]
    end

    subgraph DATA["Data Layer — SQLite (civicai.db)"]
        DB[(Database\nusers · chat_history · documents\neligibility_checks · saved_schemes\nnotifications)]
        FS[File Storage\nUploads folder]
    end

    U -->|Visit| L
    L -->|Enter app| AUTH
    AUTH -->|Authenticated session| APP
    APP <-->|API calls over HTTP| API
    A -->|/admin| API

    API --> NLP
    API --> OCR
    API --> SCH
    API --> APJ
    API <--> DB
    OCR <--> FS
    APJ --> DB

    style FRONTEND fill:#1a2035,stroke:#3b82f6,color:#e2e8f0
    style BACKEND fill:#1a2035,stroke:#8b5cf6,color:#e2e8f0
    style DATA fill:#1a2035,stroke:#10b981,color:#e2e8f0
```

---

## Level 1 — Module Deep-Dives

---

### 1. Authentication Module

```mermaid
sequenceDiagram
    actor User
    participant Frontend as Auth.jsx
    participant API as Flask /api/auth/*
    participant DB as SQLite users table

    User->>Frontend: Fill name / email / password
    Frontend->>API: POST /api/auth/register
    API->>API: Validate fields, check length
    API->>DB: SELECT where email = ?
    DB-->>API: existing user?
    alt Email already taken
        API-->>Frontend: 409 error message
    else New user
        API->>API: hash_password (pbkdf2:sha256)
        API->>DB: INSERT user row (uuid, name, email, hash, …)
        API->>API: sign session token (itsdangerous, 7 days)
        API-->>Frontend: { success, user_id, name, email, token }
        Frontend->>Frontend: localStorage.setItem civicai_user (incl. token)
        Frontend->>Frontend: Navigate to Dashboard
    end

    User->>Frontend: Fill email + password
    Frontend->>API: POST /api/auth/login
    API->>DB: SELECT * where email = ?
    DB-->>API: user row
    API->>API: check_password_hash
    alt Wrong email/password (5 failures → 10 min lockout)
        API-->>Frontend: 401 Incorrect email or password
    else OK
        API-->>Frontend: User object + signed token
        Frontend->>Frontend: setUser + localStorage persist
    end

    Note over Frontend,API: Every later request sends "Authorization: Bearer token".<br/>The server takes the user id from the token, never from the request body.<br/>Changing the password invalidates older tokens.
```

---

### 2. Chat Module (AI Assistant)

```mermaid
flowchart TD
    A[User types message\nor speaks via mic] --> B{Voice input?}
    B -->|Yes| C[Web Speech API\nSpeechRecognition\nlang = te-IN / hi-IN / kn-IN / en-IN]
    C --> D[Transcript → input field]
    B -->|No| D

    D --> E[sendMessage]
    E --> F[Append user bubble to UI]
    E --> G[POST /api/chat\n{ message, lang } + Bearer token]

    G --> H[Flask chat endpoint]
    H --> H1[get_user_documents_text\nread extracted_text from DB]
    H --> H2[Fetch user profile from DB\nname · category · state · dob]
    H1 & H2 --> I[get_response_with_docs]
    I --> I0{Doc question or\nkeyword match?}
    I0 -->|Yes| J0[Instant built-in answer]
    I0 -->|No / non-English| I1[System prompt:\n• CivicAI civic assistant\n• Scheme knowledge base\n• Doc context injected\n• Lang = te/hi/kn/en]
    I1 --> J[OpenRouter LLM reply\n(default: Gemini 2.0 Flash)]
    J0 --> K
    J --> K[INSERT user + ai rows\ninto chat_history]
    K --> L[Return response JSON]

    L --> M[Append AI bubble to UI]
    M --> N[Auto-scroll to bottom]

    O[History button] --> P[GET /api/chat/history\nlast 50 rows reversed]
    P --> Q[Map to message objects\nfromHistory=true]
    Q --> M
```

---

### 3. Document Vault Module

```mermaid
flowchart TD
    A[User drops file\nor clicks Upload] --> B[uploadFile]
    B --> C[FormData POST\n/api/documents/upload]
    C --> D[Flask: check extension + file signature\npdf · jpg · jpeg · png, max 10 MB]
    D --> E[uuid filename → save to disk]
    E --> F{File type?}

    F -->|PDF| G[PyPDF2 PdfReader\nextract text page by page]
    F -->|Image| H{Tesseract available?}
    H -->|Yes| I[pytesseract OCR\neng+hin+tel+kan]
    H -->|No| J[No text stored\nfile kept for viewing]
    G & I & J --> K[extracted_text up to 5000 chars]

    K --> L[INSERT into documents\n{ id, user_id, name, filename, size,\nstatus=pending, extracted_text,\npassword_hash }]
    L --> M[Return doc metadata to UI]
    M --> N[fetchDocs → refresh grid]

    N --> O[Doc Card shown in grid]
    O --> P{User action?}
    P -->|View| Q0[POST /api/documents/id/unlock\n{ password } — checked on server]
    Q0 --> Q[Signed view link valid 10 min\nDocPreviewModal opens]
    Q --> R{PDF?}
    R -->|Yes| S[iframe src=/api/documents/id/view?vt=...]
    R -->|Image| T[img src=/api/documents/id/view?vt=...]
    P -->|Delete| U[DELETE /api/documents/id]
    U --> V[Remove from disk + SQLite]
    V --> N
```

---

### 4. Eligibility Checker Module

```mermaid
flowchart TD
    A[User fills form\nage · income · category\nstate · gender · education] --> B[handleCheck]
    B --> C[POST /api/eligibility\n+ Bearer token]

    C --> D[Flask: load schemes.json\n23 schemes, filter to 6 focused categories]
    D --> E[get_user_context\ncheck user's documents for\naadhaar · income cert · caste cert\nland docs · bank passbook · ration card]

    E --> F[Loop each scheme]
    F --> G{Age range check\nmin_age ≤ age ≤ max_age}
    G -->|Fail| F
    G -->|Pass| H{Income ≤ max_income?}
    H -->|Fail| F
    H -->|Pass| I{Category match?}
    I -->|Fail| F
    I -->|Pass| J{Gender match\nif scheme has gender constraint}
    J -->|Fail| F
    J -->|Pass| K[Score = 70 + income_ratio × 25\n+ doc_boost up to +11]

    K --> L[Build scheme result:\nready_docs · missing_docs\ndoc_readiness · match%]
    L --> F

    F --> M[Sort by match desc]
    M --> N[INSERT eligibility_checks\nrow in SQLite]
    N --> O[Return { count, schemes, context }]

    O --> P[Results shown in UI\nwith search + category filter tabs]
    P --> Q[User clicks scheme card]
    Q --> R[SchemeModal opens\neligibility criteria · required docs\nhow to apply]
    R --> S{Generate AI Guide?}
    S -->|Yes| T[POST /api/scheme/apply-guide\nLLM generates personalised steps]
    T --> R

    Q --> U{Bookmark?}
    U -->|Save| V[POST /api/saved-schemes]
    U -->|Unsave| W[DELETE /api/saved-schemes/name]
    V & W --> X[Update savedSchemes state\nBookmark icon toggles]
```

---

### 5. Notifications Module

```mermaid
flowchart TD
    subgraph Backend["Backend — Notifications"]
        A[APScheduler Job\nruns daily at 08:00] --> B[Loop SCHEME_DEADLINES list\n5 national scheme deadlines]
        B --> C[SELECT all users from SQLite]
        C --> D[For each user:\ncheck if notification\nalready exists today]
        D -->|Not sent yet| E[INSERT notification row\n{ id, user_id, type=deadline,\ntitle, message, read=false }]
        D -->|Already sent| F[Skip]
    end

    subgraph Frontend["Frontend — Notifications.jsx"]
        G[Bell icon in Sidebar] --> H[onClick → setOpen toggle]
        H --> I[GET /api/notifications\n+ Bearer token]
        I --> J[Render list\ndeadline · tip · scheme · info types]
        J --> K{User clicks notification}
        K --> L[PUT /api/notifications/id/read]
        L --> M[Mark read locally\nremove blue dot]

        K2[Mark All Read button] --> N[PUT /api/notifications/read-all]
        N --> O[All notifications read]
    end

    E --> I
```

---

### 6. Saved Schemes Module

```mermaid
flowchart LR
    A[EligibilityChecker\nscheme result card] -->|Bookmark icon click| B[handleToggleSave]
    B --> C{Already saved?}
    C -->|No| D[POST /api/saved-schemes\n{ scheme JSON } + Bearer token]
    C -->|Yes| E[DELETE /api/saved-schemes/name\n+ Bearer token]
    D & E --> F[Update savedSchemes\nstring array state]
    F --> G[Icon toggles:\nBookmark → BookmarkCheck]

    H[Sidebar → Saved Schemes nav] --> I[SavedSchemes.jsx]
    I --> J[GET /api/saved-schemes\n+ Bearer token]
    J --> K[Parse scheme_data JSON\nfor each row]
    K --> L[Render saved scheme cards]
    L --> M{User action?}
    M -->|Click card| N[SchemeDetailModal\nwith AI guide option]
    M -->|BookmarkX icon| O[DELETE /api/saved-schemes/name]
    O --> P[Remove from list]
    M -->|External link| Q[Open scheme portal]
```

---

### 7. Admin Analytics Module

```mermaid
flowchart TD
    A[Admin Login\nusername + password] --> B[POST /api/admin/login]
    B --> C{Credentials valid?}
    C -->|No| D[401 error]
    C -->|Yes| E[Return signed admin token\nvalid 8 hours]
    E --> F[sessionStorage.setItem admin_token]

    F --> G[Admin Portal loads]
    G --> H[GET /api/admin/stats\nX-Admin-Token header]
    H --> I[SQLite COUNT queries\nusers · chats · docs · elig]
    I --> J[4 StatCards shown]

    G --> K[GET /api/admin/analytics]
    K --> L[Query users table\ngroup by day for last 7 days]
    K --> M[Query chat_history\ngroup by day for last 7 days]
    K --> N[Count category distribution\namong all users]
    K --> O[Top 5 states by user count]

    L --> P[MiniBarChart: Registrations]
    M --> Q[MiniBarChart: Chat Volume]
    N --> R[Category progress bars]
    O --> S[Top States ranked list]
```

---

### 8. PWA / Offline Module

```mermaid
flowchart TD
    A[Browser first visits app] --> B[index.html loads\nregisters Service Worker sw.js]
    B --> C[SW installs:\ncaches core assets\nindex.html · main JS · main CSS]

    D[User navigates] --> E{Network available?}
    E -->|Online| F[Fetch from network\ncache response]
    E -->|Offline| G{Asset in cache?}
    G -->|Yes| H[Serve from cache\napp shell loads]
    G -->|No| I[Show offline fallback]

    J[manifest.json] --> K[Browser prompts\nAdd to Home Screen]
    K --> L[App installs as PWA\nstandalone window, no browser bar]
```

---

## Summary Table

| Module | Frontend Component | Backend Route(s) | Database Table(s) |
|---|---|---|---|
| Auth | `Auth.jsx` | `/api/auth/*` | `users` |
| Chat + History | `ChatWindow.jsx` | `/api/chat`, `/api/chat/history` | `chat_history` |
| Document Vault | `DocumentVault.jsx` | `/api/documents/*` | `documents` |
| Eligibility Checker | `EligibilityChecker.jsx` | `/api/eligibility`, `/api/scheme/apply-guide` | `eligibility_checks` |
| Saved Schemes | `SavedSchemes.jsx` + `EligibilityChecker.jsx` | `/api/saved-schemes/*` | `saved_schemes` |
| Notifications | `Notifications.jsx` (in Sidebar) | `/api/notifications/*` | `notifications` |
| Dashboard | `Dashboard.jsx` | `/api/dashboard/stats` | *(reads multiple tables)* |
| Admin Portal | `Admin.jsx` | `/api/admin/*` | *(all tables)* |
| Voice Input | `ChatWindow.jsx` | *(client-side Web Speech API)* | — |
| PWA | `sw.js` + `manifest.json` | — | — |
