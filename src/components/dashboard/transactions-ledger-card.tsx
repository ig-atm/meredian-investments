"use client";

import * as React from "react";
import { Award, Download, FileSpreadsheet, FileText, Search } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { downloadInvestmentCertificatePdf } from "@/lib/certificate-pdf";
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
import {
  type DisplayCurrency,
  convertCurrency,
  formatConvertedCurrency,
  formatCurrency,
  formatDate,
} from "@/lib/format";
import type { SerializedTransaction } from "@/lib/portfolio-analytics";
import type { TransactionStatus, TransactionType } from "@/types/domain";

type TypeFilter = "ALL" | TransactionType;
type StatusFilter = "ALL" | TransactionStatus;

const TYPE_LABEL: Record<TransactionType, string> = {
  DEPOSIT: "Deposit",
  RETURN: "Accrued Return",
  WITHDRAWAL: "Withdrawal",
};

const STATUS_BADGE: Record<TransactionStatus, "default" | "secondary" | "destructive"> = {
  COMPLETED: "default",
  PENDING: "secondary",
  FAILED: "destructive",
};

interface TransactionsLedgerCardProps {
  transactions: SerializedTransaction[];
  displayCurrency: DisplayCurrency;
  clientName: string;
  clientEmail: string;
  kycStatus: string;
  totalPrincipalUsd: number;
  totalCurrentValueUsd: number;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function TransactionsLedgerCard({
  transactions,
  displayCurrency,
  clientName,
  clientEmail,
  kycStatus,
  totalPrincipalUsd,
  totalCurrentValueUsd,
}: TransactionsLedgerCardProps) {
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (statusFilter !== "ALL" && tx.status !== statusFilter) return false;
      if (q) {
        const ref = (tx.gatewayOrderId ?? "Internal Ledger").toLowerCase();
        const label = TYPE_LABEL[tx.type].toLowerCase();
        if (!ref.includes(q) && !label.includes(q) && !tx.status.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, typeFilter, statusFilter, query]);

  function handleExportCsv() {
    const headers = [
      "Date",
      "Category",
      "Transaction Type",
      "Gateway Reference",
      `Amount (${displayCurrency})`,
      "Original Amount",
      "Original Currency",
      "Status",
    ];

    const rows = filtered.map((tx) => {
      const converted = convertCurrency(tx.amount, tx.currency, displayCurrency).toFixed(2);
      return [
        formatDate(tx.createdAt),
        TYPE_LABEL[tx.type],
        tx.type,
        tx.gatewayOrderId ?? "Internal Ledger",
        converted,
        tx.amount.toFixed(2),
        tx.currency,
        tx.status,
      ];
    });

    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(","))
      .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `meridian-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportPdf() {
    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const generatedAt = formatDate(new Date());

    // Header band
    doc.setFillColor(18, 24, 38);
    doc.rect(0, 0, 595, 76, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("MERIDIAN CAPITAL", 40, 34);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Client Portfolio & Transaction Statement", 40, 52);
    doc.text(`Generated: ${generatedAt}`, 435, 34);
    doc.text(`Currency: ${displayCurrency}`, 435, 52);

    // Client & Portfolio metadata
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Account Holder", 40, 102);
    doc.setFont("helvetica", "normal");
    doc.text(`${clientName} (${clientEmail})`, 40, 118);
    doc.text(`KYC Status: ${kycStatus}`, 40, 134);

    const netUsd = totalCurrentValueUsd - totalPrincipalUsd;
    doc.setFont("helvetica", "bold");
    doc.text("Portfolio Summary", 340, 102);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Principal Invested: ${formatConvertedCurrency(totalPrincipalUsd, "USD", displayCurrency)}`,
      340,
      118
    );
    doc.text(
      `Current Valuation: ${formatConvertedCurrency(totalCurrentValueUsd, "USD", displayCurrency)}`,
      340,
      134
    );
    doc.text(
      `Total Net Returns: ${formatConvertedCurrency(netUsd, "USD", displayCurrency)}`,
      340,
      150
    );

    const bodyRows = filtered.map((tx) => [
      formatDate(tx.createdAt),
      TYPE_LABEL[tx.type],
      tx.gatewayOrderId ?? "Internal Ledger",
      formatConvertedCurrency(tx.amount, tx.currency, displayCurrency),
      tx.status,
    ]);

    autoTable(doc, {
      startY: 172,
      head: [["Date", "Type", "Reference", `Amount (${displayCurrency})`, "Status"]],
      body:
        bodyRows.length > 0
          ? bodyRows
          : [["—", "No transactions match the selected filters", "—", "—", "—"]],
      styles: {
        fontSize: 9,
        cellPadding: 6,
      },
      headStyles: {
        fillColor: [18, 24, 38],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      columnStyles: {
        3: { halign: "right" },
      },
    });

    doc.save(`meridian-statement-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">Recent Transactions Ledger</CardTitle>
          <CardDescription>
            Filterable history of deposits, accrued returns, and withdrawals with statement exports.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="gap-1.5"
          >
            <FileSpreadsheet className="size-3.5" />
            Export CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPdf}
            className="gap-1.5"
          >
            <FileText className="size-3.5" />
            Export PDF
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-0.5">
            {(
              [
                { key: "ALL", label: "All" },
                { key: "DEPOSIT", label: "Deposits" },
                { key: "RETURN", label: "Accrued Returns" },
                { key: "WITHDRAWAL", label: "Withdrawals" },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                size="xs"
                variant={typeFilter === tab.key ? "default" : "ghost"}
                onClick={() => setTypeFilter(tab.key)}
                className="text-xs"
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search order ref..."
                className="h-8 w-full pl-8 text-xs sm:w-48"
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
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed py-10 text-center">
            <Download className="size-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No transactions match the selected filters.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Gateway Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Certificate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((tx) => {
                const isCredit = tx.type === "DEPOSIT" || tx.type === "RETURN";
                const canDownloadCert =
                  tx.type === "DEPOSIT" && tx.status === "COMPLETED";
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="tabular-nums">{formatDate(tx.createdAt)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{TYPE_LABEL[tx.type]}</Badge>
                      {tx.plan && (
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          Tier {tx.plan.tierLevel} · {tx.plan.name}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {tx.gatewayOrderId ?? "Internal Ledger"}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      <span className="text-foreground">
                        {isCredit ? "+" : "-"}
                        {formatConvertedCurrency(tx.amount, tx.currency, displayCurrency)}
                      </span>
                      {displayCurrency !== tx.currency && (
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[tx.status]}>{tx.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canDownloadCert ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            downloadInvestmentCertificatePdf({
                              investorName: clientName,
                              investorEmail: clientEmail,
                              tierLevel: tx.plan?.tierLevel ?? null,
                              planName: tx.plan?.name ?? null,
                              lockInMonths: tx.plan?.lockInMonths ?? null,
                              amount: tx.amount,
                              currency: tx.currency,
                              startDate: tx.createdAt,
                              transactionRef: tx.gatewayOrderId ?? tx.id,
                            })
                          }
                          className="gap-1"
                        >
                          <Award className="size-3" />
                          Download Certificate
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
