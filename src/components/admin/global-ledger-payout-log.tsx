"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Search, Send } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/format";
import type { AdminTransactionRecord } from "@/types/admin";
import type { TransactionStatus } from "@/types/domain";

type LedgerTab = "ALL" | "DEPOSIT" | "PENDING_PAYOUTS" | "WITHDRAWAL" | "RETURN";
type StatusFilter = "ALL" | TransactionStatus;

interface GlobalLedgerPayoutLogProps {
  transactions: AdminTransactionRecord[];
  totalAumUsd: number;
  settledDepositsUsd: number;
}

export function GlobalLedgerPayoutLog({
  transactions,
  totalAumUsd,
  settledDepositsUsd,
}: GlobalLedgerPayoutLogProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<LedgerTab>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
  const [query, setQuery] = React.useState("");
  const [disbursingId, setDisbursingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const pendingPayouts = React.useMemo(
    () => transactions.filter((tx) => tx.type === "WITHDRAWAL" && tx.status === "PENDING"),
    [transactions]
  );
  const pendingPayoutTotalUsd = pendingPayouts.reduce(
    (sum, tx) => sum + (tx.baseAmountUsd ?? tx.amount),
    0
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tab === "DEPOSIT" && tx.type !== "DEPOSIT") return false;
      if (tab === "WITHDRAWAL" && tx.type !== "WITHDRAWAL") return false;
      if (tab === "RETURN" && tx.type !== "RETURN") return false;
      if (
        tab === "PENDING_PAYOUTS" &&
        !(tx.type === "WITHDRAWAL" && tx.status === "PENDING")
      ) {
        return false;
      }

      if (statusFilter !== "ALL" && tx.status !== statusFilter) return false;

      if (q) {
        const hay = `${tx.clientName} ${tx.clientEmail} ${tx.gatewayOrderId ?? ""} ${tx.gatewayPaymentId ?? ""} ${tx.id} ${tx.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, tab, statusFilter, query]);

  async function handleMarkDisbursed(tx: AdminTransactionRecord) {
    setDisbursingId(tx.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/transactions/${tx.id}/disburse`, {
        method: "PATCH",
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: payload.error ?? "Unable to mark payout as disbursed.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Marked withdrawal of ${formatCurrency(tx.amount, tx.currency)} for ${tx.clientName} as COMPLETED.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while updating payout status.",
      });
    } finally {
      setDisbursingId(null);
    }
  }

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="space-y-4 border-b pb-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Global Ledger & Payout Log
            </CardTitle>
            <CardDescription>
              Searchable platform-wide deposits, return credits, AUM metrics, and withdrawal disbursement queue.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline" className="font-mono tabular-nums">
              Platform AUM: {formatCurrency(totalAumUsd)}
            </Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              Settled Deposits: {formatCurrency(settledDepositsUsd)}
            </Badge>
            <Badge
              variant={pendingPayouts.length > 0 ? "secondary" : "outline"}
              className="font-mono tabular-nums"
            >
              Pending Payouts: {pendingPayouts.length} ({formatCurrency(pendingPayoutTotalUsd)})
            </Badge>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-0.5">
            {(
              [
                { key: "ALL", label: `All (${transactions.length})` },
                { key: "DEPOSIT", label: "Deposits" },
                {
                  key: "PENDING_PAYOUTS",
                  label: `Pending Payouts (${pendingPayouts.length})`,
                },
                { key: "WITHDRAWAL", label: "All Payouts" },
                { key: "RETURN", label: "Returns" },
              ] as const
            ).map((item) => (
              <Button
                key={item.key}
                type="button"
                size="xs"
                variant={tab === item.key ? "default" : "ghost"}
                onClick={() => setTab(item.key)}
                className="text-xs tabular-nums"
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search client, email, order ID..."
                className="h-8 w-full pl-8 text-xs sm:w-56"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectTrigger size="sm" className="w-full sm:w-36">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
            No transactions match your search or status criteria.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Gateway Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((tx) => {
                const isPendingPayout =
                  tx.type === "WITHDRAWAL" && tx.status === "PENDING";
                const isDisbursing = disbursingId === tx.id;

                return (
                  <TableRow key={tx.id}>
                    <TableCell className="tabular-nums">{formatDate(tx.createdAt)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{tx.clientName}</div>
                      <div className="text-xs text-muted-foreground">{tx.clientEmail}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{tx.type}</Badge>
                      {tx.planName && (
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {tx.planName}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      <div>{tx.gatewayOrderId ?? "Internal Ledger"}</div>
                      {tx.gatewayPaymentId && (
                        <div className="text-[11px] opacity-80">{tx.gatewayPaymentId}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      {formatCurrency(tx.amount, tx.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tx.status === "COMPLETED"
                            ? "default"
                            : tx.status === "PENDING"
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {tx.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {isPendingPayout ? (
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => handleMarkDisbursed(tx)}
                          disabled={isDisbursing}
                          className="gap-1"
                        >
                          {isDisbursing ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Send className="size-3" />
                          )}
                          Mark Payout Disbursed
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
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
