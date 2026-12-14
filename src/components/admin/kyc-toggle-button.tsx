"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { KycStatus } from "@/types/domain";

export function KycToggleButton({
  userId,
  currentStatus,
}: {
  userId: string;
  currentStatus: KycStatus;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const nextStatus: KycStatus = currentStatus === "VERIFIED" ? "PENDING" : "VERIFIED";

  async function handleToggle() {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/kyc`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kycStatus: nextStatus }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="xs"
      variant={currentStatus === "VERIFIED" ? "outline" : "default"}
      onClick={handleToggle}
      disabled={isLoading}
      className="gap-1"
    >
      {isLoading ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <ShieldCheck className="size-3" />
      )}
      {currentStatus === "VERIFIED" ? "Set Pending" : "Verify KYC"}
    </Button>
  );
}
