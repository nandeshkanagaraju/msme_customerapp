
import { Activity, RepaymentSchedule } from '../types';

export const calculateEMI = (principal: number, annualRate: number, months: number): number => {
  if (annualRate === 0) return principal / months;
  const monthlyRate = annualRate / 12 / 100;
  const emi = (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
  return emi;
};

export const generateAmortizationTable = (principal: number, annualRate: number, months: number): RepaymentSchedule[] => {
  const emi = calculateEMI(principal, annualRate, months);
  const monthlyRate = annualRate / 12 / 100;
  let balance = principal;
  const schedule: RepaymentSchedule[] = [];

  for (let m = 1; m <= months; m++) {
    const interest = balance * monthlyRate;
    const principalPaid = emi - interest;
    balance -= principalPaid;
    
    schedule.push({
      month: m,
      principal: principalPaid,
      interest: interest,
      balance: Math.max(0, balance),
      emi: emi
    });
  }
  return schedule;
};

export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(value);
};
