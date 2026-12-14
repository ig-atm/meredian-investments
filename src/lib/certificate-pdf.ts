import { jsPDF } from "jspdf";
import { addMonths, convertCurrency, formatDate } from "@/lib/format";

export interface CertificateData {
  investorName: string;
  investorEmail: string;
  tierLevel: number | null;
  planName: string | null;
  lockInMonths: number | null;
  amount: number;
  currency: string;
  startDate: string;
  transactionRef: string;
}

function formatInrAscii(amountInr: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountInr);
  return `INR ${formatted}`;
}

export function downloadInvestmentCertificatePdf(data: CertificateData) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Outer & inner institutional borders
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(2.5);
  doc.rect(24, 24, pageW - 48, pageH - 48);

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.75);
  doc.rect(34, 34, pageW - 68, pageH - 68);

  // Header band
  doc.setFillColor(9, 9, 11);
  doc.rect(34, 34, pageW - 68, 84, "F");

  // Geometric company emblem (monochrome vector mark)
  doc.setFillColor(39, 39, 42);
  doc.roundedRect(60, 52, 44, 44, 6, 6, "F");
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(2);
  doc.line(72, 82, 72, 66);
  doc.line(82, 82, 82, 62);
  doc.line(92, 82, 92, 70);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("MERIDIAN CAPITAL", 118, 72);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text("Institutional Investment Management & Segregated Client Custody", 118, 90);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("OFFICIAL ALLOCATION RECORD", pageW - 60, 74, { align: "right" });

  // Certificate title
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("CERTIFICATE OF INVESTMENT", pageW / 2, 162, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "This certifies that the following capital allocation has been settled and recorded on a segregated client ledger.",
    pageW / 2,
    184,
    { align: "center" }
  );

  // Details grid box
  const boxX = 64;
  const boxY = 208;
  const boxW = pageW - 128;
  const boxH = 216;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(1);
  doc.roundedRect(boxX, boxY, boxW, boxH, 8, 8, "FD");

  const principalInr = convertCurrency(data.amount, data.currency, "INR");
  const lockInMonths = data.lockInMonths ?? 12;
  const lockInEndDate = addMonths(data.startDate, lockInMonths);
  const tierLabel = data.tierLevel
    ? `Tier ${data.tierLevel}${data.planName ? ` — ${data.planName}` : ""}`
    : data.planName ?? "Managed Portfolio Mandate";

  const rows: Array<[string, string, string, string]> = [
    [
      "INVESTOR NAME",
      `${data.investorName} (${data.investorEmail})`,
      "TIER LEVEL & STRATEGY",
      tierLabel,
    ],
    [
      "PRINCIPAL AMOUNT (INR)",
      formatInrAscii(principalInr),
      "TRANSACTION REFERENCE ID",
      data.transactionRef,
    ],
    [
      "START DATE",
      formatDate(data.startDate),
      "LOCK-IN END DATE",
      `${formatDate(lockInEndDate)} (${lockInMonths} months)`,
    ],
  ];

  const leftColX = boxX + 28;
  const rightColX = boxX + boxW / 2 + 16;

  rows.forEach(([lLabel, lVal, rLabel, rVal], idx) => {
    const y = boxY + 38 + idx * 66;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(lLabel, leftColX, y);
    doc.text(rLabel, rightColX, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(lVal, leftColX, y + 20, { maxWidth: boxW / 2 - 48 });
    doc.text(rVal, rightColX, y + 20, { maxWidth: boxW / 2 - 48 });

    if (idx < rows.length - 1) {
      doc.setDrawColor(226, 232, 240);
      doc.line(boxX + 20, y + 38, boxX + boxW - 20, y + 38);
    }
  });

  // Verification seal & footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued on: ${formatDate(new Date())}`, 64, pageH - 72);
  doc.text("Status: COMPLETED & VERIFIED", 64, pageH - 56);

  doc.setDrawColor(15, 23, 42);
  doc.line(pageW - 240, pageH - 74, pageW - 64, pageH - 74);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("Authorized Custodian Signatory", pageW - 152, pageH - 58, {
    align: "center",
  });

  const safeRef = data.transactionRef.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`meridian-certificate-${safeRef}.pdf`);
}
