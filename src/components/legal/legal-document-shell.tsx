import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface LegalDocumentShellProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  activePath: "/privacy-policy" | "/terms" | "/disclosures";
  children: React.ReactNode;
}

const LEGAL_LINKS = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/disclosures", label: "Risk & Regulatory Disclosures" },
] as const;

export function LegalDocumentShell({
  title,
  subtitle,
  lastUpdated,
  activePath,
  children,
}: LegalDocumentShellProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-4 border-b pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" size="sm" asChild className="-ml-2 gap-1.5">
            <Link href="/">
              <ArrowLeft className="size-4" />
              Back to Home
            </Link>
          </Button>
          <Badge variant="outline" className="gap-1.5 font-mono text-xs">
            <FileText className="size-3" />
            Effective: {lastUpdated}
          </Badge>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {LEGAL_LINKS.map((item) => (
            <Button
              key={item.href}
              variant={item.href === activePath ? "default" : "outline"}
              size="xs"
              asChild
            >
              <Link href={item.href}>{item.label}</Link>
            </Button>
          ))}
        </div>
      </div>

      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground [&_h2]:mb-2.5 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </article>
    </div>
  );
}
