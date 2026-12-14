"use client";

import * as React from "react";
import { Search, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { formatDate } from "@/lib/format";
import type { AdminAuditLogRecord } from "@/types/admin";

export function AuditLogPanel({ logs }: { logs: AdminAuditLogRecord[] }) {
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((entry) =>
      `${entry.actorName} ${entry.actorEmail} ${entry.action} ${entry.targetId} ${entry.metadata ?? ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [logs, query]);

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Shield className="size-4 text-primary" />
            Security Audit Log
          </CardTitle>
          <CardDescription>
            Immutable record of KYC updates, batch return credits, NAV changes, and withdrawal approvals.
          </CardDescription>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by action, actor, target..."
            className="h-8 w-full pl-8 text-xs sm:w-64"
          />
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No audit records match your filter.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target ID</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="tabular-nums">
                    <div>{formatDate(entry.timestamp)}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {new Date(entry.timestamp).toISOString().slice(11, 19)} UTC
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{entry.actorName}</div>
                    <div className="text-xs text-muted-foreground">{entry.actorEmail}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {entry.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {entry.targetId}
                  </TableCell>
                  <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                    {entry.metadata ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
