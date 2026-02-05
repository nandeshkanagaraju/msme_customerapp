
import React from 'react';

interface StepperProps {
  currentStep: number;
  steps: string[];
}

export const Stepper: React.FC<StepperProps> = ({ currentStep, steps }) => {
  return (
    <div className="mb-8 overflow-x-auto">
      <div className="flex items-center justify-between min-w-[600px] px-2">
        {steps.map((step, idx) => (
          <React.Fragment key={idx}>
            <div className="flex flex-col items-center flex-1 relative">
              <div 
                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
                  idx <= currentStep 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {idx < currentStep ? '✓' : idx + 1}
              </div>
              <span className={`mt-2 text-xs font-semibold whitespace-nowrap ${
                idx <= currentStep ? 'text-indigo-700' : 'text-slate-400'
              }`}>
                {step}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div className={`h-[2px] flex-1 mx-2 mt-[-20px] ${
                idx < currentStep ? 'bg-indigo-600' : 'bg-slate-200'
              }`}></div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
