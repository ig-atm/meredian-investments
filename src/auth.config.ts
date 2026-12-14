import type { NextAuthConfig } from "next-auth";
import type { KycStatus, UserRole } from "@/types/domain";

/**
 * Edge-compatible Auth.js configuration shared with Next.js middleware.
 * Database-backed providers and adapters live in `src/auth.ts`.
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.kycStatus = user.kycStatus;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? token.sub ?? "";
        session.user.role = (token.role as UserRole) ?? "CLIENT";
        session.user.kycStatus = (token.kycStatus as KycStatus) ?? "PENDING";
      }
      return session;
    },
  },
};

export default authConfig;
