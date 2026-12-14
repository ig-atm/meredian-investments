import nodemailer from "nodemailer";

interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderEmailShell(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#0f172a;padding:20px 28px;color:#ffffff;">
        <div style="font-size:15px;font-weight:700;letter-spacing:0.04em;">MERIDIAN CAPITAL</div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Institutional Client Portfolio &amp; Treasury</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0f172a;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;padding:16px 28px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">
        This is an automated compliance and portfolio notification from Meridian Capital.
        Never share your login credentials or OTP with anyone.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function dispatchNotificationEmail(
  message: EmailMessage
): Promise<{ delivered: boolean; channel: "resend" | "smtp" | "console" }> {
  const from =
    process.env.EMAIL_FROM?.trim() || "Meridian Capital <notifications@meridiancapital.io>";
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });
      if (res.ok) {
        return { delivered: true, channel: "resend" };
      }
      console.warn("[notifications] Resend returned status", res.status);
    } catch (err) {
      console.warn("[notifications] Resend error:", err);
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || "587");

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      return { delivered: true, channel: "smtp" };
    } catch (err) {
      console.warn("[notifications] SMTP error:", err);
    }
  }

  if (process.env.NODE_ENV !== "test") {
    console.info(
      `[notifications:console] To=${message.to} | Subject="${message.subject}" | Preview=${message.text}`
    );
  }
  return { delivered: false, channel: "console" };
}

export async function sendDepositConfirmedEmail(params: {
  to: string;
  investorName: string;
  planName: string;
  tierLevel: number;
  amountFormatted: string;
  orderId: string;
}) {
  const safeName = escapeHtml(params.investorName);
  const safePlan = escapeHtml(params.planName);
  const safeAmount = escapeHtml(params.amountFormatted);
  const safeOrder = escapeHtml(params.orderId);

  const html = renderEmailShell(
    "Deposit Confirmed & Portfolio Allocated",
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      Dear ${safeName}, your investment deposit has been settled and credited to your portfolio.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;">
      <tr><td style="color:#64748b;">Strategy</td><td style="text-align:right;font-weight:600;">Tier ${params.tierLevel}: ${safePlan}</td></tr>
      <tr><td style="color:#64748b;">Amount Settled</td><td style="text-align:right;font-weight:600;">${safeAmount}</td></tr>
      <tr><td style="color:#64748b;">Gateway Order ID</td><td style="text-align:right;font-family:monospace;">${safeOrder}</td></tr>
    </table>`
  );

  return dispatchNotificationEmail({
    to: params.to,
    subject: `Deposit Confirmed: ${params.amountFormatted} allocated to ${params.planName}`,
    html,
    text: `Dear ${params.investorName}, your deposit of ${params.amountFormatted} for Tier ${params.tierLevel} (${params.planName}) is confirmed. Order ID: ${params.orderId}.`,
  });
}

export async function sendKycVerifiedEmail(params: {
  to: string;
  investorName: string;
  entityName?: string | null;
}) {
  const safeName = escapeHtml(params.investorName);
  const safeEntity = params.entityName ? escapeHtml(params.entityName) : null;

  const html = renderEmailShell(
    "KYC Verification Approved",
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      Dear ${safeName}, your KYC verification${safeEntity ? ` for <strong>${safeEntity}</strong>` : ""} has been approved by our compliance team.
    </p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
      You now have full access to initiate new investment deposits across Tiers 1–10 and submit bank withdrawal requests.
    </p>`
  );

  return dispatchNotificationEmail({
    to: params.to,
    subject: "KYC Verified — Full Portfolio Access Enabled",
    html,
    text: `Dear ${params.investorName}, your KYC verification is approved. You can now initiate investment deposits and bank withdrawals.`,
  });
}

export async function sendWithdrawalDisbursedEmail(params: {
  to: string;
  investorName: string;
  amountFormatted: string;
  bankName: string;
  maskedAccount: string;
  utrNumber: string;
}) {
  const safeName = escapeHtml(params.investorName);
  const safeAmount = escapeHtml(params.amountFormatted);
  const safeBank = escapeHtml(params.bankName);
  const safeAcc = escapeHtml(params.maskedAccount);
  const safeUtr = escapeHtml(params.utrNumber);

  const html = renderEmailShell(
    "Withdrawal Disbursed",
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
      Dear ${safeName}, your withdrawal request has been processed and remitted to your verified bank account.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;">
      <tr><td style="color:#64748b;">Amount Disbursed</td><td style="text-align:right;font-weight:600;">${safeAmount}</td></tr>
      <tr><td style="color:#64748b;">Destination Bank</td><td style="text-align:right;font-weight:600;">${safeBank} (${safeAcc})</td></tr>
      <tr><td style="color:#64748b;">Bank UTR Reference</td><td style="text-align:right;font-family:monospace;">${safeUtr}</td></tr>
    </table>`
  );

  return dispatchNotificationEmail({
    to: params.to,
    subject: `Withdrawal Disbursed: ${params.amountFormatted} (UTR: ${params.utrNumber})`,
    html,
    text: `Dear ${params.investorName}, your withdrawal of ${params.amountFormatted} to ${params.bankName} (${params.maskedAccount}) has been disbursed. UTR: ${params.utrNumber}.`,
  });
}
