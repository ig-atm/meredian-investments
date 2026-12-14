import type { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/legal-document-shell";

export const metadata: Metadata = {
  title: "Terms & Conditions | Meridian Capital",
  description:
    "Platform eligibility, mandatory KYC verification, deposit settlement, lock-in mandates, and fee terms.",
};

export default function TermsPage() {
  return (
    <LegalDocumentShell
      title="Terms & Conditions"
      subtitle="Contractual terms governing investor onboarding, capital allocation, payment gateway settlement, and redemptions."
      lastUpdated="December 9, 2026"
      activePath="/terms"
    >
      <section>
        <h2>1. Acceptance & Entity Information</h2>
        <p>
          By accessing the Meridian Capital platform operated by{" "}
          <strong>[Registered Corporate Entity Name Pvt. Ltd.]</strong> (CIN:{" "}
          <code>[U67190MH2026PTC000000]</code>), you agree to be bound by these Terms &
          Conditions, our Privacy Policy, and our Risk & Regulatory Disclosures.
        </p>
      </section>

      <section>
        <h2>2. Eligibility & Mandatory KYC Gate</h2>
        <p>
          Account registration creates a <code>CLIENT</code> profile in <code>PENDING</code> KYC
          status. Only clients whose submitted identity and business records have been reviewed and
          marked <code>VERIFIED</code> by an authorized administrator are permitted to initiate
          payment gateway deposit orders or receive outgoing withdrawal disbursements.
        </p>
      </section>

      <section>
        <h2>3. Investment Mandates, Lock-In & Settlement</h2>
        <ul>
          <li>
            <strong>Minimum Commitments:</strong> Each investment strategy enforces a published
            minimum principal commitment validated both client-side and server-side prior to order
            creation.
          </li>
          <li>
            <strong>Payment Settlement:</strong> Deposits initiated via Bank Transfer, UPI, or
            NetBanking through our payment gateway partner are recorded as <code>PENDING</code>{" "}
            until cryptographic webhook confirmation updates the ledger to <code>COMPLETED</code>{" "}
            and creates or increments the corresponding <code>PortfolioPosition</code>.
          </li>
          <li>
            <strong>Lock-In Horizons:</strong> Capital allocated to a strategy remains subject to the
            mandate&apos;s stated lock-in period (e.g., 3, 12, or 24 months) from position start
            date.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Fee Schedule & Taxes</h2>
        <p>
          Meridian Capital charges a transparent flat annual management fee of{" "}
          <strong>0.75% per annum</strong> on managed assets, with zero entry or exit loads.
          Applicable statutory taxes, payment gateway convenience charges (if any), and withholding
          taxes (TDS) are borne by the investor in accordance with prevailing tax regulations.
        </p>
      </section>

      <section>
        <h2>5. Withdrawals, Cancellations & Refunds</h2>
        <p>
          Completed investment allocations are governed by the respective strategy&apos;s lock-in
          schedule and cannot be arbitrarily reversed once settled. Failed or uncaptured payment
          orders are automatically marked <code>FAILED</code>; debited amounts for failed orders
          are refunded by the payment gateway to the source bank/UPI account within standard 5–7
          business day banking settlement cycles.
        </p>
      </section>

      <section>
        <h2>6. Governing Law & Grievance Contact</h2>
        <p>
          These Terms are governed by the laws of <strong>[Jurisdiction, e.g., India]</strong>,
          with exclusive jurisdiction vested in the courts of{" "}
          <strong>[City, e.g., Mumbai, Maharashtra]</strong>. Compliance or settlement grievances
          may be directed to <strong>[grievance@registered-entity-domain.com]</strong>.
        </p>
      </section>
    </LegalDocumentShell>
  );
}
