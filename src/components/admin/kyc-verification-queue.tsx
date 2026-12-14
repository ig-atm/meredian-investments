"use client";

import * as React from "react";
import { Building2, Eye, FileCheck2, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KycToggleButton } from "@/components/admin/kyc-toggle-button";
import { formatCurrency, formatDate } from "@/lib/format";
import type { AdminClientRecord } from "@/types/admin";

type KycQueueFilter = "ALL" | "PENDING" | "VERIFIED";

interface KycVerificationQueueProps {
  users: AdminClientRecord[];
}

export function KycVerificationQueue({ users }: KycVerificationQueueProps) {
  const [filter, setFilter] = React.useState<KycQueueFilter>("ALL");
  const [query, setQuery] = React.useState("");
  const [inspectedUserId, setInspectedUserId] = React.useState<string | null>(null);

  const clientAccounts = React.useMemo(
    () => users.filter((u) => u.role === "CLIENT"),
    [users]
  );

  const pendingCount = clientAccounts.filter((u) => u.kycStatus === "PENDING").length;
  const verifiedCount = clientAccounts.filter((u) => u.kycStatus === "VERIFIED").length;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return clientAccounts.filter((u) => {
      if (filter !== "ALL" && u.kycStatus !== filter) return false;
      if (q) {
        const hay = `${u.name ?? ""} ${u.email} ${u.kycEntityName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clientAccounts, filter, query]);

  const inspectedUser = React.useMemo(
    () => clientAccounts.find((u) => u.id === inspectedUserId) ?? null,
    [clientAccounts, inspectedUserId]
  );

  return (
    <>
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Client & KYC Verification Queue
            </CardTitle>
            <CardDescription>
              Inspect submitted business entity and ID verification dossiers and approve client onboarding.
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="inline-flex w-fit items-center rounded-lg border bg-muted/40 p-0.5">
              {(
                [
                  { key: "ALL", label: `All Clients (${clientAccounts.length})` },
                  { key: "PENDING", label: `Pending (${pendingCount})` },
                  { key: "VERIFIED", label: `Verified (${verifiedCount})` },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.key}
                  type="button"
                  size="xs"
                  variant={filter === tab.key ? "default" : "ghost"}
                  onClick={() => setFilter(tab.key)}
                  className="text-xs tabular-nums"
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search client or entity..."
                className="h-8 w-full pl-8 text-xs sm:w-52"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No registered client accounts match your filter.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Business / ID Submission</TableHead>
                  <TableHead>KYC Status</TableHead>
                  <TableHead className="text-right">Mandates</TableHead>
                  <TableHead className="text-right">Client AUM</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell>
                      <div className="font-medium">{client.name ?? "Unnamed Client"}</div>
                      <div className="text-xs text-muted-foreground">{client.email}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {client.kycEntityName ?? "Individual Investor"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {client.kycDocumentType ?? "Standard ID Document"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={client.kycStatus === "VERIFIED" ? "default" : "destructive"}
                      >
                        {client.kycStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {client.positionsCount}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      {formatCurrency(client.totalCurrentValueUsd)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDate(client.kycSubmittedAt ?? client.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => setInspectedUserId(client.id)}
                          className="gap-1"
                        >
                          <Eye className="size-3" />
                          Inspect
                        </Button>
                        <KycToggleButton
                          userId={client.id}
                          currentStatus={client.kycStatus}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(inspectedUser)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setInspectedUserId(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {inspectedUser && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary" />
                  <DialogTitle>KYC Verification Dossier</DialogTitle>
                </div>
                <DialogDescription>
                  Review submitted identity and corporate entity verification records for{" "}
                  {inspectedUser.name ?? inspectedUser.email}.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="grid gap-3 rounded-lg border bg-muted/35 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Account Holder</p>
                    <p className="font-medium">{inspectedUser.name ?? "Unnamed Client"}</p>
                    <p className="text-xs text-muted-foreground">{inspectedUser.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Current KYC Status</p>
                    <div className="mt-1">
                      <Badge
                        variant={
                          inspectedUser.kycStatus === "VERIFIED" ? "default" : "destructive"
                        }
                      >
                        {inspectedUser.kycStatus}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-lg border p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Building2 className="mt-0.5 size-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Submitted Business / Entity</p>
                      <p className="font-medium">
                        {inspectedUser.kycEntityName ?? "Not provided (Individual Account)"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <FileCheck2 className="mt-0.5 size-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Submitted ID & Tax Documents</p>
                      <p className="font-medium">
                        {inspectedUser.kycDocumentType ?? "Pending document upload"}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        Ref: {inspectedUser.kycDocumentNumber ?? "N/A"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                  <div>
                    Email Verified:{" "}
                    <span className="font-medium text-foreground">
                      {inspectedUser.emailVerified
                        ? formatDate(inspectedUser.emailVerified)
                        : "Unverified"}
                    </span>
                  </div>
                  <div>
                    Dossier Submitted:{" "}
                    <span className="font-medium text-foreground">
                      {formatDate(inspectedUser.kycSubmittedAt ?? inspectedUser.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <DialogFooter className="items-center justify-between sm:justify-between">
                <span className="text-xs text-muted-foreground">
                  AUM: <strong className="font-mono">{formatCurrency(inspectedUser.totalCurrentValueUsd)}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setInspectedUserId(null)}
                  >
                    Close
                  </Button>
                  <KycToggleButton
                    userId={inspectedUser.id}
                    currentStatus={inspectedUser.kycStatus}
                  />
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
