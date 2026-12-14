import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function UnauthorizedPage() {
  const session = await auth();

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="size-5" />
            <CardTitle>Access Restricted</CardTitle>
          </div>
          <CardDescription>
            Your current account role does not have permission to view this area.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {session?.user ? (
            <p>
              Signed in as <span className="font-medium text-foreground">{session.user.email}</span>{" "}
              with role <span className="font-mono font-medium text-foreground">{session.user.role}</span>.
              Administrator routes under <code>/admin</code> require the <code>ADMIN</code> role.
            </p>
          ) : (
            <p>Please sign in with an authorized account to continue.</p>
          )}
        </CardContent>
        <CardFooter className="flex gap-2">
          <Button asChild>
            <Link href={session?.user ? "/dashboard" : "/login"}>
              {session?.user ? "Return to Client Portal" : "Go to Sign In"}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Home</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
