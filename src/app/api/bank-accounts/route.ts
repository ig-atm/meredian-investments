import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAuth } from "@/lib/guards";
import { bankAccountSchema } from "@/lib/validations/finance";

export async function GET() {
  try {
    const session = await requireAuth();
    const bankAccounts = await prisma.bankAccount.findMany({
      where: { userId: session.user.id },
      orderBy: { id: "desc" },
    });

    return NextResponse.json(serializeBigInt({ bankAccounts }));
  } catch (err) {
    return guardErrorResponse(err) ?? NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAuth();

    const body = await request.json().catch(() => null);
    const parsed = bankAccountSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid bank account details.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, kycStatus: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 401 });
    }

    const bankAccount = await prisma.bankAccount.create({
      data: {
        userId: user.id,
        accountHolderName: parsed.data.accountHolderName,
        accountNumber: parsed.data.accountNumber,
        ifscCode: parsed.data.ifscCode,
        bankName: parsed.data.bankName,
        isVerified: user.kycStatus === "VERIFIED",
      },
    });

    return NextResponse.json(serializeBigInt({ bankAccount }), { status: 201 });
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}
