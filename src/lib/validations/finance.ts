import { z } from "zod";

export const createOrderSchema = z.object({
  planId: z.string().min(1, "Please select an investment plan."),
  amountInr: z
    .number()
    .finite()
    .min(100, "Minimum investment amount is ₹100."),
});

export const bankAccountSchema = z.object({
  accountHolderName: z
    .string()
    .trim()
    .min(2, "Account holder name must be at least 2 characters.")
    .max(100),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, "Account number must be 9 to 18 digits."),
  bankName: z.string().trim().min(2, "Bank name is required.").max(100),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code (e.g., HDFC0001234)."),
});

export const withdrawalSchema = z.object({
  bankAccountId: z.string().min(1, "Please select a destination bank account."),
  amountInr: z
    .number()
    .finite()
    .min(100, "Minimum withdrawal amount is ₹100."),
});

export const adminDisburseSchema = z
  .object({
    withdrawalId: z.string().min(1, "Withdrawal ID is required."),
    status: z.enum(["APPROVED", "DISBURSED", "REJECTED"]),
    utrNumber: z
      .string()
      .trim()
      .min(6, "UTR number must be at least 6 characters.")
      .max(64)
      .optional(),
  })
  .refine(
    (data) => data.status !== "DISBURSED" || Boolean(data.utrNumber),
    {
      message: "A valid bank UTR reference number (min 6 characters) is required to mark DISBURSED.",
      path: ["utrNumber"],
    }
  );
