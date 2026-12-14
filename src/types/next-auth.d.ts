import type { DefaultSession } from "next-auth";
import type { KycStatus, UserRole } from "@/types/domain";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      kycStatus: KycStatus;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
    kycStatus: KycStatus;
  }
}

declare module "@auth/core/types" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      kycStatus: KycStatus;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
    kycStatus: KycStatus;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    kycStatus?: KycStatus;
  }
}
