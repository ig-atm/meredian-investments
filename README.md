# Meridian Capital — Investment Management & Client Portfolio Platform

Full-stack **Next.js 15 (App Router)** application built with **TypeScript**, **Tailwind CSS v4**, **Shadcn/UI**, **Prisma ORM**, and **Auth.js (NextAuth v5)**.

## Architecture

- **Database & ORM (`prisma/schema.prisma`)**:
  - `User` (`id`, `email`, `name`, `role`: `CLIENT` | `ADMIN`, `kycStatus`: `PENDING` | `VERIFIED`, `createdAt`)
  - `InvestmentPlan` (`id`, `name`, `expectedRoiPercent`, `lockInMonths`, `minAmount`, `riskLevel`: `LOW` | `MODERATE` | `HIGH`)
  - `Transaction` (`id`, `userId`, `type`: `DEPOSIT` | `PAYOUT` | `RETURN`, `amount`, `currency`, `gatewayOrderId`, `status`: `PENDING` | `COMPLETED` | `FAILED`, `createdAt`)
  - `PortfolioPosition` (`id`, `userId`, `planId`, `principalAmount`, `currentValue`, `startDate`, `status`: `ACTIVE` | `MATURED`)
- **Authentication & Role-Based Middleware (`src/auth.config.ts`, `src/auth.ts`, `src/middleware.ts`)**:
  - Edge-compatible JWT session verification in `src/middleware.ts`
  - `/dashboard` protected for authenticated clients (`CLIENT` or `ADMIN`)
  - `/admin` and `/api/admin/*` strictly restricted to `ADMIN`
  - `/api/portfolio` restricted to authenticated users
- **UI & Routes**:
  - `/` — Public platform overview & live investment plan catalog
  - `/login` — Auth.js sign-in page with local seeded account quick-fill
  - `/dashboard` — Client portfolio summary, Recharts performance curve, positions, transaction ledger with CSV/PDF export, and Razorpay investment deposit modal
  - `/admin` — Administrator console for AUM oversight, transaction ledger, and live client KYC management
  - `/unauthorized` — Role-restricted access page
- **Payments & Webhooks (`src/app/api/payments/create-order`, `src/app/api/webhooks/payment`)**:
  - Server-side KYC enforcement (`kycStatus === 'VERIFIED'`) and plan/minimum-amount validation before creating Razorpay Orders (`PENDING` transaction)
  - Constant-time HMAC-SHA256 `x-razorpay-signature` verification (`WEBHOOK_SECRET`) + atomic `prisma.$transaction` idempotent settlement (`COMPLETED` + create/increment `PortfolioPosition`)

## Local Setup

```bash
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open `http://localhost:3000`.

## Seeded Development Accounts

| Role | Email | Password | KYC Status |
| --- | --- | --- | --- |
| `ADMIN` | `admin@meridiancapital.io` | `AdminPass123!` | `VERIFIED` |
| `CLIENT` | `alex.morgan@example.com` | `ClientPass123!` | `VERIFIED` |
| `CLIENT` | `priya.nair@example.com` | `ClientPass123!` | `PENDING` |
