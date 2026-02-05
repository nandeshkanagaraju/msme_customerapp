
import React from 'react';
import { supabase } from '../services/supabaseClient';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">GB</div>
          <h1 className="text-xl font-bold text-slate-800">GBU <span className="text-indigo-600">Banks</span></h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={async () => {
              await supabase.auth.signOut();
            }}
            className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            Sign Out
          </button>
          <div className="w-8 h-8 rounded-full bg-slate-200"></div>
        </div>
      </header>
      <main className="flex-1 container mx-auto px-4 py-8 max-w-6xl">
        {children}
      </main>
      <footer className="bg-slate-50 border-t border-slate-200 py-6 text-center text-slate-400 text-sm">
      </footer>
    </div>
  );
};
