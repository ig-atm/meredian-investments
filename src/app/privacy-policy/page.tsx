import type { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/legal-document-shell";

export const metadata: Metadata = {
  title: "Privacy Policy | Meridian Capital",
  description:
    "How Meridian Capital collects, encrypts, processes, and safeguards investor identity and payment records.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentShell
      title="Privacy Policy"
      subtitle="Information collection, KYC verification handling, payment processor disclosures, and data protection standards."
      lastUpdated="December 9, 2026"
      activePath="/privacy-policy"
    >
      <section>
        <h2>1. Data Controller & Corporate Entity</h2>
        <p>
          This Privacy Policy governs the collection and processing of personal and business data
          by <strong>[Registered Corporate Entity Name Pvt. Ltd.]</strong> (CIN:{" "}
          <code>[U67190MH2026PTC000000]</code>), operating the Meridian Capital investment
          management and client portfolio platform at{" "}
          <code>[Registered Virtual Office Business Address]</code>.
        </p>
      </section>

      <section>
        <h2>2. Categories of Information Collected</h2>
        <ul>
          <li>
            <strong>Account & Identity Data:</strong> Full legal name, email address, hashed
            authentication credentials, and role metadata.
          </li>
          <li>
            <strong>KYC & Corporate Verification Records:</strong> Business entity name,
            tax/incorporation identifiers (such as PAN, CIN, EIN, or passport references), and
            compliance verification timestamps.
          </li>
          <li>
            <strong>Financial & Payment Telemetry:</strong> Deposit amounts, currency, Razorpay
            gateway order and payment references (<code>gatewayOrderId</code>,{" "}
            <code>gatewayPaymentId</code>), portfolio holdings, and withdrawal instructions. We do
            not store raw card numbers, CVVs, or UPI PINs on our servers.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Purpose of Processing & Payment Gateway Sharing</h2>
        <p>
          We process collected information strictly to authenticate investors, satisfy Know Your
          Customer (KYC) and Anti-Money Laundering (AML) mandates, create and settle authorized
          investment deposits via regulated payment gateway partners (including Razorpay),
          calculate portfolio valuations, and issue statutory transaction statements.
        </p>
      </section>

      <section>
        <h2>4. Security Controls & Retention</h2>
        <p>
          All platform traffic is encrypted via TLS 1.3 and sensitive storage volumes use AES-256
          encryption. Webhook payloads are authenticated via cryptographic HMAC-SHA256 signatures.
          Transaction and KYC records are retained for the statutory compliance period (minimum
          seven years following account closure or final mandate maturity) under applicable
          financial recordkeeping laws.
        </p>
      </section>

      <section>
        <h2>5. Investor Rights & Grievance Redressal</h2>
        <p>
          Investors may request access to, correction of, or statutory export of their profile and
          ledger records by contacting our Grievance Officer:
        </p>
        <ul className="mt-2">
          <li>
            <strong>Grievance Officer:</strong> [Grievance Officer Full Name, Chief Compliance
            Officer]
          </li>
          <li>
            <strong>Email:</strong> [grievance@registered-entity-domain.com]
          </li>
          <li>
            <strong>Telephone:</strong> [+91-22-0000-0000] (Mon–Fri, 09:30–18:00 IST)
          </li>
          <li>
            <strong>Office Address:</strong> [Registered Virtual Office Business Address]
          </li>
        </ul>
      </section>
    </LegalDocumentShell>
  );
}
