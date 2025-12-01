import React from 'react';
import { Match } from '../types';
import Sparkline from './Sparkline';

interface OddsGridProps {
  match: Match;
  onOddClick?: (url: string, bookmakerName: string) => void;
}

const OddsGrid: React.FC<OddsGridProps> = ({ match, onOddClick }) => {
  const moneylineMarket = match.odds.find(o => o.marketType === 'Moneyline');

  if (!moneylineMarket) return <div className="p-4 text-slate-500">No odds available</div>;

  const outcomes = moneylineMarket.outcomes;
  const bookmakers = moneylineMarket.bookmakers;

  // Helper to find best odds for highlighting
  const getBestOdds = (outcomeIndex: number) => {
    let max = 0;
    bookmakers.forEach(b => {
      if (b.values[outcomeIndex] > max) max = b.values[outcomeIndex];
    });
    return max;
  };

  const bestOdds = outcomes.map((_, idx) => getBestOdds(idx));

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-sm text-left text-slate-300">
        <thead className="text-xs text-slate-400 uppercase bg-slate-900/50">
          <tr>
            <th className="px-4 py-3 sticky left-0 bg-slate-900 z-10 w-32 border-b border-slate-800">Bookmaker</th>
            {outcomes.map((outcome, idx) => (
              <th key={idx} className="px-4 py-3 border-b border-slate-800 text-center">{outcome}</th>
            ))}
            <th className="px-4 py-3 border-b border-slate-800 text-right">Payout %</th>
          </tr>
        </thead>
        <tbody>
          {bookmakers.map((bookie) => {
             // Calculate bookie margin/payout roughly
             const impliedProb = bookie.values.reduce((acc, val) => acc + (1/val), 0);
             const payout = (1 / impliedProb) * 100;

             return (
              <tr key={bookie.bookmakerId} className="border-b border-slate-800 hover:bg-slate-800/30 transition-colors">
                <td className="px-4 py-3 font-medium text-slate-200 sticky left-0 bg-slate-900/90 z-10 flex items-center space-x-2">
                  <span 
                    className="cursor-pointer hover:text-emerald-400 hover:underline decoration-emerald-500/50 underline-offset-4"
                    onClick={() => onOddClick?.(bookie.url, bookie.bookmakerName)}
                  >
                    {bookie.bookmakerName}
                  </span>
                  <svg 
                    className="w-3 h-3 text-slate-600 hover:text-emerald-400 cursor-pointer" 
                    fill="none" viewBox="0 0 24 24" stroke="currentColor"
                    onClick={() => onOddClick?.(bookie.url, bookie.bookmakerName)}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </td>
                {bookie.values.map((val, idx) => {
                  const isBest = val === bestOdds[idx];
                  // Get history for this specific outcome index
                  const outcomeHistory = bookie.history ? bookie.history.map(h => h[idx]) : [];

                  return (
                    <td key={idx} className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center justify-center space-y-1">
                          <button 
                            onClick={() => onOddClick?.(bookie.url, bookie.bookmakerName)}
                            className={`
                            inline-block px-2 py-1 rounded font-mono font-medium cursor-pointer transition-all w-16 relative
                            ${isBest 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.1)] hover:bg-emerald-500/30' 
                              : 'bg-slate-800 text-slate-400 border border-transparent hover:bg-slate-700 hover:text-slate-200'}
                          `}>
                            {val.toFixed(2)}
                          </button>
                          {/* Mini Sparkline for this odds history */}
                          {outcomeHistory.length > 0 && (
                            <div className="h-4 w-12">
                                <Sparkline data={outcomeHistory} width={48} height={16} />
                            </div>
                          )}
                      </div>
                    </td>
                  );
                })}
                 <td className="px-4 py-3 text-right text-xs text-slate-500 align-top pt-4">
                    {payout.toFixed(1)}%
                 </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default OddsGrid;