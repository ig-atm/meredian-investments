import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6">
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading sign-in...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
