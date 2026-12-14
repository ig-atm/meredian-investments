"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Loader2, Send, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatInr } from "@/lib/format";
import { maskAccountNumber } from "@/lib/withdrawals";
import type { AdminWithdrawalRecord } from "@/types/admin";
import type { WithdrawalStatus } from "@/types/domain";

type FilterState = "ALL" | WithdrawalStatus;

const STATUS_BADGE: Record<
  WithdrawalStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  PENDING: "secondary",
  APPROVED: "outline",
  DISBURSED: "default",
  REJECTED: "destructive",
};

export function WithdrawalRequestsPanel({
  withdrawals,
}: {
  withdrawals: AdminWithdrawalRecord[];
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<FilterState>("ALL");
  const [utrInputs, setUtrInputs] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const filtered = React.useMemo(() => {
    if (filter === "ALL") return withdrawals;
    return withdrawals.filter((w) => w.status === filter);
  }, [withdrawals, filter]);

  async function runAction(
    wdr: AdminWithdrawalRecord,
    action: "APPROVE" | "DISBURSE" | "REJECT"
  ) {
    setBusyId(wdr.id);
    setFeedback(null);

    try {
      const utrNumber = utrInputs[wdr.id]?.trim();
      const res = await fetch(`/api/admin/withdrawals/${wdr.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          utrNumber: action === "DISBURSE" ? utrNumber : undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: payload.error ?? "Failed to update withdrawal request.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message:
          action === "DISBURSE"
            ? `Disbursed ${formatInr(wdr.amount)} to ${wdr.clientName} (UTR: ${utrNumber}).`
            : `Updated withdrawal request for ${wdr.clientName} to ${payload.withdrawalRequest.status}.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while updating withdrawal request.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">
            Client Bank Withdrawal Requests
          </CardTitle>
          <CardDescription>
            Approve payout requests, attach bank UTR references, and mark disbursements complete.
          </CardDescription>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-0.5">
          {(["ALL", "PENDING", "APPROVED", "DISBURSED", "REJECTED"] as const).map(
            (key) => (
              <Button
                key={key}
                type="button"
                size="xs"
                variant={filter === key ? "default" : "ghost"}
                onClick={() => setFilter(key)}
                className="text-xs"
              >
                {key === "ALL" ? `All (${withdrawals.length})` : key}
              </Button>
            )
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {feedback && (
          <Alert
            variant={feedback.type === "error" ? "destructive" : "default"}
            className={
              feedback.type === "success"
                ? "border-border bg-muted/50 text-foreground"
                : ""
            }
          >
            <CheckCircle2 className="size-4" />
            <AlertDescription>{feedback.message}</AlertDescription>
          </Alert>
        )}

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No withdrawal requests match the selected filter.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Requested</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Bank & IFSC</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Approval & UTR Disbursement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((wdr) => {
                const isBusy = busyId === wdr.id;
                const canAct =
                  wdr.status === "PENDING" || wdr.status === "APPROVED";

                return (
                  <TableRow key={wdr.id}>
                    <TableCell className="tabular-nums">
                      {formatDate(wdr.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{wdr.clientName}</div>
                      <div className="text-xs text-muted-foreground">{wdr.clientEmail}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{wdr.bankAccount.bankName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {maskAccountNumber(wdr.bankAccount.accountNumber)} ·{" "}
                        {wdr.bankAccount.ifscCode}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      {formatInr(wdr.amount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[wdr.status]}>{wdr.status}</Badge>
                      {wdr.utrNumber && (
                        <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                          UTR: {wdr.utrNumber}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {canAct ? (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {wdr.status === "PENDING" && (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => runAction(wdr, "APPROVE")}
                              className="gap-1"
                            >
                              <Check className="size-3" />
                              Approve
                            </Button>
                          )}

                          <Input
                            value={utrInputs[wdr.id] ?? ""}
                            onChange={(e) =>
                              setUtrInputs((prev) => ({
                                ...prev,
                                [wdr.id]: e.target.value,
                              }))
                            }
                            placeholder="Enter UTR Ref..."
                            className="h-7 w-36 font-mono text-xs"
                          />

                          <Button
                            type="button"
                            size="xs"
                            disabled={isBusy || !(utrInputs[wdr.id]?.trim().length >= 6)}
                            onClick={() => runAction(wdr, "DISBURSE")}
                            className="gap-1"
                          >
                            {isBusy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Send className="size-3" />
                            )}
                            Disburse
                          </Button>

                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            disabled={isBusy}
                            onClick={() => runAction(wdr, "REJECT")}
                            title="Reject request"
                          >
                            <X className="size-3" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Finalized</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
