import Link from "next/link";
import { Building2, Landmark, Mail, Phone, ShieldCheck } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export function SiteFooter({
  variant = "default",
}: {
  variant?: "default" | "obsidian";
}) {
  const isObsidian = variant === "obsidian";

  return (
    <footer
      className={
        isObsidian
          ? "dark border-t border-zinc-800 bg-black text-zinc-400"
          : "border-t bg-muted/25"
      }
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Landmark className="size-4" />
              </span>
              <span>Meridian Capital</span>
            </Link>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Institutional investment management and client portfolio reporting platform.
              All investments are subject to mandate terms, lock-in schedules, and market risk.
            </p>
            <div
              className={
                isObsidian
                  ? "inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300"
                  : "inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground"
              }
            >
              <ShieldCheck className="size-3.5 text-foreground" />
              256-bit TLS · Segregated Client Ledgers
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Platform
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/#how-it-works" className="text-muted-foreground hover:text-foreground">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#investment-plans" className="text-muted-foreground hover:text-foreground">
                  Investment Strategies
                </Link>
              </li>
              <li>
                <Link href="/#security" className="text-muted-foreground hover:text-foreground">
                  Security & Custody
                </Link>
              </li>
              <li>
                <Link href="/login" className="text-muted-foreground hover:text-foreground">
                  Investor Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="text-muted-foreground hover:text-foreground">
                  Open Account
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Legal & Compliance
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/privacy-policy" className="text-muted-foreground hover:text-foreground">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-muted-foreground hover:text-foreground">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link href="/disclosures" className="text-muted-foreground hover:text-foreground">
                  Risk & Regulatory Disclosures
                </Link>
              </li>
            </ul>
          </div>

          <div
            className={
              isObsidian
                ? "space-y-3 rounded-xl border border-zinc-800 bg-[#0A0A0A] p-4 text-xs"
                : "space-y-3 rounded-xl border bg-background p-4 text-xs"
            }
          >
            <h3 className="flex items-center gap-1.5 font-semibold tracking-wider text-foreground uppercase">
              <Building2 className="size-3.5 text-muted-foreground" />
              Corporate & Grievance Details
            </h3>
            <dl className="space-y-2 text-muted-foreground">
              <div>
                <dt className="font-medium text-foreground">Registered Entity</dt>
                <dd>[Registered Corporate Entity Name Pvt. Ltd.]</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">CIN / Registration No.</dt>
                <dd className="font-mono">[CIN: U67190MH2026PTC000000]</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Business / Virtual Office Address</dt>
                <dd>
                  [Suite / Floor No., Business Tower, Bandra-Kurla Complex, Mumbai, Maharashtra
                  400051, India]
                </dd>
              </div>
              <div className="border-t pt-2">
                <dt className="font-medium text-foreground">Grievance Officer</dt>
                <dd>[Grievance Officer Full Name, Chief Compliance Officer]</dd>
                <dd className="mt-1 flex items-center gap-1.5">
                  <Mail className="size-3 shrink-0" />
                  <span>[grievance@registered-entity-domain.com]</span>
                </dd>
                <dd className="mt-0.5 flex items-center gap-1.5">
                  <Phone className="size-3 shrink-0" />
                  <span>[+91-22-0000-0000 · Mon–Fri 09:30–18:00 IST]</span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} [Registered Corporate Entity Name Pvt. Ltd.]. All rights
            reserved.
          </p>
          <p className="max-w-xl sm:text-right">
            Disclaimer: Target yields are illustrative and non-guaranteed. Capital deployment
            requires completed KYC verification.
          </p>
        </div>
      </div>
    </footer>
  );
}
