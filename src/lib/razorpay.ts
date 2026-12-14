import crypto from "node:crypto";
import Razorpay from "razorpay";
import { validateWebhookSignature } from "razorpay/dist/utils/razorpay-utils";

export class PaymentConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentConfigError";
  }
}

function isPlaceholderCredential(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.includes("your_") ||
    lower.includes("replace") ||
    lower.includes("placeholder")
  );
}

export function isRazorpayConfigured(): boolean {
  return (
    !isPlaceholderCredential(process.env.RAZORPAY_KEY_ID) &&
    !isPlaceholderCredential(process.env.RAZORPAY_KEY_SECRET)
  );
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret || !isRazorpayConfigured()) {
    throw new PaymentConfigError(
      "Razorpay merchant credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured."
    );
  }

  return { keyId, keySecret };
}

export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayCredentials();
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

/**
 * Verifies the cryptographic `x-razorpay-signature` HMAC-SHA256 header
 * using the official Razorpay SDK utility and constant-time comparison.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  if (!rawBody || !signature || !secret) {
    return false;
  }

  const sdkValid = validateWebhookSignature(rawBody, signature, secret);
  if (!sdkValid) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(signature.trim(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
