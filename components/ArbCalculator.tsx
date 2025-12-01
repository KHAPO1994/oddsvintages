
import React, { useState, useEffect } from 'react';
import { ArbitrageLeg } from '../types';

interface ArbCalculatorProps {
  isOpen: boolean;
  onClose: () => void;
  bestOdds: { outcome: string; odds: number; bookmaker: string; url: string }[];
  onPlaceBets: (legs: ArbitrageLeg[]) => void;
  teamNames: string;
}

const ArbCalculator: React.FC<ArbCalculatorProps> = ({ isOpen, onClose, bestOdds, onPlaceBets, teamNames }) => {
  const [totalStake, setTotalStake] = useState<number>(200);
  const [legs, setLegs] = useState<ArbitrageLeg[]>([]);
  const [profitData, setProfitData] = useState<{ guaranteedProfit: number; roi: number; isArb: boolean }>({ guaranteedProfit: 0, roi: 0, isArb: false });

  // Calculation Logic
  useEffect(() => {
    if (bestOdds.length < 2) return;

    // 1. Calculate Implied Probabilities
    const impliedProbs = bestOdds.map(o => 1 / o.odds);
    const totalImpliedProb = impliedProbs.reduce((a, b) => a + b, 0);
    const isArb = totalImpliedProb < 1.0;

    // 2. Calculate Ideal Stakes
    // Formula: (TotalStake / TotalImpliedProb) / Odds
    const idealStakes = bestOdds.map(o => (totalStake / totalImpliedProb) / o.odds);

    // 3. ROUND STAKES TO INTEGERS
    const roundedStakes = idealStakes.map(s => Math.round(s));
    
    // 4. Recalculate Totals based on rounded stakes
    const actualTotalStake = roundedStakes.reduce((a, b) => a + b, 0);

    // 5. Calculate Returns for each outcome
    const potentialReturns = bestOdds.map((o, i) => roundedStakes[i] * o.odds);
    
    // 6. Find Minimum Profit (Guaranteed)
    const minReturn = Math.min(...potentialReturns);
    const guaranteedProfit = minReturn - actualTotalStake;
    const roi = actualTotalStake > 0 ? (guaranteedProfit / actualTotalStake) * 100 : 0;

    setProfitData({ guaranteedProfit, roi, isArb });

    setLegs(bestOdds.map((o, i) => ({
      selection: o.outcome,
      bookmaker: o.bookmaker,
      odds: o.odds,
      url: o.url,
      stake: roundedStakes[i]
    })));

  }, [totalStake, bestOdds]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-slate-800 p-4 flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-500/20 p-1.5 rounded-lg text-indigo-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 3.666V14m-7-3.666h7m-7 3.666V14m6-3.666V14M9 3h6a2 2 0 012 2v14a2 2 0 01-2 2H9a2 2 0 01-2-2V5a2 2 0 012-2z" /></svg>
            </div>
            <div>
                <h3 className="text-white font-bold text-sm">Arbitrage Calculator</h3>
                <p className="text-slate-400 text-xs truncate max-w-[200px]">{teamNames}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Controls */}
        <div className="p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between bg-slate-800/50 p-3 rounded-xl border border-slate-700">
                <label className="text-sm text-slate-400 font-medium">Total Investment</label>
                <div className="flex items-center space-x-2">
                    <span className="text-slate-500">$</span>
                    <input 
                        type="number" 
                        value={totalStake}
                        onChange={(e) => setTotalStake(Math.max(10, parseInt(e.target.value) || 0))}
                        className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-1 text-white w-24 text-right focus:outline-none focus:border-indigo-500 font-mono font-bold"
                    />
                </div>
            </div>

            {/* Profit Display */}
            <div className={`p-4 rounded-xl border flex justify-between items-center ${profitData.guaranteedProfit > 0 ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                <div>
                    <div className="text-xs uppercase tracking-wider font-bold opacity-70 mb-1">
                        {profitData.guaranteedProfit > 0 ? 'Guaranteed Profit' : 'projected Loss'}
                    </div>
                    <div className={`text-2xl font-bold font-mono ${profitData.guaranteedProfit > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {profitData.guaranteedProfit > 0 ? '+' : ''}{profitData.guaranteedProfit.toFixed(2)}
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-xs uppercase tracking-wider font-bold opacity-70 mb-1">ROI</div>
                    <div className={`text-xl font-bold ${profitData.guaranteedProfit > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {profitData.roi.toFixed(2)}%
                    </div>
                </div>
            </div>

            {/* Legs Table */}
            <div className="border border-slate-700 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-slate-800 text-xs text-slate-400 uppercase font-medium">
                        <tr>
                            <th className="px-4 py-2 text-left">Outcome</th>
                            <th className="px-4 py-2 text-center">Odds</th>
                            <th className="px-4 py-2 text-right">Stake</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {legs.map((leg, idx) => (
                            <tr key={idx} className="bg-slate-900/50">
                                <td className="px-4 py-3">
                                    <div className="font-medium text-white">{leg.selection}</div>
                                    <div className="text-xs text-slate-500">{leg.bookmaker}</div>
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <span className="bg-slate-800 px-2 py-1 rounded text-indigo-300 font-mono">{leg.odds.toFixed(2)}</span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <div className="font-bold text-white font-mono">${leg.stake}</div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="text-[10px] text-slate-500 text-center italic">
                *Stakes are automatically rounded to whole numbers for faster execution.
            </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-800 border-t border-slate-700 flex space-x-3">
             <button 
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-xl transition-colors"
            >
                Cancel
            </button>
            <button 
                onClick={() => onPlaceBets(legs)}
                className="flex-[2] px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-emerald-600/20 flex items-center justify-center space-x-2"
            >
                <span>Place Bets</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
            </button>
        </div>

      </div>
    </div>
  );
};

export default ArbCalculator;
