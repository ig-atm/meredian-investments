import type { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/legal-document-shell";

export const metadata: Metadata = {
  title: "Risk & Regulatory Disclosures | Meridian Capital",
  description:
    "Important investment risk disclosures, return disclaimers, custody segregation, and compliance governance.",
};

export default function DisclosuresPage() {
  return (
    <LegalDocumentShell
      title="Risk & Regulatory Disclosures"
      subtitle="Mandatory disclosures regarding market risk, indicative return projections, liquidity constraints, and segregated custody."
      lastUpdated="December 9, 2026"
      activePath="/disclosures"
    >
      <section>
        <h2>1. No Guarantee of Principal or Returns</h2>
        <p>
          All investment strategies displayed on the Meridian Capital platform — including target
          annualized ROI percentages and interactive calculator projections — are indicative
          estimates based on historical mandate performance and current yield structures.{" "}
          <strong>Past performance does not guarantee future results</strong>, and investments carry
          market, credit, interest-rate, and liquidity risks.
        </p>
      </section>

      <section>
        <h2>2. Strategy Risk Tiers & Liquidity Lock-In</h2>
        <ul>
          <li>
            <strong>LOW Risk (Treasury Liquidity Reserve):</strong> Focused on short-duration
            sovereign bills and money-market instruments; subject to sovereign rate fluctuations and
            stated lock-in windows.
          </li>
          <li>
            <strong>MODERATE Risk (Balanced Multi-Asset Growth):</strong> Combines corporate credit
            and dividend equities; exposed to mark-to-market price volatility over the 12-month
            horizon.
          </li>
          <li>
            <strong>HIGH Risk (Meridian Alpha Private Credit):</strong> Private credit and venture
            tranches carrying borrower default risk, illiquidity during the 24-month lock-in, and
            concentrated sector exposure.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Segregated Client Ledgers & Custody Architecture</h2>
        <p>
          Client capital allocations, accrued yield distributions (<code>RETURN</code>), and
          withdrawal payouts (<code>PAYOUT</code>) are maintained on segregated client-level
          ledgers audited independently of corporate operating accounts. Every ledger credit is
          recorded atomically alongside verifiable gateway order references or internal return batch
          identifiers.
        </p>
      </section>

      <section>
        <h2>4. Regulatory & Payment Compliance Contact</h2>
        <p>
          For regulatory filings, corporate verification, or payment gateway compliance inquiries
          regarding <strong>[Registered Corporate Entity Name Pvt. Ltd.]</strong> (CIN:{" "}
          <code>[U67190MH2026PTC000000]</code>):
        </p>
        <ul className="mt-2">
          <li>
            <strong>Registered Office:</strong> [Registered Virtual Office Business Address]
          </li>
          <li>
            <strong>Grievance & Compliance Officer:</strong> [Grievance Officer Full Name] ·{" "}
            [grievance@registered-entity-domain.com] · [+91-22-0000-0000]
          </li>
        </ul>
      </section>
    </LegalDocumentShell>
  );
}
