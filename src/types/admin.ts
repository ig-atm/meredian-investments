import type {
  KycStatus,
  PositionStatus,
  RiskLevel,
  TransactionStatus,
  TransactionType,
  UserRole,
  WithdrawalStatus,
} from "@/types/domain";

export interface AdminClientRecord {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  kycStatus: KycStatus;
  kycEntityName: string | null;
  kycDocumentType: string | null;
  kycDocumentNumber: string | null;
  kycSubmittedAt: string | null;
  emailVerified: string | null;
  createdAt: string;
  positionsCount: number;
  totalPrincipalUsd: number;
  totalCurrentValueUsd: number;
}

export interface AdminPlanRecord {
  id: string;
  name: string;
  description: string | null;
  riskLevel: RiskLevel;
  expectedRoiPercent: number;
  lockInMonths: number;
  minAmount: number;
  activePositionsCount: number;
  totalPositionsCount: number;
  activeAumUsd: number;
}

export interface AdminPositionRecord {
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string;
  planId: string;
  planName: string;
  principalAmount: number;
  currentValue: number;
  startDate: string;
  status: PositionStatus;
}

export interface AdminTransactionRecord {
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string;
  planName: string | null;
  type: TransactionType;
  amount: number;
  baseAmountUsd: number | null;
  currency: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  status: TransactionStatus;
  createdAt: string;
}

export interface AdminWithdrawalRecord {
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string;
  amount: number;
  status: WithdrawalStatus;
  utrNumber: string | null;
  adminNote: string | null;
  createdAt: string;
  bankAccount: {
    bankName: string;
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
  };
}

export interface AdminAuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  action: string;
  targetId: string;
  metadata: string | null;
  timestamp: string;
}
