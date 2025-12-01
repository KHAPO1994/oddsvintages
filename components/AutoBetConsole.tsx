import React, { useState, useEffect, useRef } from 'react';
import { Bet, AIStats } from '../types';

interface AutoBetConsoleProps {
  bets: Bet[];
  isScanning: boolean;
  toggleScanning: () => void;
  logs: string[];
  stats: AIStats;
}

const AutoBetConsole: React.FC<AutoBetConsoleProps> = ({ bets, isScanning, toggleScanning, logs, stats }) => {
  const [isOpen, setIsOpen] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full p-4 shadow-2xl z-50 flex items-center space-x-2 border border-indigo-400/30 transition-transform hover:scale-105"
      >
        <div className={`w-3 h-3 rounded-full ${isScanning ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
        <span className="font-bold">AI Bot</span>
        {bets.length > 0 && (
            <span className="bg-white text-indigo-600 text-xs font-bold px-1.5 py-0.5 rounded-full ml-1">
                {bets.length}
            </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 w-80 md:w-96 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
      
      {/* Header */}
      <div className="bg-slate-800 p-3 flex items-center justify-between border-b border-slate-700">
        <div className="flex items-center space-x-2">
           <div className={`w-3 h-3 rounded-full ${isScanning ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-pulse' : 'bg-slate-500'}`}></div>
           <span className="font-bold text-white text-sm">OddsVantage AI Agent</span>
        </div>
        <div className="flex items-center space-x-2">
            <button 
                onClick={toggleScanning}
                className={`text-xs px-2 py-1 rounded font-medium border ${isScanning ? 'bg-red-500/10 text-red-400 border-red-500/30' : 'bg-green-500/10 text-green-400 border-green-500/30'}`}
            >
                {isScanning ? 'STOP' : 'START'}
            </button>
            <button 
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-white"
            >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="bg-slate-800/50 p-2 grid grid-cols-3 gap-2 border-b border-slate-700">
          <div className="text-center">
              <div className="text-[10px] text-slate-500 uppercase">Balance</div>
              <div className="text-xs font-bold text-emerald-400">${stats.walletBalance.toFixed(0)}</div>
          </div>
          <div className="text-center">
              <div className="text-[10px] text-slate-500 uppercase">Profit</div>
              <div className={`text-xs font-bold ${stats.profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {stats.profit >= 0 ? '+' : ''}{stats.profit.toFixed(0)}
              </div>
          </div>
          <div className="text-center">
              <div className="text-[10px] text-slate-500 uppercase">Level</div>
              <div className="text-xs font-bold text-indigo-400">{stats.level}</div>
          </div>
      </div>

      {/* Logs Terminal */}
      <div className="h-48 bg-slate-950 p-3 overflow-y-auto font-mono text-xs border-b border-slate-800 custom-scrollbar">
        {logs.length === 0 && <span className="text-slate-600 italic">System ready. Start scanning to find value bets...</span>}
        {logs.map((log, i) => (
            <div key={i} className="mb-1">
                <span className="text-slate-500">[{new Date().toLocaleTimeString([], {hour12: false, hour:'2-digit', minute:'2-digit', second:'2-digit'})}]</span>{' '}
                <span className={log.includes('Placed') ? 'text-green-400 font-bold' : 'text-slate-300'}>{log}</span>
            </div>
        ))}
        <div ref={logEndRef}></div>
      </div>

      {/* Active Bets List */}
      <div className="bg-slate-900 p-3 max-h-48 overflow-y-auto">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Auto-Executed Bets</h3>
        {bets.length === 0 ? (
             <div className="text-center py-4 text-slate-600 text-xs">No active bets placed yet.</div>
        ) : (
            <div className="space-y-2">
                {bets.map(bet => (
                    <div key={bet.id} className="bg-slate-800/50 p-2 rounded border border-slate-700/50 flex justify-between items-center">
                        <div>
                            <div className="text-xs text-white font-medium">{bet.selection}</div>
                            <div className="text-[10px] text-slate-400">{bet.bookmaker}</div>
                        </div>
                        <div className="text-right">
                             <div className="text-emerald-400 font-mono text-xs font-bold">@{bet.odds.toFixed(2)}</div>
                             <div className="text-[10px] text-slate-500">${bet.stake}</div>
                        </div>
                    </div>
                ))}
            </div>
        )}
      </div>
    </div>
  );
};

export default AutoBetConsole;