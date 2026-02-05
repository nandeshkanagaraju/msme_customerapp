import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Stepper } from './components/Stepper';
import { Auth } from './components/Auth';
import { supabase } from './services/supabaseClient';
import { Session } from '@supabase/supabase-js';
import {
  GoalCategory,
  ProjectState,
  Activity,
  CostType,
  AssetClass
} from './types';
import { GOAL_TEMPLATES, INSTRUMENTS } from './constants';
import { formatCurrency, calculateEMI, generateAmortizationTable } from './services/financeService';
import { getAIBlueprintSummary, getSchemeRecommendations } from './services/geminiService';
import { generateStrategicPlans } from './services/openaiService';
import { GoalDiscovery } from './components/GoalDiscovery';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, ComposedChart, Line
} from 'recharts';
import { GoogleGenAI, Type } from "@google/genai";
import { generateCalendarGrid, getEventsForMonth, getMonthName, CalendarEvent } from './utils/calendarUtils';

const STEPS = [
  'Goal Discovery',
  'Collateral Check',
  'Activity Breakdown',
  'Costing & Timing',
  'Time Planner',
  'Calendar Check',
  'Plan Selection',
  'Final Blueprint'
];

interface AIPlan {
  id: string;
  name: string;
  description: string;
  strategy: string;
  pros: string[];
  repaymentType: 'standard' | 'step_up' | 'balloon' | 'moratorium';
  interestAdjustment: number;
  tenureAdjustment: number;
  tenure: number;
  interestRate: number;
  emi: number;
  roadmap: any[];
}

const generateRepaymentSchedule = (amount: number, rate: number, tenure: number, type: string) => {
  const schedule = [];
  const monthlyRate = rate / 12 / 100;
  let balance = amount;

  if (type === 'moratorium') {
    // Interest only for first 20% of tenure
    const moratoriumMonths = Math.ceil(tenure * 0.2);
    for (let i = 1; i <= tenure; i++) {
      const interest = balance * monthlyRate;
      let principal = 0;
      let emi = interest;

      if (i > moratoriumMonths) {
        // Standard amortization for remaining
        const remainingTenure = tenure - moratoriumMonths;
        const standardEMI = (balance * monthlyRate * Math.pow(1 + monthlyRate, remainingTenure)) / (Math.pow(1 + monthlyRate, remainingTenure) - 1);
        emi = standardEMI;
        principal = emi - interest;
      }

      balance -= principal;
      schedule.push({ month: i, emi, principal, interest, balance: Math.max(0, balance) });
    }
  } else if (type === 'step_up') {
    // Start low (70% of standard EMI), increase by 10% every year
    const standardEMI = (amount * monthlyRate * Math.pow(1 + monthlyRate, tenure)) / (Math.pow(1 + monthlyRate, tenure) - 1);
    let currentEMI = standardEMI * 0.7;

    for (let i = 1; i <= tenure; i++) {
      const interest = balance * monthlyRate;
      if (i % 12 === 1 && i > 1) currentEMI *= 1.1; // Increase 10% each year

      let emi = currentEMI;
      // Adjust final EMI to clear balance
      if (i === tenure) emi = balance + interest;

      const principal = emi - interest;
      balance -= principal;
      schedule.push({ month: i, emi, principal, interest, balance: Math.max(0, balance) });
    }
  } else if (type === 'balloon') {
    // Lower monthly EMI, with balloon payment at the end
    const balloonPercent = 0.25; // 25% balloon at end
    const balloonAmount = amount * balloonPercent;
    const regularPrincipal = amount - balloonAmount;

    // Calculate EMI for the regular principal portion
    const regularEMI = (regularPrincipal * monthlyRate * Math.pow(1 + monthlyRate, tenure - 1)) / (Math.pow(1 + monthlyRate, tenure - 1) - 1);

    let regularBalance = regularPrincipal;

    for (let i = 1; i <= tenure; i++) {
      let emi, principal, interest;

      if (i < tenure) {
        // Regular months: pay down the regular principal
        interest = regularBalance * monthlyRate;
        emi = regularEMI;
        principal = emi - interest;
        regularBalance -= principal;
      } else {
        // Final month: balloon payment + remaining regular principal + interest on both
        const regularInterest = regularBalance * monthlyRate;
        const balloonInterest = balloonAmount * monthlyRate;
        interest = regularInterest + balloonInterest;
        principal = regularBalance + balloonAmount;
        emi = principal + interest;
        regularBalance = 0;
      }

      balance -= principal;
      schedule.push({ month: i, emi, principal, interest, balance: Math.max(0, balance) });
    }
  } else {
    // Standard
    const emi = (amount * monthlyRate * Math.pow(1 + monthlyRate, tenure)) / (Math.pow(1 + monthlyRate, tenure) - 1);
    for (let i = 1; i <= tenure; i++) {
      const interest = balance * monthlyRate;
      const principal = emi - interest;
      balance -= principal;
      schedule.push({ month: i, emi, principal, interest, balance: Math.max(0, balance) });
    }
  }
  return schedule;
};





const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [fetchingScore, setFetchingScore] = useState(false);
  const [aiPlansLoading, setAiPlansLoading] = useState(false);
  const [showFullSchedule, setShowFullSchedule] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [aiPlans, setAiPlans] = useState<AIPlan[]>([]);
  // Calendar State
  const [calDate, setCalDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Auth: Check session on mount
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const defaultStart = new Date().toISOString().split('T')[0];
  const defaultEnd = new Date(new Date().setFullYear(new Date().getFullYear() + 2)).toISOString().split('T')[0];

  const [project, setProject] = useState<ProjectState>({
    goal: null,
    rawAmount: 0,
    hasCollateral: false,
    collateralType: '',
    activities: [],
    creditScore: 750,
    projectStartDate: defaultStart,
    projectEndDate: defaultEnd,
  });

  const [aiSummary, setAiSummary] = useState<string>('');
  const [schemes, setSchemes] = useState<any[]>([]);
  const [selectedRepaymentView, setSelectedRepaymentView] = useState<string | null>(null);

  const monthDiff = (d1: string, d2: string) => {
    const date1 = new Date(d1);
    const date2 = new Date(d2);
    let months = (date2.getFullYear() - date1.getFullYear()) * 12;
    months -= date1.getMonth();
    months += date2.getMonth();
    return months <= 0 ? 1 : months;
  };

  const handleSelectGoal = (goal: GoalCategory, amount: number) => {
    const templates = GOAL_TEMPLATES[goal] || [];
    const initialActivities = templates.map((t, idx) => {
      const start = new Date(project.projectStartDate);
      start.setMonth(start.getMonth() + (idx * 2));
      const end = new Date(start);
      end.setMonth(end.getMonth() + 12);

      return {
        ...t,
        id: `act-${idx}-${Date.now()}`,
        estimatedCost: Math.round(amount / templates.length),
        startDate: start.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0],
        duration: 12,
        fundingInstrument: t.assetClass === AssetClass.FIXED ? 'term_loan' : 'business_loan',
        interestRate: project.hasCollateral ? 9.5 : 14.5,
      };
    });

    setProject(prev => ({
      ...prev,
      goal,
      rawAmount: amount,
      activities: initialActivities
    }));
    setStep(1);
  };

  const updateActivity = (id: string, updates: Partial<Activity>) => {
    setProject(prev => ({
      ...prev,
      activities: prev.activities.map(a => {
        if (a.id === id) {
          const newAct = { ...a, ...updates };
          if (updates.startDate || updates.endDate) {
            newAct.duration = Math.max(1, monthDiff(newAct.startDate, newAct.endDate));
          }
          return newAct;
        }
        return a;
      })
    }));
  };

  const simulateCreditScoreFetch = () => {
    setFetchingScore(true);
    setTimeout(() => {
      const score = 650 + Math.floor(Math.random() * 200);
      setProject(p => ({ ...p, creditScore: score }));
      setFetchingScore(false);
    }, 1500);
  };



  const totalCost = useMemo(() => project.activities.reduce((sum, a) => sum + a.estimatedCost, 0), [project.activities]);

  const totalInterest = useMemo(() => {
    return project.activities.reduce((sum, a) => {
      const emi = calculateEMI(a.estimatedCost, a.interestRate, a.duration);
      return sum + (emi * a.duration - a.estimatedCost);
    }, 0);
  }, [project.activities]);

  const monthlyCashFlows = useMemo(() => {
    const totalMonths = monthDiff(project.projectStartDate, project.projectEndDate);
    const requirements = Array(Math.max(24, totalMonths)).fill(0);
    project.activities.forEach(a => {
      const startIdx = monthDiff(project.projectStartDate, a.startDate);
      const perMonth = a.estimatedCost / a.duration;
      for (let i = startIdx; i < Math.min(requirements.length, startIdx + a.duration); i++) {
        requirements[i] += perMonth;
      }
    });
    return requirements.map((amt, idx) => ({ month: `M${idx + 1}`, requirement: Math.round(amt) }));
  }, [project.activities, project.projectStartDate, project.projectEndDate]);

  const fundingMixData = useMemo(() => {
    const mix: Record<string, number> = {};
    project.activities.forEach(a => {
      const inst = INSTRUMENTS.find(i => i.id === a.fundingInstrument)?.name || 'Other';
      mix[inst] = (mix[inst] || 0) + a.estimatedCost;
    });
    return Object.entries(mix).map(([name, value]) => ({ name, value }));
  }, [project.activities]);

  const riskAssessment = useMemo(() => {
    let score = project.creditScore && project.creditScore < 700 ? 60 : 20;
    if (!project.hasCollateral) score += 20;
    return { score: Math.min(100, score) };
  }, [project.creditScore, project.hasCollateral]);

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  const generateAIPlans = async () => {
    if (!project.goal) return;
    setAiPlansLoading(true);
    try {
      const plans = await generateStrategicPlans(project, import.meta.env.VITE_OPENAI_API_KEY!);
      setAiPlans(plans);
    } catch (error) {
      console.error("Failed to fetch AI plans:", error);
    } finally {
      setAiPlansLoading(false);
    }
  };

  const selectPlan = (plan: AIPlan) => {
    setSelectedPlanId(plan.id);
    setProject(prev => ({
      ...prev,
      activities: prev.activities.map(a => ({
        ...a,
        interestRate: Math.max(7, a.interestRate + plan.interestAdjustment),
        duration: Math.max(6, a.duration + plan.tenureAdjustment)
      }))
    }));
  };

  const finalizeAndShowBlueprint = async () => {
    setLoading(true);
    try {
      const summary = await getAIBlueprintSummary(project);
      setAiSummary(summary);
      setStep(7);
    } catch (error) {
      console.error("Failed to finalize blueprint:", error);
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = () => {
    return (
      <div className="max-w-5xl mx-auto">
        {/* STEP 0: GOAL DISCOVERY */}
        {step === 0 && (
          <GoalDiscovery
            onSelectGoal={handleSelectGoal}
            onSelectTemplate={(goal, template) => {
              if (template.customActivities) {
                // Handle Custom AI Template
                const newActivities = template.customActivities.map((a, index) => ({
                  id: a.id || `act-${index}`,
                  name: a.name || 'Custom Activity',
                  costType: a.costType || 'One-time',
                  assetClass: a.assetClass || 'Fixed',
                  estimatedCost: a.estimatedCost || 0,
                  startDate: new Date(), // Default to today
                  endDate: new Date(new Date().setMonth(new Date().getMonth() + (a.duration || 1))),
                  fundingInstrument: a.fundingInstrument,
                  interestRate: a.interestRate,
                  status: 'planned'
                }));

                setProject(prev => ({
                  ...prev,
                  goal,
                  rawAmount: template.amount,
                  activities: newActivities as any[]
                }));

                // Move directly to next step, bypassing handleSelectGoal activity generation
                setStep(1);
              } else {
                // Default Template Logic
                setProject(prev => ({
                  ...prev,
                  goal,
                  rawAmount: template.amount,
                }));
                handleSelectGoal(goal, template.amount);
              }
            }}
          />
        )}

        {/* STEP 1: COLLATERAL */}
        {step === 1 && (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10 animate-in fade-in duration-500">
            <h2 className="text-2xl font-black text-slate-800 mb-2">Collateral & Credit</h2>
            <p className="text-slate-500 mb-8">This determines your risk rating and eligibility for specialized schemes.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-4">
                <button
                  onClick={() => setProject(p => ({ ...p, hasCollateral: true }))}
                  className={`w-full p-8 border-2 rounded-3xl text-left transition-all ${project.hasCollateral ? 'border-indigo-600 bg-indigo-50' : 'border-slate-100 hover:border-slate-300'}`}
                >
                  <div className="flex items-center gap-4 mb-2">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${project.hasCollateral ? 'border-indigo-600' : 'border-slate-300'}`}>
                      {project.hasCollateral && <div className="w-3 h-3 bg-indigo-600 rounded-full" />}
                    </div>
                    <span className="text-xl font-black text-slate-800">Secured Plan</span>
                  </div>
                  <p className="text-sm text-slate-500 font-medium">Lower interest rates using fixed assets or property.</p>
                </button>
                <button
                  onClick={() => setProject(p => ({ ...p, hasCollateral: false }))}
                  className={`w-full p-8 border-2 rounded-3xl text-left transition-all ${!project.hasCollateral ? 'border-indigo-600 bg-indigo-50' : 'border-slate-100 hover:border-slate-300'}`}
                >
                  <div className="flex items-center gap-4 mb-2">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${!project.hasCollateral ? 'border-indigo-600' : 'border-slate-300'}`}>
                      {!project.hasCollateral && <div className="w-3 h-3 bg-indigo-600 rounded-full" />}
                    </div>
                    <span className="text-xl font-black text-slate-800">Unsecured Plan</span>
                  </div>
                  <p className="text-sm text-slate-500 font-medium">Faster disbursement without asset pledge.</p>
                </button>
              </div>

              <div className="bg-slate-50 rounded-3xl p-10 flex flex-col items-center justify-center border border-slate-100">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-xl border-4 border-indigo-100 mb-6">
                  <span className="text-3xl font-black text-indigo-600">{project.creditScore || '---'}</span>
                </div>
                <h4 className="text-lg font-black text-slate-800 mb-2">Credit Score Health</h4>
                <button onClick={simulateCreditScoreFetch} disabled={fetchingScore} className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 shadow-lg shadow-indigo-100">
                  {fetchingScore ? 'Syncing...' : 'Sync CIBIL Data'}
                </button>
              </div>
            </div>

            <div className="flex justify-between mt-12 pt-8 border-t border-slate-100">
              <button onClick={() => setStep(0)} className="px-8 py-3 text-slate-400 font-black hover:text-slate-600">BACK</button>
              <button onClick={() => setStep(2)} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-black shadow-xl hover:bg-slate-800">NEXT: BREAKDOWN</button>
            </div>
          </div>
        )}

        {/* STEP 2: ACTIVITY BREAKDOWN */}
        {
          step === 2 && (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10">
              <h2 className="text-2xl font-black text-slate-800 mb-6">Itemized Funding Lines</h2>
              <div className="space-y-4 mb-10 max-h-[450px] overflow-y-auto pr-4 scrollbar-thin">
                {project.activities.map((act, idx) => (
                  <div key={act.id} className="flex items-center gap-6 p-6 bg-slate-50 rounded-3xl group border border-transparent hover:bg-white hover:border-slate-200 hover:shadow-lg transition-all">
                    <div className="w-8 h-8 bg-white border border-slate-200 rounded-lg flex items-center justify-center font-mono text-sm font-bold text-slate-400">{idx + 1}</div>
                    <input
                      type="text"
                      value={act.name}
                      onChange={(e) => updateActivity(act.id, { name: e.target.value })}
                      className="flex-1 bg-transparent text-lg font-black text-slate-700 outline-none focus:text-indigo-600"
                    />
                    <div className="flex items-center gap-3">
                      <select
                        value={act.assetClass}
                        onChange={(e) => updateActivity(act.id, { assetClass: e.target.value as AssetClass })}
                        className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black text-slate-500 uppercase outline-none shadow-sm"
                      >
                        <option value={AssetClass.FIXED}>Fixed Asset</option>
                        <option value={AssetClass.CURRENT}>Current Asset</option>
                      </select>
                      <button onClick={() => setProject(p => ({ ...p, activities: p.activities.filter(a => a.id !== act.id) }))} className="p-2 text-slate-300 hover:text-red-500">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  onClick={() => {
                    const newId = `act-${Date.now()}`;
                    setProject(p => ({
                      ...p,
                      activities: [...p.activities, {
                        id: newId,
                        name: 'New Activity',
                        costType: CostType.ONE_TIME,
                        assetClass: AssetClass.FIXED,
                        estimatedCost: 0,
                        startDate: project.projectStartDate,
                        endDate: project.projectEndDate,
                        duration: 1,
                        fundingInstrument: 'term_loan',
                        interestRate: 10.0,
                        revenueImpact: 0,
                        status: 'planned',
                        disbursementType: 'lump_sum'
                      }]
                    }))
                  }}
                  className="w-full py-4 mb-10 border-2 border-dashed border-slate-300 rounded-3xl text-slate-400 font-bold hover:border-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 transition-all flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4"></path></svg>
                  ADD NEW LINE ITEM
                </button>
              </div>
              <div className="flex justify-between">
                <button onClick={() => setStep(1)} className="px-8 py-3 text-slate-400 font-black hover:text-slate-600">BACK</button>
                <button onClick={() => setStep(3)} className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl hover:bg-indigo-700">NEXT: ASSIGN COSTS</button>
              </div>
            </div>
          )
        }

        {/* STEP 3: COSTING */}
        {
          step === 3 && (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10">
              <h2 className="text-2xl font-black text-slate-800 mb-8">Modeling Capital Cost</h2>
              <div className="space-y-6 mb-10 max-h-[500px] overflow-y-auto pr-4 scrollbar-thin">
                {project.activities.map((act) => (
                  <div key={act.id} className="p-8 border-2 border-slate-50 rounded-3xl bg-slate-50/50">
                    <h4 className="font-black text-slate-800 mb-6 text-lg tracking-tight">{act.name}</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Amount (₹)</label>
                        <input type="number" value={act.estimatedCost} onChange={(e) => updateActivity(act.id, { estimatedCost: parseInt(e.target.value) || 0 })} className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl text-lg font-black outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Int. Rate (%)</label>
                        <input type="number" step="0.1" value={act.interestRate} onChange={(e) => updateActivity(act.id, { interestRate: parseFloat(e.target.value) || 0 })} className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Tenure (Mos)</label>
                        <input type="number" value={act.duration} onChange={(e) => updateActivity(act.id, { duration: parseInt(e.target.value) || 1 })} className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Product Type</label>
                        <select value={act.fundingInstrument} onChange={(e) => updateActivity(act.id, { fundingInstrument: e.target.value })} className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl text-xs font-black outline-none shadow-sm">
                          {INSTRUMENTS.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="mt-6 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <label className="text-xs font-bold text-slate-500">Disbursement Mode:</label>
                        <div className="flex bg-white rounded-lg p-1 border border-slate-200">
                          <button
                            onClick={() => updateActivity(act.id, { disbursementType: 'lump_sum' })}
                            className={`px-4 py-2 rounded-md text-[10px] font-black uppercase transition-all ${!act.disbursementType || act.disbursementType === 'lump_sum' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                          >
                            Lump Sum
                          </button>
                          <button
                            onClick={() => updateActivity(act.id, { disbursementType: 'tranches' })}
                            className={`px-4 py-2 rounded-md text-[10px] font-black uppercase transition-all ${act.disbursementType === 'tranches' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                          >
                            In Breaks
                          </button>
                        </div>
                      </div>

                      {act.disbursementType === 'tranches' && (
                        <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-4">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tranches</label>
                          <input
                            type="number"
                            min="2" max="12"
                            value={act.trancheCount || 3}
                            onChange={(e) => updateActivity(act.id, { trancheCount: parseInt(e.target.value) })}
                            className="w-16 px-3 py-2 bg-white border border-slate-200 rounded-xl font-black text-center outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <button onClick={() => setStep(2)} className="px-8 py-3 text-slate-400 font-black hover:text-slate-600">BACK</button>
                <button onClick={() => setStep(4)} className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl">NEXT: TIME PLANNER</button>
              </div>
            </div>
          )
        }

        {/* STEP 4: TIME PLANNER (Enhanced) */}
        {
          step === 4 && (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10">
              <div className="flex justify-between items-center mb-10">
                <div>
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">Timeline Deployment</h2>
                  <p className="text-slate-500 font-medium">Map your funding needs between {project.projectStartDate} and {project.projectEndDate}.</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Total Duration</span>
                  <span className="text-2xl font-black text-indigo-600">{monthDiff(project.projectStartDate, project.projectEndDate)} Months</span>
                </div>
              </div>

              <div className="space-y-6 mb-12">
                {project.activities.map(act => (
                  <div key={act.id} className="p-8 border-2 border-slate-50 rounded-[2rem] bg-slate-50/30 hover:bg-white hover:shadow-2xl transition-all duration-500 group">
                    <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-8">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-3 h-3 bg-indigo-500 rounded-full animate-pulse"></div>
                          <h4 className="text-xl font-black text-slate-800 tracking-tight">{act.name}</h4>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full uppercase tracking-wider">{INSTRUMENTS.find(i => i.id === act.fundingInstrument)?.name}</span>
                          <span className="text-xs font-bold text-slate-400">{formatCurrency(act.estimatedCost)}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-4 items-end">
                        <div className="w-full md:w-48">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Disbursement From</label>
                          <input
                            type="date"
                            min={project.projectStartDate}
                            max={project.projectEndDate}
                            className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none text-xs font-bold shadow-sm"
                            value={act.startDate}
                            onChange={(e) => updateActivity(act.id, { startDate: e.target.value })}
                          />
                        </div>
                        <div className="w-full md:w-48">
                          <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Project Milestone To</label>
                          <input
                            type="date"
                            min={act.startDate}
                            max={project.projectEndDate}
                            className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none text-xs font-bold shadow-sm"
                            value={act.endDate}
                            onChange={(e) => updateActivity(act.id, { endDate: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 relative h-3 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                      {(() => {
                        const totalProjMonths = Math.max(1, monthDiff(project.projectStartDate, project.projectEndDate));
                        const startOffset = monthDiff(project.projectStartDate, act.startDate);
                        const width = act.duration;
                        return (
                          <div
                            className={`absolute h-full rounded-full shadow-lg ${act.disbursementType === 'tranches' ? 'bg-[repeating-linear-gradient(45deg,#4f46e5,#4f46e5_10px,#818cf8_10px,#818cf8_20px)] border-2 border-white' : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600'}`}
                            style={{
                              left: `${Math.max(0, (startOffset / totalProjMonths) * 100)}%`,
                              width: `${Math.min(100, (width / totalProjMonths) * 100)}%`
                            }}
                          >
                            <div className="absolute top-0 right-0 h-full w-2 bg-white/20"></div>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex justify-between mt-3 px-1">
                      <span className="text-[10px] font-black text-slate-300 uppercase">{project.projectStartDate}</span>
                      <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest bg-indigo-50 px-3 py-1 rounded-full">Duration: {act.duration} Months</span>
                      <span className="text-[10px] font-black text-slate-300 uppercase">{project.projectEndDate}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between mt-12">
                <button onClick={() => setStep(3)} className="px-8 py-3 text-slate-400 font-black hover:text-slate-600">BACK</button>
                <button onClick={() => {
                  setCalDate(new Date(project.projectStartDate)); // Sync calendar start
                  setStep(5);
                }} className="px-12 py-5 bg-indigo-600 text-white rounded-[2rem] font-black shadow-2xl shadow-indigo-200 hover:scale-105 transition-all">NEXT: CALENDAR VIEW</button>
              </div>
            </div>
          )
        }

        {/* STEP 5: CALENDAR VIEW */}
        {
          step === 5 && (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 animate-in fade-in slide-in-from-right-8 duration-500 h-[800px] flex gap-8">

              {/* LEFT SIDEBAR: Event Details */}
              <div className="w-1/3 bg-slate-50 rounded-[2.5rem] p-8 border border-slate-100 flex flex-col relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                  <span className="text-9xl">📅</span>
                </div>

                <h2 className="text-2xl font-black text-slate-800 mb-6 tracking-tight relative z-10">Event Details</h2>

                {selectedEvent ? (
                  <div className="flex-1 flex flex-col relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-6">
                      <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-3 inline-block ${selectedEvent.disbursementType === 'tranches' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        {selectedEvent.disbursementType === 'tranches' ? 'Tranche Payment' : 'Lump Sum Payout'}
                      </span>
                      <h3 className="text-xl font-bold text-slate-900 mb-1 leading-tight">{selectedEvent.title}</h3>
                      <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-4">Date: {selectedEvent.day} {getMonthName(calDate.getMonth())} {calDate.getFullYear()}</p>

                      <div className="space-y-3">
                        <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl">
                          <span className="text-xs font-bold text-slate-500">Amount Paid</span>
                          <span className="text-lg font-black text-emerald-600">{formatCurrency(selectedEvent.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                          <span className="text-xs font-bold text-slate-400">Activity Remaining</span>
                          <span className="text-sm font-black text-slate-700">{formatCurrency(selectedEvent.remainingAmount)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-900 p-6 rounded-3xl text-white shadow-xl">
                      <h4 className="text-sm font-bold text-slate-400 mb-2">Funding Status</h4>
                      <div className="w-full bg-slate-800 h-2 rounded-full mb-4 overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${(selectedEvent.paidAmount / (selectedEvent.paidAmount + selectedEvent.remainingAmount)) * 100}%` }}></div>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        This payment covers <span className="text-emerald-400 font-bold">{Math.round((selectedEvent.paidAmount / (selectedEvent.paidAmount + selectedEvent.remainingAmount)) * 100)}%</span> of the total activity cost. Ensure funds are available in your operational account by {selectedEvent.day} {getMonthName(calDate.getMonth())}.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400">
                    <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center text-2xl mb-4">👆</div>
                    <p className="font-bold text-sm">Select an event from the calendar to view detailed payment breakdown.</p>
                  </div>
                )}
              </div>

              {/* RIGHT MAIN: Calendar Grid */}
              <div className="flex-1 flex flex-col">
                {/* Calendar Header */}
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h2 className="text-3xl font-black text-slate-800 tracking-tight">Financial Calendar</h2>
                    <p className="text-slate-500 font-medium text-sm">Visualize your funding disbursements.</p>
                  </div>
                  <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-2xl">
                    <button
                      onClick={() => {
                        const d = new Date(calDate);
                        d.setMonth(d.getMonth() - 1);
                        setCalDate(d);
                      }}
                      className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm"
                    >
                      ◀
                    </button>
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest w-40 text-center">
                      {getMonthName(calDate.getMonth())} <span className="text-indigo-600">{calDate.getFullYear()}</span>
                    </h3>
                    <button
                      onClick={() => {
                        const d = new Date(calDate);
                        d.setMonth(d.getMonth() + 1);
                        setCalDate(d);
                      }}
                      className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm"
                    >
                      ▶
                    </button>
                  </div>
                </div>

                {/* Calendar Grid Header */}
                <div className="grid grid-cols-7 gap-2 mb-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                    <div key={d} className="text-center text-[10px] font-black uppercase text-slate-300 tracking-widest py-2">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar Grid Body */}
                <div className="flex-1 grid grid-cols-7 grid-rows-5 gap-2">
                  {generateCalendarGrid(calDate.getFullYear(), calDate.getMonth()).map((day, idx) => {
                    const events = day ? getEventsForMonth(calDate.getFullYear(), calDate.getMonth(), project.activities).filter(e => e.day === day) : [];

                    return (
                      <div key={idx} className={`rounded-2xl p-2 border flex flex-col gap-1 transition-all ${day ? 'bg-slate-50 border-slate-100 hover:border-indigo-200' : 'bg-transparent border-transparent'}`}>
                        {day && (
                          <>
                            <span className={`text-xs font-bold ${events.length > 0 ? 'text-slate-600' : 'text-slate-300'}`}>{day}</span>
                            <div className="flex-1 flex flex-col gap-1 overflow-y-auto custom-scrollbar">
                              {events.map((evt, i) => (
                                <button
                                  key={i}
                                  onClick={() => setSelectedEvent(evt)}
                                  className={`text-left p-1.5 rounded-lg text-[10px] font-bold leading-tight transition-all hover:scale-[1.02] ${selectedEvent?.id === evt.id ? 'ring-2 ring-offset-1 ring-slate-900 shadow-md' : ''} ${evt.disbursementType === 'tranches' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}
                                >
                                  <div className="truncate">{evt.title}</div>
                                  <div className="font-normal opacity-80">{formatCurrency(evt.paidAmount)}</div>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between mt-4 pb-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <button onClick={() => setStep(4)} className="px-6 py-2 text-slate-400 font-black hover:text-slate-600 text-sm">BACK</button>
                  <button
                    onClick={() => {
                      generateAIPlans(); // Pre-load plans
                      setStep(6);
                    }}
                    className="px-8 py-3 bg-slate-900 text-white rounded-2xl font-black shadow-xl hover:bg-slate-800 hover:scale-105 transition-all text-sm"
                  >
                    Review AI Plans
                  </button>
                </div>
              </div>
            </div>
          )
        }





        {/* STEP 6: AI PLAN SELECTION (New Index) */}
        {
          step === 6 && (
            <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
              <div className="text-center mb-12">
                <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tighter">AI Recommended Strategies</h2>
                <p className="text-slate-500 text-lg font-medium">Gemini has analyzed your cashflow timeline and risk profile. Choose the best fit.</p>
              </div>

              {aiPlansLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-6"></div>
                  <span className="text-slate-400 font-bold animate-pulse">Analyzing Financial Patterns...</span>
                </div>
              ) : aiPlans.length === 0 ? (
                <div className="bg-red-50 border border-red-100 rounded-3xl p-12 text-center max-w-2xl mx-auto">
                  <div className="text-4xl mb-4">⚠️</div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">Strategy Generation Failed</h3>
                  <p className="text-slate-500 mb-8">We couldn't generate strategies at this moment. Please check your internet connection or API key.</p>
                  <button
                    onClick={generateAIPlans}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-black shadow-lg hover:scale-105 transition-transform"
                  >
                    RETRY GENERATION
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
                  {aiPlans.map(plan => (
                    <div
                      key={plan.id}
                      onClick={() => selectPlan(plan)}
                      className={`relative p-10 rounded-[3rem] border-4 transition-all duration-500 cursor-pointer group ${selectedPlanId === plan.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-2xl scale-105' : 'bg-white border-slate-50 hover:border-indigo-200 hover:shadow-xl text-slate-800'}`}
                    >
                      {selectedPlanId === plan.id && (
                        <div className="absolute -top-4 -right-4 w-10 h-10 bg-emerald-500 text-white rounded-full flex items-center justify-center font-black shadow-lg">✓</div>
                      )}
                      <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-6 inline-block ${selectedPlanId === plan.id ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-600'}`}>{plan.strategy}</span>
                      <h3 className="text-2xl font-black mb-4 tracking-tight">{plan.name}</h3>
                      <p className={`text-sm mb-8 leading-relaxed font-medium ${selectedPlanId === plan.id ? 'text-indigo-100' : 'text-slate-500'}`}>{plan.description}</p>

                      <div className="space-y-3 mb-8">
                        {(plan.pros || []).map((pro, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${selectedPlanId === plan.id ? 'bg-white' : 'bg-indigo-600'}`}></div>
                            <span className="text-xs font-bold">{pro}</span>
                          </div>
                        ))}
                      </div>

                      <div className={`p-4 rounded-2xl ${selectedPlanId === plan.id ? 'bg-white/10' : 'bg-slate-50'}`}>
                        <div className="flex justify-between text-[10px] font-black uppercase mb-1">
                          <span>Rate Adjustment</span>
                          <span className={plan.interestAdjustment < 0 ? 'text-emerald-500' : ''}>{plan.interestAdjustment > 0 ? `+${plan.interestAdjustment}` : plan.interestAdjustment}%</span>
                        </div>
                        <div className="flex justify-between text-[10px] font-black uppercase">
                          <span>Tenure Delta</span>
                          <span>{plan.tenureAdjustment > 0 ? `+${plan.tenureAdjustment}` : plan.tenureAdjustment} Mos</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between items-center bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
                <button onClick={() => setStep(5)} className="px-8 py-3 text-slate-400 font-black hover:text-slate-600">BACK TO CALENDAR</button>
                <button
                  onClick={finalizeAndShowBlueprint}
                  disabled={!selectedPlanId}
                  className={`px-12 py-5 rounded-[2rem] font-black shadow-2xl transition-all ${selectedPlanId ? 'bg-slate-900 text-white hover:scale-105 active:scale-95' : 'bg-slate-100 text-slate-300 cursor-not-allowed'}`}
                >
                  PROCEED WITH SELECTED PLAN
                </button>
              </div>
            </div>
          )
        }

        {/* STEP 7: FINAL BLUEPRINT */}
        {
          step === 7 && (
            <div className="space-y-8 animate-in fade-in duration-1000">
              {loading ? (
                <div className="bg-white rounded-[3rem] shadow-2xl p-24 flex flex-col items-center justify-center border border-slate-100">
                  <div className="w-20 h-20 border-8 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mb-10"></div>
                  <h3 className="text-3xl font-black text-slate-800 tracking-tight">Structuring Repayment Plan...</h3>
                </div>
              ) : (
                <>
                  <div className="bg-white rounded-[3rem] shadow-2xl border border-slate-100 overflow-hidden mb-12">
                    <div className="bg-slate-900 px-12 py-10 text-white flex justify-between items-center">
                      <div>
                        <div className="text-indigo-400 text-[10px] font-black uppercase tracking-widest mb-2">Strategy Selected</div>
                        <h2 className="text-4xl font-black tracking-tighter">{aiPlans.find(p => p.id === selectedPlanId)?.name}</h2>
                        <div className="flex gap-4 mt-3">
                          <span className="bg-white/10 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-emerald-300 border border-white/20">
                            {aiPlans.find(p => p.id === selectedPlanId)?.repaymentType?.replace('_', ' ') || 'STANDARD'} MODEL
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-5xl font-black mb-1 text-emerald-400">{formatCurrency(aiPlans.find(p => p.id === selectedPlanId)?.emi || 0)}</div>
                        <div className="text-indigo-400 text-xs font-black uppercase tracking-widest">Base Monthly EMI</div>
                      </div>
                    </div>

                    <div className="p-10 bg-slate-50/50">
                      <div className="flex justify-between items-end mb-12">
                        <div>
                          <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">REPAYMENT SCHEDULE</div>
                          <h3 className="text-3xl font-black text-slate-800 tracking-tight">Your Financial Timeline</h3>
                        </div>
                        <div className="text-right hidden md:block">
                          <span className="block text-xs font-bold text-slate-400 mb-1">FIRST PAYMENT</span>
                          <span className="text-xl font-black text-indigo-600">
                            {(() => {
                              const start = new Date(project.projectStartDate);
                              start.setMonth(start.getMonth() + 1);
                              return start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                            })()}
                          </span>
                        </div>
                      </div>

                      <div className="relative pl-8 border-l-2 border-slate-200 ml-4 space-y-8">
                        {(() => {
                          const p = aiPlans.find(x => x.id === selectedPlanId)!;
                          const amt = p.amount || totalCost;
                          const schedule = generateRepaymentSchedule(amt, p.interestRate, p.tenure, p.repaymentType || 'standard');
                          const startDate = new Date(project.projectStartDate);

                          return schedule.map((row, idx) => {
                            const currentDate = new Date(startDate);
                            currentDate.setMonth(startDate.getMonth() + row.month);
                            const isKeyMilestone = idx === 0 || idx === schedule.length - 1 || row.month % 12 === 0;

                            // Find activities active in this month
                            const activeActivities = project.activities.filter(act => {
                              const actStart = new Date(act.startDate);
                              const actEnd = new Date(act.endDate);
                              return currentDate >= actStart && currentDate <= actEnd;
                            });

                            return (
                              <div key={row.month} className="relative group">
                                <div className={`absolute -left-[2.35rem] w-5 h-5 rounded-full border-4 border-white shadow-sm transition-all ${isKeyMilestone ? 'bg-indigo-600 scale-125' : 'bg-slate-300'}`}></div>

                                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all">
                                  <div className="flex flex-col md:flex-row gap-6">
                                    <div className="md:w-32 text-center md:text-left">
                                      <div className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">
                                        {currentDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                                      </div>
                                      <div className="text-lg font-black text-slate-700">Month {row.month}</div>
                                    </div>

                                    <div className="flex-1">
                                      {/* Active Activities */}
                                      {activeActivities.length > 0 && (
                                        <div className="mb-4 pb-4 border-b border-slate-100">
                                          <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                            Funding Active For:
                                          </div>
                                          <div className="space-y-2">
                                            {activeActivities.map(act => (
                                              <div key={act.id} className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                                                <span className="text-xs font-bold text-slate-700">{act.name}</span>
                                                <span className="text-[10px] text-slate-400">
                                                  ({formatCurrency(act.estimatedCost)})
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}

                                      {/* Payment Breakdown */}
                                      <div className="flex justify-between text-xs font-bold mb-2">
                                        <span className="text-emerald-600">Principal: {formatCurrency(row.principal)}</span>
                                        <span className="text-amber-500">Interest: {formatCurrency(row.interest)}</span>
                                      </div>
                                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                                        <div className="bg-emerald-500 h-full" style={{ width: `${(row.principal / row.emi) * 100}%` }}></div>
                                        <div className="bg-amber-400 h-full" style={{ width: `${(row.interest / row.emi) * 100}%` }}></div>
                                      </div>
                                    </div>

                                    <div className="text-right min-w-[120px]">
                                      <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest">PAYMENT</div>
                                      <div className="text-2xl font-black text-slate-800">{formatCurrency(row.emi)}</div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-center gap-6 pb-12">
                    <button onClick={() => setStep(6)} className="px-10 py-5 bg-white border border-slate-200 text-slate-400 rounded-[2rem] font-black text-xs hover:bg-slate-50 transition-all">CHANGE STRATEGY</button>
                    <button
                      onClick={() => {
                        const plan = aiPlans.find(p => p.id === selectedPlanId);
                        if (plan) {
                          setProject(p => ({
                            ...p,
                            interestRate: plan.interestRate,
                            duration: plan.tenure
                          }));
                          alert(`Repayment Plan "${plan.name}" Applied! Rate: ${plan.interestRate}%, Tenure: ${plan.tenure} months.`);
                          setStep(5);
                        }
                      }}
                      className="px-14 py-5 bg-indigo-600 text-white rounded-[2rem] font-black text-sm hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-indigo-200 flex items-center gap-3"
                    >
                      <span>CONFIRM & APPLY PLAN</span>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                    </button>
                  </div>
                </>
              )}
            </div>
          )
        }
      </div>
    );
  };

  return (
    <>
      {!session ? (
        <Auth />
      ) : (
        <Layout>
          <div className="space-y-6">
            <Stepper currentStep={step} steps={STEPS} onStepClick={setStep} />
            {renderStepContent()}
          </div>
        </Layout>
      )}
    </>
  );
};

export default App;
