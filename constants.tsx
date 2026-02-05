
import { GoalCategory, CostType, AssetClass, FundingInstrument, LoanTemplate } from './types';

export const GOAL_TEMPLATES: Record<GoalCategory, any[]> = {
  [GoalCategory.BUSINESS_EXPANSION]: [
    { name: 'Site Preparation & Renovation', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 5 },
    { name: 'Store Interior & Fixtures', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 2 },
    { name: 'Initial Marketing Campaign', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 15 },
    { name: 'Staff Recruitment & Training', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 3 },
    { name: 'Working Capital Buffer', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
  ],
  [GoalCategory.TECH_UPGRADE]: [
    { name: 'Machinery Purchase', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 20 },
    { name: 'Software Licensing', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 10 },
    { name: 'IT Infrastructure Setup', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 5 },
    { name: 'Employee Upskilling', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 8 },
    { name: 'Maintenance Contract', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
  ],
  [GoalCategory.WORKING_CAPITAL]: [
    { name: 'Raw Material Procurement', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 12 },
    { name: 'Inventory Stocking', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 10 },
    { name: 'Salary Reserves', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
    { name: 'Logistics & Supply Chain', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 5 },
    { name: 'Utility Payments', costType: CostType.RECURRING, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
  ],
  [GoalCategory.NEW_PRODUCT]: [
    { name: 'R&D and Prototyping', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
    { name: 'Manufacturing Setup', costType: CostType.ONE_TIME, assetClass: AssetClass.FIXED, revenueImpact: 30 },
    { name: 'Market Research', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 5 },
    { name: 'Packaging Design', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 5 },
    { name: 'Launch Event', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 15 },
  ],
  [GoalCategory.DEBT_RESTRUCTURING]: [
    { name: 'High-Interest Loan Payoff', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 5 },
    { name: 'Consolidation Fees', costType: CostType.ONE_TIME, assetClass: AssetClass.CURRENT, revenueImpact: 0 },
  ]
};

export const INSTRUMENTS: FundingInstrument[] = [
  {
    id: 'term_loan',
    name: 'Term Loan',
    rationale: 'Best for long-term fixed assets like machinery or property.',
    tenure: '3 - 7 Years',
    collateralReq: 'High (Property/Machinery)',
    estInterestRate: [8.5, 11.0]
  },
  {
    id: 'cash_credit',
    name: 'Cash Credit (CC)',
    rationale: 'Ideal for financing daily operations and inventory.',
    tenure: '1 Year (Renewable)',
    collateralReq: 'Stock & Book Debts',
    estInterestRate: [10.0, 13.0]
  },
  {
    id: 'business_loan',
    name: 'Unsecured Business Loan',
    rationale: 'Quick funding for smaller, immediate operational needs.',
    tenure: '1 - 3 Years',
    collateralReq: 'None',
    estInterestRate: [14.0, 18.0]
  },
  {
    id: 'lap',
    name: 'Loan Against Property',
    rationale: 'Utilize your real estate to get low-cost high-value funding.',
    tenure: '5 - 15 Years',
    collateralReq: 'Real Estate',
    estInterestRate: [9.0, 12.0]
  }
];

export const SCOPE_DETAILS: Record<GoalCategory, {
  icon: string;
  maxAmount: string;
  rateRange: string;
  tenureRange: string;
  sampleEMI: string;
  badge: string;
}> = {
  [GoalCategory.BUSINESS_EXPANSION]: {
    icon: '🏢',
    maxAmount: 'Up to ₹5 Crores',
    rateRange: '8.5% - 13%',
    tenureRange: '3 - 15 Years',
    sampleEMI: '₹45,599/mo',
    badge: 'Bank Standard Plan'
  },
  [GoalCategory.TECH_UPGRADE]: {
    icon: '⚙️',
    maxAmount: 'Up to ₹2 Crores',
    rateRange: '10% - 16%',
    tenureRange: '24 - 84 Months',
    sampleEMI: '₹22,244/mo',
    badge: 'Tech Booster'
  },
  [GoalCategory.WORKING_CAPITAL]: {
    icon: '💳',
    maxAmount: 'Up to ₹50 Lakhs',
    rateRange: '11% - 16%',
    tenureRange: '12 - 60 Months',
    sampleEMI: '₹32,150/mo',
    badge: 'Quick Disbursal'
  },
  [GoalCategory.NEW_PRODUCT]: {
    icon: '🚀',
    maxAmount: 'Up to ₹1 Crore',
    rateRange: '9% - 14%',
    tenureRange: '12 - 84 Months',
    sampleEMI: '₹18,750/mo',
    badge: 'Growth Special'
  },
  [GoalCategory.DEBT_RESTRUCTURING]: {
    icon: '⚖️',
    maxAmount: 'Up to ₹10 Crores',
    rateRange: '9% - 18%',
    tenureRange: '12 - 120 Months',
    sampleEMI: '₹85,200/mo',
    badge: 'Consolidation'
  }
};

export const PREMADE_TEMPLATES: Record<GoalCategory, LoanTemplate[]> = {
  [GoalCategory.BUSINESS_EXPANSION]: [
    {
      id: 'be-1',
      name: 'New Branch Setup',
      description: 'Full funding for land, construction, and interiors.',
      amount: 25000000,
      interestRate: 9.5,
      tenure: 120,
      emi: 323000,
      roadmap: [
        { id: '1', title: 'Site Identification & Lease', startMonth: 0, durationMonths: 2, status: 'completed', assignee: 'Client' },
        { id: '2', title: 'Architectural Blueprint', startMonth: 1, durationMonths: 2, status: 'in-progress', assignee: 'Architect' },
        { id: '3', title: 'Loan Disbursement 1 (Foundation)', startMonth: 3, durationMonths: 1, status: 'planned', assignee: 'Bank' },
        { id: '4', title: 'Construction Phase 1', startMonth: 3, durationMonths: 6, status: 'planned', assignee: 'Contractor' },
        { id: '5', title: 'Interiors & Finishing', startMonth: 8, durationMonths: 3, status: 'planned', assignee: 'Contractor' }
      ]
    },
    {
      id: 'be-2',
      name: 'Warehouse Construction',
      description: 'Large scale storage facility setup.',
      amount: 15000000,
      interestRate: 9.0,
      tenure: 180,
      emi: 152000,
      roadmap: [
        { id: '1', title: 'Land Acquisition', startMonth: 0, durationMonths: 3, status: 'planned', assignee: 'Client' },
        { id: '2', title: 'Permit Approvals', startMonth: 2, durationMonths: 2, status: 'planned', assignee: 'Legal' },
        { id: '3', title: 'Structural Construction', startMonth: 4, durationMonths: 8, status: 'planned', assignee: 'Contractor' },
        { id: '4', title: 'Automation Installation', startMonth: 10, durationMonths: 4, status: 'planned', assignee: 'Vendor' }
      ]
    },
    {
      id: 'be-3',
      name: 'Factory Renovation',
      description: 'Modernizing existing plant and machinery.',
      amount: 7500000,
      interestRate: 10.5,
      tenure: 60,
      emi: 161000,
      roadmap: [
        { id: '1', title: 'Audit & Assessment', startMonth: 0, durationMonths: 1, status: 'in-progress', assignee: 'Auditor' },
        { id: '2', title: 'Machinery Procurement', startMonth: 1, durationMonths: 2, status: 'planned', assignee: 'Purchase Dept' },
        { id: '3', title: 'Shutdown & Installation', startMonth: 3, durationMonths: 2, status: 'planned', assignee: 'Tech Team' }
      ]
    },
    {
      id: 'be-4',
      name: 'Office Modernization',
      description: 'Upgrading corporate office infrastructure.',
      amount: 5000000,
      interestRate: 11.0,
      tenure: 48,
      emi: 129000,
      roadmap: [
        { id: '1', title: 'Design Finalization', startMonth: 0, durationMonths: 1, status: 'planned', assignee: 'Designer' },
        { id: '2', title: 'Furniture Procurement', startMonth: 1, durationMonths: 2, status: 'planned', assignee: 'Vendor' },
        { id: '3', title: 'IT Infrastructure Upgrade', startMonth: 2, durationMonths: 1, status: 'planned', assignee: 'IT Team' }
      ]
    },
    {
      id: 'be-5',
      name: 'Retail Chain Expansion',
      description: 'Opening 5 new retail outlets.',
      amount: 10000000,
      interestRate: 9.8,
      tenure: 84,
      emi: 165000,
      roadmap: [
        { id: '1', title: 'Market Analysis', startMonth: 0, durationMonths: 2, status: 'completed', assignee: 'Consultant' },
        { id: '2', title: 'Location Scouting', startMonth: 1, durationMonths: 2, status: 'in-progress', assignee: 'Sales Team' },
        { id: '3', title: 'Store Setups (Parallel)', startMonth: 3, durationMonths: 4, status: 'planned', assignee: 'Ops Team' }
      ]
    },
  ],
  [GoalCategory.TECH_UPGRADE]: [
    {
      id: 'tu-1',
      name: 'Complete Digital Transformation',
      description: 'ERP, CRM, and hardware overhaul.',
      amount: 8000000,
      interestRate: 10.5,
      tenure: 60,
      emi: 172000,
      roadmap: [
        { id: '1', title: 'Requirement Gathering', startMonth: 0, durationMonths: 2, status: 'planned', assignee: 'BA Team' },
        { id: '2', title: 'Vendor Selection', startMonth: 1, durationMonths: 2, status: 'planned', assignee: 'Procurement' },
        { id: '3', title: 'Implementation Phase 1', startMonth: 3, durationMonths: 6, status: 'planned', assignee: 'Vendor' },
        { id: '4', title: 'Training & Go-Live', startMonth: 8, durationMonths: 2, status: 'planned', assignee: 'HR' }
      ]
    },
    { id: 'tu-2', name: 'Server & Cloud Migration', description: 'Moving infrastructure to the cloud.', amount: 3000000, interestRate: 11.5, tenure: 36, emi: 99000, roadmap: [] },
    { id: 'tu-3', name: 'Cybersecurity Implementation', description: 'Firewalls, security software, and audits.', amount: 1500000, interestRate: 12.0, tenure: 24, emi: 70000, roadmap: [] },
    { id: 'tu-4', name: 'Automated Machinery', description: 'Robotic process automation equipment.', amount: 12000000, interestRate: 9.5, tenure: 84, emi: 196000, roadmap: [] },
    { id: 'tu-5', name: 'Software Licensing', description: 'Bulk licenses for design & dev software.', amount: 2000000, interestRate: 11.0, tenure: 36, emi: 65000, roadmap: [] },
  ],
  [GoalCategory.WORKING_CAPITAL]: [
    {
      id: 'wc-1',
      name: 'Inventory Restocking',
      description: 'Prepare for seasonal demand.',
      amount: 2500000,
      interestRate: 12.0,
      tenure: 12,
      emi: 222000,
      roadmap: [
        { id: '1', title: 'Demand Forecasting', startMonth: 0, durationMonths: 1, status: 'completed', assignee: 'Sales' },
        { id: '2', title: 'PO Issuance', startMonth: 0, durationMonths: 1, status: 'in-progress', assignee: 'Purchase' },
        { id: '3', title: 'Delivery & Stocking', startMonth: 1, durationMonths: 2, status: 'planned', assignee: 'Logistics' }
      ]
    },
    { id: 'wc-2', name: 'Vendor Payments', description: 'Clearing backlog of accounts payable.', amount: 1500000, interestRate: 13.0, tenure: 6, emi: 259000, roadmap: [] },
    { id: 'wc-3', name: 'Salary Reserves', description: 'Buffer for 3 months of payroll.', amount: 3000000, interestRate: 11.5, tenure: 12, emi: 265000, roadmap: [] },
    { id: 'wc-4', name: 'Marketing & Sales Ops', description: 'Funding daily operational expenses.', amount: 1000000, interestRate: 14.0, tenure: 12, emi: 89000, roadmap: [] },
  ],
  [GoalCategory.NEW_PRODUCT]: [
    {
      id: 'np-1',
      name: 'Product R&D',
      description: 'Research, design, and prototyping phase.',
      amount: 5000000,
      interestRate: 11.0,
      tenure: 36,
      emi: 164000,
      roadmap: [
        { id: '1', title: 'Concept Validation', startMonth: 0, durationMonths: 2, status: 'completed', assignee: 'R&D' },
        { id: '2', title: 'Prototype Development', startMonth: 1, durationMonths: 4, status: 'in-progress', assignee: 'Engineering' },
        { id: '3', title: 'User Testing', startMonth: 4, durationMonths: 2, status: 'planned', assignee: 'QA' }
      ]
    },
    { id: 'np-2', name: 'Launch Marketing Blitz', description: 'Aggressive go-to-market campaign.', amount: 2000000, interestRate: 13.5, tenure: 12, emi: 179000, roadmap: [] },
    { id: 'np-3', name: 'Pilot Production Run', description: 'Small batch manufacturing.', amount: 3500000, interestRate: 12.0, tenure: 24, emi: 165000, roadmap: [] },
    { id: 'np-4', name: 'Patent & IP Registration', description: 'Legal costs for intellectual property.', amount: 500000, interestRate: 14.0, tenure: 12, emi: 45000, roadmap: [] },
  ],
  [GoalCategory.DEBT_RESTRUCTURING]: [
    {
      id: 'dr-1',
      name: 'High-Interest Loan Consolidation',
      description: 'Combine multiple loans into one.',
      amount: 20000000,
      interestRate: 9.0,
      tenure: 120,
      emi: 253000,
      roadmap: [
        { id: '1', title: 'Debt Audit', startMonth: 0, durationMonths: 1, status: 'completed', assignee: 'Finance' },
        { id: '2', title: 'Lender Negotiation', startMonth: 1, durationMonths: 2, status: 'in-progress', assignee: 'CFO' },
        { id: '3', title: 'Consolidation Disbursement', startMonth: 3, durationMonths: 1, status: 'planned', assignee: 'Bank' }
      ]
    },
    { id: 'dr-2', name: 'Working Capital Refinancing', description: 'Convert short-term debt to long-term.', amount: 5000000, interestRate: 10.0, tenure: 60, emi: 106000, roadmap: [] },
  ]
};
