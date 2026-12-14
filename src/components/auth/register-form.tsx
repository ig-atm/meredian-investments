"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, Loader2, ShieldPlus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DOCUMENT_TYPES = [
  "Corporate PAN + Certificate of Incorporation",
  "Corporate EIN + Passport",
  "Individual PAN + Government Photo ID",
] as const;

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [kycEntityName, setKycEntityName] = React.useState("");
  const [kycDocumentType, setKycDocumentType] = React.useState<string>(DOCUMENT_TYPES[0]);
  const [kycDocumentNumber, setKycDocumentNumber] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          kycEntityName,
          kycDocumentType,
          kycDocumentNumber,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Unable to create investor account.");
        setIsSubmitting(false);
        return;
      }

      const loginRes = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (loginRes?.error) {
        router.push("/login");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-lg shadow-sm">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <ShieldPlus className="size-5" />
          <CardTitle className="text-xl">Open an Investor Account</CardTitle>
        </div>
        <CardDescription>
          Register your investor profile and submit initial KYC details for compliance verification.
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="reg-name">Full Legal Name</Label>
              <Input
                id="reg-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-email">Work or Personal Email</Label>
              <Input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@mehtacapital.com"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reg-password">Password (min 8 characters)</Label>
            <Input
              id="reg-password"
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              KYC & Entity Verification (Reviewed by Compliance)
            </p>

            <div className="space-y-2">
              <Label htmlFor="reg-entity">Business / Entity Name (optional)</Label>
              <Input
                id="reg-entity"
                value={kycEntityName}
                onChange={(e) => setKycEntityName(e.target.value)}
                placeholder="Mehta Holdings Pvt Ltd (leave blank for individual)"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="reg-doc-type">Verification Document Type</Label>
                <Select value={kycDocumentType} onValueChange={setKycDocumentType}>
                  <SelectTrigger id="reg-doc-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DOCUMENT_TYPES.map((dt) => (
                      <SelectItem key={dt} value={dt}>
                        {dt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reg-doc-num">PAN / Tax / ID Number</Label>
                <Input
                  id="reg-doc-num"
                  value={kycDocumentNumber}
                  onChange={(e) => setKycDocumentNumber(e.target.value)}
                  placeholder="ABCDE1234F"
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            By opening an account, you acknowledge our{" "}
            <Link href="/terms" className="underline hover:text-foreground">
              Terms & Conditions
            </Link>
            ,{" "}
            <Link href="/privacy-policy" className="underline hover:text-foreground">
              Privacy Policy
            </Link>
            , and{" "}
            <Link href="/disclosures" className="underline hover:text-foreground">
              Risk Disclosures
            </Link>
            .
          </p>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              "Create Investor Account"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t pt-4 text-xs text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="ml-1 font-medium text-foreground underline">
          Investor Login
        </Link>
      </CardFooter>
    </Card>
  );
}
