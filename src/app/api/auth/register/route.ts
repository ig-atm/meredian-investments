import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Please provide a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
});

export async function POST(request: Request) {
  const rateLimited = enforceRateLimit(request, {
    scope: "auth",
    limit: 15,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid registration details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An investor account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  // Security: strictly force CLIENT role and PENDING kycStatus; create User + Wallet atomically
  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: "CLIENT",
        kycStatus: "PENDING",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        kycStatus: true,
        createdAt: true,
      },
    });

    await tx.wallet.create({
      data: {
        userId: createdUser.id,
        investedPrincipal: 0n,
        accruedReturns: 0n,
        availableToWithdraw: 0n,
      },
    });

    return createdUser;
  });

  return NextResponse.json({ user }, { status: 201 });
}
