
import React, { useState } from 'react';
import { GoalCategory, LoanTemplate } from '../types';
import { SCOPE_DETAILS, PREMADE_TEMPLATES } from '../constants';
import { formatCurrency } from '../services/financeService';
import { generateCustomTemplate } from '../services/openaiService';

interface GoalDiscoveryProps {
    onSelectGoal: (goal: GoalCategory, amount: number) => void;
    onSelectTemplate: (goal: GoalCategory, template: LoanTemplate) => void;
}

export const GoalDiscovery: React.FC<GoalDiscoveryProps> = ({ onSelectGoal, onSelectTemplate }) => {
    const [selectedCategory, setSelectedCategory] = useState<GoalCategory | null>(null);
    const [activeTemplate, setActiveTemplate] = useState<LoanTemplate | null>(null);

    // Custom Generation State
    const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
    const [customProblem, setCustomProblem] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [customTemplates, setCustomTemplates] = useState<Record<string, LoanTemplate[]>>({});

    const handleCategoryClick = (category: GoalCategory) => {
        setSelectedCategory(category);
        const firstTemplate = PREMADE_TEMPLATES[category]?.[0];
        if (firstTemplate) setActiveTemplate(firstTemplate);
    };

    const handleBackToCategories = () => {
        setSelectedCategory(null);
        setActiveTemplate(null);
    };

    const handleGenerateCustomPlan = async () => {
        if (!selectedCategory || !customProblem.trim()) return;

        setIsGenerating(true);
        try {
            const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
            if (!apiKey) {
                alert("API Key missing. Please check .env.local");
                return;
            }

            const newTemplate = await generateCustomTemplate(selectedCategory, customProblem, apiKey);

            setCustomTemplates(prev => ({
                ...prev,
                [selectedCategory]: [newTemplate, ...(prev[selectedCategory] || [])]
            }));

            setActiveTemplate(newTemplate);
            setIsCustomModalOpen(false);
            setCustomProblem('');
        } catch (error) {
            console.error(error);
            alert("Failed to generate plan. Please try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    if (selectedCategory) {
        const premade = PREMADE_TEMPLATES[selectedCategory] || [];
        const custom = customTemplates[selectedCategory] || [];
        const templates = [...custom, ...premade];
        const scope = SCOPE_DETAILS[selectedCategory];

        return (
            <div className="bg-white rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-right-8 duration-500 min-h-[800px] flex flex-col md:flex-row relative">

                {/* MODAL OVERLAY */}
                {isCustomModalOpen && (
                    <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-8 animate-in fade-in duration-200">
                        <div className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
                            <h3 className="text-2xl font-black text-slate-800 mb-2">Build Your Custom Plan</h3>
                            <p className="text-slate-500 mb-6">Describe your business goal, and our AI will create a tailored roadmap and budget for you.</p>

                            <textarea
                                className="w-full h-32 p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none transition-all placeholder:text-slate-400"
                                placeholder="e.g. I want to open a new bakery in Indiranagar with 5 staff members and need premium ovens..."
                                value={customProblem}
                                onChange={(e) => setCustomProblem(e.target.value)}
                            />

                            <div className="flex gap-4 mt-8">
                                <button
                                    onClick={() => setIsCustomModalOpen(false)}
                                    className="flex-1 py-4 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleGenerateCustomPlan}
                                    disabled={isGenerating || !customProblem.trim()}
                                    className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                                >
                                    {isGenerating ? (
                                        <>
                                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Creating Plan...
                                        </>
                                    ) : (
                                        <>
                                            Generate Plan <span className="text-indigo-200">✨</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* SIDEBAR: Template List */}
                <div className="w-full md:w-1/3 bg-slate-50 p-8 border-r border-slate-200 overflow-y-auto">
                    <button
                        onClick={handleBackToCategories}
                        className="flex items-center text-slate-400 font-bold mb-8 hover:text-slate-600 transition-colors text-xs uppercase tracking-widest"
                    >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7"></path></svg>
                        Back to Scopes
                    </button>

                    <div className="flex items-center gap-4 mb-8">
                        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-2xl border border-slate-200 shadow-sm">
                            {scope.icon}
                        </div>
                        <h2 className="text-xl font-black text-slate-800 leading-tight">{selectedCategory}</h2>
                    </div>

                    <div className="space-y-4">
                        {/* Custom Templates Section Header if exists */}
                        {custom.length > 0 && (
                            <div className="text-[10px] font-black uppercase tracking-widest text-indigo-500 mt-2 mb-1 pl-1">Your Custom Plans</div>
                        )}

                        {templates.map(template => (
                            <div
                                key={template.id}
                                onClick={() => setActiveTemplate(template)}
                                className={`p-5 rounded-2xl cursor-pointer transition-all border-2 ${activeTemplate?.id === template.id ? 'bg-white border-indigo-600 shadow-xl shadow-indigo-100' : 'bg-white border-transparent hover:border-slate-200 hover:shadow-md'}`}
                            >
                                <h3 className={`font-black text-sm mb-1 ${activeTemplate?.id === template.id ? 'text-indigo-700' : 'text-slate-700'}`}>{template.name}</h3>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-400">{template.tenure} Mos</span>
                                    <span className={`text-xs font-black ${activeTemplate?.id === template.id ? 'text-indigo-600' : 'text-slate-900'}`}>{formatCurrency(template.amount)}</span>
                                </div>
                            </div>
                        ))}

                        <div
                            onClick={() => setIsCustomModalOpen(true)}
                            className="p-5 rounded-2xl cursor-pointer transition-all border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-white flex items-center justify-center gap-3 text-slate-400 hover:text-indigo-600 mt-4 group"
                        >
                            <span className="text-xl font-bold group-hover:scale-110 transition-transform">+</span>
                            <span className="text-xs font-black uppercase tracking-wider">Build Custom Plan</span>
                        </div>
                    </div>
                </div>

                {/* MAIN: Gantt & Details */}
                <div className="w-full md:w-2/3 bg-white p-10 flex flex-col overflow-y-auto">
                    {activeTemplate ? (
                        <div className="h-full flex flex-col">
                            {/* HEADER with Editable Fields */}
                            <div className="flex justify-between items-start mb-10">
                                <div>
                                    <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-3 inline-block ${activeTemplate.id.startsWith('custom') ? 'text-indigo-500 bg-indigo-50' : 'text-emerald-500 bg-emerald-50'}`}>
                                        {activeTemplate.id.startsWith('custom') ? 'AI Generated Plan' : 'Recommended Roadmap'}
                                    </span>
                                    <h2 className="text-3xl font-black text-slate-900 mb-2">{activeTemplate.name}</h2>
                                    <p className="text-slate-500 font-medium max-w-lg">{activeTemplate.description}</p>
                                </div>
                                <div className="text-right flex flex-col items-end gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="flex flex-col items-end">
                                            <input
                                                type="number"
                                                value={activeTemplate.amount}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value) || 0;
                                                    setActiveTemplate(prev => prev ? ({ ...prev, amount: val, emi: (val * (prev.interestRate / 1200) * Math.pow(1 + (prev.interestRate / 1200), prev.tenure)) / (Math.pow(1 + (prev.interestRate / 1200), prev.tenure) - 1) }) : null);
                                                }}
                                                className="text-3xl font-black text-indigo-600 bg-transparent text-right outline-none border-b-2 border-transparent hover:border-slate-200 focus:border-indigo-500 w-48 transition-all"
                                            />
                                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Budget</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 mt-2">
                                        <label className="text-xs font-bold text-slate-400">Tenure:</label>
                                        <input
                                            type="number"
                                            value={activeTemplate.tenure}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value) || 12;
                                                setActiveTemplate(prev => prev ? ({ ...prev, tenure: val, emi: (prev.amount * (prev.interestRate / 1200) * Math.pow(1 + (prev.interestRate / 1200), val)) / (Math.pow(1 + (prev.interestRate / 1200), val) - 1) }) : null);
                                            }}
                                            className="w-16 text-right font-black text-slate-700 bg-slate-50 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <span className="text-xs font-bold text-slate-500">Mos</span>
                                    </div>
                                </div>
                            </div>

                            {/* GANTT CHART VISUALIZATION */}
                            <div className="flex-1 bg-slate-50 rounded-[2rem] p-8 mb-8 border border-slate-100 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-full h-10 bg-white border-b border-slate-200 flex items-center px-8 gap-4">
                                    <span className="text-[10px] font-black uppercase text-slate-300 w-24">Start</span>
                                    <div className="flex-1 flex justify-between items-center px-4">
                                        <div className="h-1 w-full bg-slate-100 rounded-full relative">
                                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-slate-300 rounded-full"></div>
                                            <div className="absolute left-1/2 top-1/2 -translate-y-1/2 w-2 h-2 bg-slate-300 rounded-full"></div>
                                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-slate-300 rounded-full"></div>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-black uppercase text-slate-300 w-24 text-right">Completion</span>
                                </div>

                                <div className="mt-12 space-y-8 relative z-10 px-4">
                                    {/* Connecting Line */}
                                    <div className="absolute left-[47px] top-6 bottom-6 w-0.5 bg-dashed border-l-2 border-slate-200 border-dashed -z-10"></div>

                                    {activeTemplate.roadmap.map((step, idx) => (
                                        <div key={idx} className="flex gap-8 items-center group">
                                            {/* Status Indicator */}
                                            <div className={`w-14 h-14 rounded-full flex-shrink-0 flex items-center justify-center border-4 border-white shadow-md z-10 ${step.status === 'completed' ? 'bg-emerald-500 text-white' :
                                                step.status === 'in-progress' ? 'bg-indigo-500 text-white animate-pulse' :
                                                    'bg-white text-slate-300 border-slate-100'
                                                }`}>
                                                <span className="font-black text-lg">{idx + 1}</span>
                                            </div>

                                            {/* Task Bar */}
                                            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group-hover:shadow-lg group-hover:border-indigo-100 transition-all duration-300 transform group-hover:-translate-y-1">
                                                <div>
                                                    <h4 className="font-bold text-slate-800 text-base mb-1">{step.title}</h4>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-[10px] font-black uppercase text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">{step.assignee}</span>
                                                        {step.durationMonths > 0 && (
                                                            <div className="flex items-center gap-1 text-[10px] font-bold text-indigo-400">
                                                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                                                {step.durationMonths} Mos
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                {/* Visual Progress Bar */}
                                                <div className="hidden md:block w-48">
                                                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-1">
                                                        <div
                                                            className={`h-full rounded-full ${step.status === 'completed' ? 'bg-emerald-400' : 'bg-indigo-500'}`}
                                                            style={{ width: `${Math.min(100, Math.max(10, step.durationMonths * 15))}%` }}
                                                        ></div>
                                                    </div>
                                                    <div className="flex justify-between text-[8px] font-bold text-slate-300 uppercase tracking-wider">
                                                        <span>Start</span>
                                                        <span>End</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-slate-900 rounded-3xl p-6 flex justify-between items-center text-white shadow-2xl">
                                <div>
                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Monthly Repayment</div>
                                    <div className="text-2xl font-black">{formatCurrency(activeTemplate.emi)}</div>
                                </div>
                                <button
                                    onClick={() => onSelectTemplate(selectedCategory, activeTemplate)}
                                    className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black shadow-lg shadow-indigo-900/50 transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
                                >
                                    SELECT THIS PLAN
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex items-center justify-center text-slate-300 font-black text-2xl uppercase tracking-widest">
                            Select a Template
                        </div>
                    )}
                </div>
            </div >
        );
    }

    // View 1: Scope Selection (Cards) - Unchanged 
    return (
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
            <h2 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">Goal Discovery</h2>
            <p className="text-slate-500 mb-10 text-lg">Select a financial scope to see recommended loan templates.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {Object.values(GoalCategory).map(cat => {
                    const details = SCOPE_DETAILS[cat];
                    return (
                        <div
                            key={cat}
                            onClick={() => handleCategoryClick(cat)}
                            className="bg-white border-2 border-slate-50 rounded-[2.5rem] p-8 hover:border-indigo-600 hover:shadow-2xl hover:scale-[1.02] transition-all cursor-pointer group relative overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 bg-slate-100 text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-bl-2xl text-slate-500 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                {details.badge}
                            </div>

                            <div className="flex items-start justify-between mb-6 mt-2">
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-4xl group-hover:bg-indigo-50 border border-slate-100 group-hover:border-indigo-100 transition-all">
                                        {details.icon}
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black text-slate-800 leading-tight mb-1 group-hover:text-indigo-700 transition-colors">{cat}</h3>
                                        <p className="text-xs font-bold text-slate-400">{details.maxAmount}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-8">
                                <div>
                                    <label className="text-[10px] font-black text-slate-300 uppercase block tracking-wider mb-1">Interest Rate</label>
                                    <p className="text-sm font-black text-slate-700">{details.rateRange}</p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-300 uppercase block tracking-wider mb-1">Tenure</label>
                                    <p className="text-sm font-black text-slate-700">{details.tenureRange}</p>
                                </div>
                            </div>

                            <div className="bg-slate-50 rounded-2xl p-4 flex items-center justify-between border border-slate-100 group-hover:bg-indigo-50/50 group-hover:border-indigo-100 transition-all">
                                <span className="text-xs font-bold text-slate-400">Sample EMI</span>
                                <span className="text-xl font-black text-slate-800">{details.sampleEMI}</span>
                            </div>

                            <div className="mt-6 flex justify-center opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0">
                                <span className="text-xs font-black uppercase text-indigo-600 tracking-widest border-b-2 border-indigo-600 pb-0.5">View Templates</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
