import Link from "next/link";
import { Landmark, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export async function SiteHeader() {
  const session = await auth().catch(() => null);
  const user = session?.user;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Landmark className="size-4" />
            </span>
            <span>
              Meridian{" "}
              <span className="font-serif font-normal italic text-muted-foreground">
                Capital
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 text-sm md:flex">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#packages">Strategies</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#how-it-works">How It Works</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/#security">Security</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/disclosures">Disclosures</Link>
            </Button>
            {user && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard">Client Portal</Link>
              </Button>
            )}
            {user?.role === "ADMIN" && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin">Admin Console</Link>
              </Button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {user ? (
            <>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-sm text-muted-foreground">
                  {user.name ?? user.email}
                </span>
                <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                  {user.role}
                </Badge>
                <Badge
                  variant={user.kycStatus === "VERIFIED" ? "outline" : "destructive"}
                  className="gap-1"
                >
                  <ShieldCheck className="size-3" />
                  KYC {user.kycStatus}
                </Badge>
              </div>
              <SignOutButton />
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Investor Login</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Open Account</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
