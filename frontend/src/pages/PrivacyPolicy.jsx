import { ArrowLeft } from 'lucide-react'

const LAST_UPDATED = '9 December 2026'
const CONTACT_EMAIL = 'support@civicai.in'

export default function PrivacyPolicy({ onBack }) {
  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-300">
      {/* Header */}
      <div className="border-b border-white/5 px-6 sm:px-10 py-4 flex items-center gap-4 sticky top-0 bg-[#0B0F14]/95 backdrop-blur-sm z-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back
        </button>
        <span className="text-white font-semibold text-sm">Privacy Policy</span>
      </div>

      <div className="max-w-3xl mx-auto px-6 sm:px-10 py-12 space-y-10">

        <div>
          <h1 className="text-xl font-bold text-white mb-2">Privacy Policy</h1>
          <p className="text-slate-500 text-sm">Last updated: {LAST_UPDATED}</p>
        </div>

        <Section title="1. Overview">
          <p>
            CivicAI ("the Application", "we", "us") is a citizen-assistance tool that helps
            Indian citizens discover and apply for central government schemes. This Privacy Policy
            explains what personal data we collect, how we use it, and your rights in relation to it.
          </p>
          <p className="mt-3">
            By creating an account or using the Application, you agree to the practices described
            in this Policy. If you do not agree, do not use the Application.
          </p>
        </Section>

        <Section title="2. Data We Collect">
          <Subsection title="2.1 Account registration">
            <p>When you register, we collect:</p>
            <ul>
              <li>Full name</li>
              <li>Email address</li>
              <li>Password (stored as a PBKDF2-SHA256 hash — never in plain text)</li>
              <li>Phone number (optional)</li>
              <li>State of residence (optional)</li>
              <li>Date of birth (optional)</li>
              <li>Social category — General, OBC, SC, or ST (optional)</li>
            </ul>
          </Subsection>
          <Subsection title="2.2 Documents you upload">
            <p>
              You may upload documents such as Aadhaar cards, income certificates, and bank passbooks
              to the Document Vault. These files are stored on the server that hosts this Application.
              We extract text from them (using PDF parsing or OCR) solely to help the AI assistant
              give you more accurate eligibility answers.
            </p>
          </Subsection>
          <Subsection title="2.3 Chat messages">
            <p>
              Your messages to the AI assistant and the AI responses are stored in our database so
              you can reload your chat history. Messages are associated with your user account.
            </p>
          </Subsection>
          <Subsection title="2.4 Eligibility checks">
            <p>
              The inputs you provide when running an eligibility check (age, income, category, state)
              are logged alongside the results for the purpose of improving the matching algorithm.
            </p>
          </Subsection>
          <Subsection title="2.5 Technical data">
            <p>
              Standard server logs may record IP addresses, browser type, and request timestamps.
              We do not set advertising cookies or use third-party tracking pixels.
            </p>
          </Subsection>
        </Section>

        <Section title="3. How We Use Your Data">
          <ul>
            <li>To authenticate you and secure your account.</li>
            <li>To personalise eligibility results and AI responses based on your profile.</li>
            <li>To answer chat questions and generate scheme application guides using an AI model,
              accessed through OpenRouter. Your question, profile context and extracted document text
              may be sent to the AI provider as part of a prompt. OpenRouter's data handling is governed by their{' '}
              <a
                href="https://openrouter.ai/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:underline"
              >
                Privacy Policy
              </a>.
            </li>
            <li>To display your chat history on request.</li>
            <li>To improve scheme matching accuracy over time.</li>
          </ul>
          <p className="mt-3">
            We do not sell your data to any third party. We do not use your data for advertising.
          </p>
        </Section>

        <Section title="4. Data Storage and Security">
          <ul>
            <li>User account data, chat history and document metadata are stored in a SQLite database
              on the server running this Application.</li>
            <li>Uploaded files are stored on the same server. Each document can be protected with its own
              password, which is checked by the server before the file can be opened.</li>
            <li>Passwords are never stored in plain text. We use PBKDF2-SHA256 with a random 16-byte salt.</li>
            <li>Sign-in sessions use signed tokens that expire after 7 days and are invalidated when you
              change your password.</li>
            <li>When deployed publicly, the Application must be served over HTTPS so data is encrypted in transit.</li>
          </ul>
          <p className="mt-3">
            No security system is infallible. We recommend you do not upload documents containing
            information you would not want disclosed in the event of a data breach.
          </p>
        </Section>

        <Section title="5. Data Retention">
          <p>
            We retain your account data and associated records for as long as your account is active.
            If you request deletion of your account, we will delete or anonymise your personal data
            within 30 days, except where retention is required by applicable law.
          </p>
        </Section>

        <Section title="6. Your Rights">
          <p>You have the right to:</p>
          <ul>
            <li>Access the personal data we hold about you.</li>
            <li>Correct inaccurate data via the Profile page.</li>
            <li>Delete your account and all associated data at any time from the Profile page.</li>
            <li>Withdraw consent to data processing, which will require account deletion.</li>
          </ul>
          <p className="mt-3">
            To exercise any of these rights, email us at{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:underline">
              {CONTACT_EMAIL}
            </a>.
          </p>
        </Section>

        <Section title="7. Third-Party Services">
          <p>The Application uses the following third-party services:</p>
          <ul>
            <li>
              <strong className="text-white">OpenRouter</strong> — routes AI requests to the configured language
              model (by default Google Gemini 2.0 Flash). Queries including partial profile context and
              document text are sent to this service.
            </li>
          </ul>
          <p className="mt-3">
            We do not integrate analytics services (e.g. Google Analytics), advertising networks,
            or social media SDKs.
          </p>
        </Section>

        <Section title="8. Children">
          <p>
            The Application is not directed at children under the age of 13. We do not knowingly
            collect personal data from children under 13. If you believe we have inadvertently
            collected such data, please contact us for prompt deletion.
          </p>
        </Section>

        <Section title="9. Changes to This Policy">
          <p>
            We may update this Policy from time to time. When we do, we will update the "Last updated"
            date above. Continued use of the Application after changes constitutes acceptance of the
            revised Policy.
          </p>
        </Section>

        <Section title="10. Contact">
          <p>
            Questions or concerns about this Policy should be directed to{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:underline">
              {CONTACT_EMAIL}
            </a>.
          </p>
        </Section>

      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="text-white font-semibold text-sm mb-3 pb-2 border-b border-white/5">{title}</h2>
      <div className="text-slate-400 text-sm leading-relaxed space-y-2">
        {children}
      </div>
    </section>
  )
}

function Subsection({ title, children }) {
  return (
    <div className="mt-3">
      <h3 className="text-slate-300 font-medium text-xs mb-1.5">{title}</h3>
      <div className="text-slate-400 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1">
        {children}
      </div>
    </div>
  )
}
