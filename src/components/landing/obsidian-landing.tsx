"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Landmark,
  Lock,
  ShieldCheck,
  TrendingUp,
  Vault,
} from "lucide-react";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { HeroPortfolioPreview } from "@/components/landing/hero-portfolio-preview";
import { TieredPlansShowcase } from "@/components/investments/tiered-plans-showcase";
import { SiteFooter } from "@/components/layout/site-footer";
import { formatCurrency } from "@/lib/format";
import type { SerializedPlan } from "@/lib/portfolio-analytics";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Complete KYC",
    description:
      "Open an account and submit individual or corporate verification (PAN/EIN and entity documents) for rapid compliance approval.",
    icon: FileCheck2,
  },
  {
    step: "02",
    title: "Select Strategy & Fund via Bank/UPI",
    description:
      "Pick any of the 10 progressive tiers from ₹100 upwards and fund seamlessly via Razorpay UPI, NetBanking, or bank transfer.",
    icon: Landmark,
  },
  {
    step: "03",
    title: "Track Real-Time Returns",
    description:
      "Monitor live valuation curves, 30–45 minute settlement cycles, and download verifiable PDF investment certificates anytime.",
    icon: TrendingUp,
  },
] as const;

const SECURITY_PILLARS = [
  {
    title: "Bank-Grade Encryption",
    description:
      "All identity records and financial telemetry use AES-256 encryption at rest, TLS 1.3 in transit, and HMAC-SHA256 webhook verification.",
    icon: Lock,
    highlights: [
      "AES-256 storage encryption",
      "HMAC-SHA256 signed webhooks",
      "HttpOnly encrypted JWT sessions",
    ],
  },
  {
    title: "Segregated Client Ledgers",
    description:
      "Every deposit, accrued return, and bank withdrawal is recorded on an isolated client-level ledger separate from operating funds.",
    icon: Vault,
    highlights: [
      "Zero fund co-mingling",
      "Atomic Prisma ledger transactions",
      "Idempotent gateway settlement",
    ],
  },
  {
    title: "Regulatory & KYC Governance",
    description:
      "Strict server-enforced KYC verification gates every payment order and bank withdrawal, backed by immutable compliance audit logs.",
    icon: Building2,
    highlights: [
      "Server-enforced VERIFIED KYC gate",
      "Immutable security audit log",
      "Transparent 0.75% fee schedule",
    ],
  },
] as const;

interface ObsidianLandingProps {
  plans: SerializedPlan[];
  totalAumUsd: number;
  activePositionsCount: number;
  isAuthenticated: boolean;
  portalHref: string;
}

export function ObsidianLanding({
  plans,
  totalAumUsd,
  activePositionsCount,
  isAuthenticated,
  portalHref,
}: ObsidianLandingProps) {
  return (
    <div className="dark relative min-h-screen overflow-x-clip bg-black text-zinc-50 selection:bg-white selection:text-black">
      {/* Subtle monochrome dot & grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(rgba(161, 161, 170, 0.14) 1px, transparent 1px), linear-gradient(to right, rgba(161, 161, 170, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(161, 161, 170, 0.04) 1px, transparent 1px)",
          backgroundSize: "24px 24px, 72px 72px, 72px 72px",
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar
          isAuthenticated={isAuthenticated}
          portalHref={portalHref}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-24 px-4 pt-12 pb-20 sm:px-6 lg:pt-20">
          {/* Two-Column Hero Section */}
          <section className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
            {/* Left Column: Copy, CTAs & Trust Strip */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-7"
            >
              {/* Top Pill Badge */}
              <div className="inline-flex items-center gap-2.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-zinc-300 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-white" />
                </span>
                <span>Zero Lock-In • 30–45 Min Profit Settlement</span>
              </div>

              {/* Bold Headline */}
              <h1 className="text-4xl leading-[1.08] font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Smart Capital.{" "}
                <span className="font-serif font-medium italic text-white">
                  Instant Liquidity.
                </span>
              </h1>

              {/* Subheadline */}
              <p className="max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                Start investing from just{" "}
                <span className="font-mono font-semibold text-zinc-50 tabular-nums">₹100</span>{" "}
                across 10 progressive institutional tiers with segregated ledgers, bank/UPI rails,
                and real-time portfolio tracking.
              </p>

              {/* Two CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  href={isAuthenticated ? portalHref : "/register"}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-black transition-colors hover:bg-zinc-200"
                >
                  {isAuthenticated ? "Open Portfolio Dashboard" : "Start from ₹100"}
                  <ArrowRight className="size-4" />
                </Link>

                <Link
                  href="#packages"
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-transparent px-6 py-3 text-sm font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-900"
                >
                  Explore 10 Tiers
                </Link>
              </div>

              {/* Bottom 3-Column Trust Strip */}
              <div className="grid grid-cols-3 divide-x divide-zinc-800 rounded-2xl border border-zinc-800 bg-[#0A0A0A] py-4">
                <div className="px-4 sm:px-5">
                  <p className="font-mono text-xl font-bold text-zinc-50 tabular-nums sm:text-2xl">
                    ₹100
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">Min. Entry</p>
                </div>
                <div className="px-4 sm:px-5">
                  <p className="font-mono text-xl font-bold text-zinc-50 tabular-nums sm:text-2xl">
                    30–45 Min
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">Settlement Cycle</p>
                </div>
                <div className="px-4 sm:px-5">
                  <p className="font-mono text-xl font-bold text-zinc-50 tabular-nums sm:text-2xl">
                    0 Days
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">Lock-In Period</p>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Monochrome Glassmorphic Dashboard Preview */}
            <HeroPortfolioPreview />
          </section>

          {/* 10-Tier Packages Showcase & Live Calculator Bar */}
          <motion.section
            id="packages"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5 }}
            className="scroll-mt-24 space-y-8"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200">
                  10 Progressive Tiers • ₹100 to ₹25L+
                </span>
                <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
                  Curated Investment{" "}
                  <span className="font-serif font-medium italic text-zinc-200">
                    Packages
                  </span>
                </h2>
                <p className="max-w-2xl text-sm text-zinc-400 sm:text-base">
                  Filter by capital bracket or enter your deposit amount below to automatically match
                  your optimal investment tier.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-zinc-500">
                <span className="font-mono tabular-nums">
                  AUM: <strong className="text-zinc-50">{formatCurrency(totalAumUsd)}</strong>
                </span>
                <span className="font-mono tabular-nums">
                  Mandates: <strong className="text-zinc-50">{activePositionsCount}</strong>
                </span>
              </div>
            </div>

            <TieredPlansShowcase plans={plans} />
          </motion.section>

          {/* How It Works */}
          <motion.section
            id="how-it-works"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5 }}
            className="scroll-mt-24 space-y-8"
          >
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200">
                Onboarding &amp; Settlement Flow
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
                How It{" "}
                <span className="font-serif font-medium italic text-zinc-200">
                  Works
                </span>
              </h2>
              <p className="text-sm text-zinc-400 sm:text-base">
                From verified KYC onboarding to bank/UPI funding and automated return tracking in
                three transparent steps.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-zinc-800 bg-[#0A0A0A] p-6 transition-colors hover:border-zinc-600"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex size-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100">
                        <Icon className="size-5" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-500">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-zinc-50">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.section>

          {/* Security & Custody Section */}
          <motion.section
            id="security"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5 }}
            className="scroll-mt-24 space-y-8 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 sm:p-10"
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200">
                  <ShieldCheck className="size-3.5 text-zinc-100" />
                  Security, Custody &amp; Compliance
                </span>
                <h2 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
                  Institutional safeguards{" "}
                  <span className="font-serif font-medium italic text-zinc-200">
                    at every layer.
                  </span>
                </h2>
                <p className="text-sm text-zinc-400 sm:text-base">
                  Segregated client ledger accounting, cryptographic payment verification, and
                  immutable audit trails.
                </p>
              </div>
              <Link
                href="/privacy-policy"
                className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-3.5 py-2 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-900"
              >
                Security &amp; Privacy Policy
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {SECURITY_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-xl border border-zinc-800 bg-[#0A0A0A] p-5 transition-colors hover:border-zinc-700"
                  >
                    <span className="flex size-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-100">
                      <Icon className="size-4" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-zinc-50">{pillar.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {pillar.description}
                    </p>
                    <ul className="mt-4 space-y-1.5 text-xs text-zinc-300">
                      {pillar.highlights.map((item) => (
                        <li key={item} className="flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 shrink-0 text-zinc-200" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </motion.section>
        </main>

        <SiteFooter variant="obsidian" />
      </div>
    </div>
  );
}
