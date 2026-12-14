import { KycStatus, PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database with paise-denominated BigInt models...");

  const [adminPasswordHash, clientPasswordHash] = await Promise.all([
    bcrypt.hash("AdminPass123!", 10),
    bcrypt.hash("ClientPass123!", 10),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: "admin@meridiancapital.io" },
    update: {
      name: "Elena Vance",
      role: UserRole.ADMIN,
      kycStatus: KycStatus.VERIFIED,
      passwordHash: adminPasswordHash,
    },
    create: {
      email: "admin@meridiancapital.io",
      name: "Elena Vance",
      role: UserRole.ADMIN,
      kycStatus: KycStatus.VERIFIED,
      passwordHash: adminPasswordHash,
    },
  });

  await prisma.wallet.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      investedPrincipal: 0n,
      accruedReturns: 0n,
      availableToWithdraw: 0n,
    },
  });

  const client = await prisma.user.upsert({
    where: { email: "alex.morgan@example.com" },
    update: {
      name: "Alex Morgan",
      role: UserRole.CLIENT,
      kycStatus: KycStatus.VERIFIED,
      passwordHash: clientPasswordHash,
    },
    create: {
      email: "alex.morgan@example.com",
      name: "Alex Morgan",
      role: UserRole.CLIENT,
      kycStatus: KycStatus.VERIFIED,
      passwordHash: clientPasswordHash,
    },
  });

  await prisma.wallet.upsert({
    where: { userId: client.id },
    update: {},
    create: {
      userId: client.id,
      investedPrincipal: 0n,
      accruedReturns: 0n,
      availableToWithdraw: 0n,
    },
  });

  // 10 Investment Plans in INR paise (₹100 = 10000 paise)
  const tiers = [
    {
      tierLevel: 1,
      name: "Micro Starter",
      minAmountPaise: 10000n, // ₹100
      maxAmountPaise: 99900n, // ₹999
      cycleRoiBps: 650, // 6.50%
      settlementMinutes: 30,
      isInstantLiquidity: true,
      badgeText: "Starter",
    },
    {
      tierLevel: 2,
      name: "Seed Builder",
      minAmountPaise: 100000n, // ₹1,000
      maxAmountPaise: 499900n, // ₹4,999
      cycleRoiBps: 750, // 7.50%
      settlementMinutes: 30,
      isInstantLiquidity: true,
      badgeText: "Starter",
    },
    {
      tierLevel: 3,
      name: "Growth Essential",
      minAmountPaise: 500000n, // ₹5,000
      maxAmountPaise: 1499900n, // ₹14,999
      cycleRoiBps: 900, // 9.00%
      settlementMinutes: 35,
      isInstantLiquidity: true,
      badgeText: "Entry Growth",
    },
    {
      tierLevel: 4,
      name: "Wealth Accelerator",
      minAmountPaise: 1500000n, // ₹15,000
      maxAmountPaise: 4999900n, // ₹49,999
      cycleRoiBps: 1120, // 11.20%
      settlementMinutes: 35,
      isInstantLiquidity: true,
      badgeText: "Most Popular",
    },
    {
      tierLevel: 5,
      name: "Plus Portfolio",
      minAmountPaise: 5000000n, // ₹50,000
      maxAmountPaise: 9999900n, // ₹99,999
      cycleRoiBps: 1280, // 12.80%
      settlementMinutes: 35,
      isInstantLiquidity: true,
      badgeText: "Core Plus",
    },
    {
      tierLevel: 6,
      name: "Pro Capital",
      minAmountPaise: 10000000n, // ₹1,00,000
      maxAmountPaise: 24999900n, // ₹2,49,999
      cycleRoiBps: 1450, // 14.50%
      settlementMinutes: 40,
      isInstantLiquidity: true,
      badgeText: "Pro Choice",
    },
    {
      tierLevel: 7,
      name: "Premier Select",
      minAmountPaise: 25000000n, // ₹2,50,000
      maxAmountPaise: 49999900n, // ₹4,99,999
      cycleRoiBps: 1600, // 16.00%
      settlementMinutes: 40,
      isInstantLiquidity: true,
      badgeText: "Premier",
    },
    {
      tierLevel: 8,
      name: "Executive Vault",
      minAmountPaise: 50000000n, // ₹5,00,000
      maxAmountPaise: 99999900n, // ₹9,99,999
      cycleRoiBps: 1750, // 17.50%
      settlementMinutes: 40,
      isInstantLiquidity: true,
      badgeText: "Executive",
    },
    {
      tierLevel: 9,
      name: "Sovereign HNI",
      minAmountPaise: 100000000n, // ₹10,00,000
      maxAmountPaise: 249999900n, // ₹24,99,999
      cycleRoiBps: 1920, // 19.20%
      settlementMinutes: 45,
      isInstantLiquidity: true,
      badgeText: "HNI",
    },
    {
      tierLevel: 10,
      name: "Apex Institutional",
      minAmountPaise: 250000000n, // ₹25,00,000
      maxAmountPaise: null, // No upper cap
      cycleRoiBps: 2150, // 21.50%
      settlementMinutes: 45,
      isInstantLiquidity: true,
      badgeText: "VIP",
    },
  ];

  for (const tier of tiers) {
    await prisma.investmentPlan.upsert({
      where: { tierLevel: tier.tierLevel },
      update: tier,
      create: tier,
    });
  }

  console.log("Seed complete:", {
    admin: admin.email,
    client: client.email,
    plansCount: tiers.length,
  });
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
