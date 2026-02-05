
export enum GoalCategory {
  BUSINESS_EXPANSION = 'Business Expansion',
  TECH_UPGRADE = 'Technology Upgrade',
  WORKING_CAPITAL = 'Working Capital Gap',
  NEW_PRODUCT = 'New Product Launch',
  DEBT_RESTRUCTURING = 'Debt Restructuring'
}

export enum CostType {
  ONE_TIME = 'One-time',
  RECURRING = 'Recurring'
}

export enum AssetClass {
  FIXED = 'Fixed Asset',
  CURRENT = 'Current Asset'
}

export interface Activity {
  id: string;
  name: string;
  category: string;
  costType: CostType;
  assetClass: AssetClass;
  estimatedCost: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  duration: number; // Months
  fundingInstrument: string;
  interestRate: number; // Annual %
  disbursementType?: 'lump_sum' | 'tranches'; // New field
  trancheCount?: number; // New field
  revenueImpact: number; // Estimated % increase in revenue
}

export interface FundingInstrument {
  id: string;
  name: string;
  rationale: string;
  tenure: string;
  collateralReq: string;
  estInterestRate: [number, number]; // Range [min, max]
}

export interface ProjectState {
  goal: GoalCategory | null;
  rawAmount: number;
  hasCollateral: boolean;
  collateralType: string;
  activities: Activity[];
  creditScore?: number;
  projectStartDate: string; // YYYY-MM-DD
  projectEndDate: string;   // YYYY-MM-DD
}

export interface RepaymentSchedule {
  month: number;
  principal: number;
  interest: number;
  balance: number;
  emi: number;
}

export interface RoadmapStep {
  id: string;
  title: string;
  startMonth: number;
  durationMonths: number;
  status: 'planned' | 'in-progress' | 'completed';
  assignee: string;
  dependencies?: string[];
}

export interface LoanTemplate {
  id: string;
  name: string;
  description: string;
  amount: number;
  minAmount?: number;
  maxAmount?: number;
  interestRate: number; // Annual %
  tenure: number; // Months
  emi: number; // Estimated
  roadmap: RoadmapStep[];
  customActivities?: Partial<Activity>[];
}
