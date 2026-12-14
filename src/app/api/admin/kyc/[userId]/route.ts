import { NextResponse } from "next/server";
import { z } from "zod";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";
import {
  AdminDomainError,
  updateClientKycStatus,
} from "@/lib/services/admin";

const adminKycDecisionSchema = z.object({
  kycStatus: z.enum(["VERIFIED", "REJECTED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const session = await requireAdmin();
    const { userId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = adminKycDecisionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid KYC status payload. Must be VERIFIED or REJECTED." },
        { status: 400 }
      );
    }

    const user = await updateClientKycStatus({
      actorId: session.user.id,
      userId,
      kycStatus: parsed.data.kycStatus,
    });

    return NextResponse.json({ user });
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    if (err instanceof AdminDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/admin/kyc/[userId] error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
