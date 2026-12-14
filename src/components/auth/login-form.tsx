"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, KeyRound, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const DEMO_ACCOUNTS = [
  {
    label: "Admin",
    email: "admin@meridiancapital.io",
    password: "AdminPass123!",
    hint: "ADMIN · VERIFIED",
  },
  {
    label: "Client 1",
    email: "alex.morgan@example.com",
    password: "ClientPass123!",
    hint: "CLIENT · VERIFIED",
  },
  {
    label: "Client 2",
    email: "priya.nair@example.com",
    password: "ClientPass123!",
    hint: "CLIENT · PENDING KYC",
  },
] as const;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rawCallback = searchParams.get("callbackUrl");
  const safeCallback =
    rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("//")
      ? rawCallback
      : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid email or password. Please verify your credentials.");
        setIsSubmitting(false);
        return;
      }

      const sessionRes = await fetch("/api/auth/session");
      const session = await sessionRes.json();
      const role = session?.user?.role as string | undefined;

      const defaultDestination = role === "ADMIN" ? "/admin" : "/dashboard";
      const destination =
        safeCallback && !(safeCallback.startsWith("/admin") && role !== "ADMIN")
          ? safeCallback
          : defaultDestination;

      router.push(destination);
      router.refresh();
    } catch {
      setError("Authentication service unavailable. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <KeyRound className="size-5" />
          <CardTitle className="text-xl">Sign in to Meridian Capital</CardTitle>
        </div>
        <CardDescription>
          Access your client portfolio dashboard or administrator console.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="alex.morgan@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex-col items-start gap-3">
        <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
          <span>New to Meridian Capital?</span>
          <Link href="/register" className="font-medium text-foreground underline">
            Open Account
          </Link>
        </div>
        <Separator />
        <div className="w-full space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Seeded local development accounts (click to autofill):
          </p>
          <div className="grid gap-1.5">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto justify-between py-1.5 text-left text-xs"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
              >
                <span className="font-medium">{account.email}</span>
                <span className="text-muted-foreground">{account.hint}</span>
              </Button>
            ))}
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
