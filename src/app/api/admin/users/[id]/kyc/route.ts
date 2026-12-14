import { NextResponse } from "next/server";
import { z } from "zod";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";
import {
  AdminDomainError,
  updateClientKycStatus,
} from "@/lib/services/admin";

const kycSchema = z.object({
  kycStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = kycSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid KYC status payload" },
        { status: 400 }
      );
    }

    const user = await updateClientKycStatus({
      actorId: session.user.id,
      userId: id,
      kycStatus: parsed.data.kycStatus,
    });

    return NextResponse.json({ user });
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    if (err instanceof AdminDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/admin/users/[id]/kyc error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
