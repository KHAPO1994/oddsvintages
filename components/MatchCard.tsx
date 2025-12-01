
import React, { useState } from 'react';
import { Match, ArbitrageLeg } from '../types';
import OddsGrid from './OddsGrid';
import LiveBadge from './LiveBadge';
import { analyzeMatchOdds } from '../services/geminiService';
import ArbCalculator from './ArbCalculator';

interface MatchCardProps {
  match: Match;
  onOddClick?: (url: string, bookmakerName: string) => void;
  onPlaceArbBets?: (legs: ArbitrageLeg[]) => void;
}

const MatchCard: React.FC<MatchCardProps> = ({ match, onOddClick, onPlaceArbBets }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);

  const handleAnalyze = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (analysis) return;
    
    setLoadingAnalysis(true);
    const result = await analyzeMatchOdds(match);
    setAnalysis(result);
    setLoadingAnalysis(false);
    setIsExpanded(true); // Auto expand to show analysis
  };

  const getBestOddsForCalc = () => {
    const market = match.odds.find(m => m.marketType === 'Moneyline');
    if (!market) return [];

    return market.outcomes.map((outcome, idx) => {
        let best = { odds: 0, bookmaker: '', url: '' };
        market.bookmakers.forEach(b => {
            if (b.values[idx] > best.odds) {
                best = { odds: b.values[idx], bookmaker: b.bookmakerName, url: b.url };
            }
        });
        return { outcome, ...best };
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mb-4 shadow-lg transition-all hover:border-slate-700">
      {/* Header / Summary */}
      <div 
        className="p-5 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
             <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{match.league}</span>
             {match.isLive && <LiveBadge />}
             {match.isLive && match.minute && <span className="text-xs text-red-400 font-mono animate-pulse">{match.minute}</span>}
             {!match.isLive && <span className="text-xs text-slate-500">{new Date(match.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>}
          </div>
          
          <div className="flex items-center justify-between md:justify-start md:space-x-8">
            <div className="flex items-center space-x-3">
              <div className="text-lg md:text-xl font-bold text-white">{match.homeTeam}</div>
              {match.isLive && <div className="text-xl font-mono bg-slate-800 px-2 rounded text-slate-200">{match.score?.split('-')[0]}</div>}
            </div>
            <div className="text-slate-600 font-light text-sm hidden md:block">VS</div>
             <div className="flex items-center space-x-3">
              {match.isLive && <div className="text-xl font-mono bg-slate-800 px-2 rounded text-slate-200">{match.score?.split('-')[1]}</div>}
              <div className="text-lg md:text-xl font-bold text-white">{match.awayTeam}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
            {/* Calculator Button */}
            <button 
                onClick={(e) => { e.stopPropagation(); setShowCalculator(true); }}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-indigo-400 rounded-lg transition-colors border border-slate-700 hover:border-indigo-500/50"
                title="Open Arbitrage Calculator"
            >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 3.666V14m-7-3.666h7m-7 3.666V14m6-3.666V14M9 3h6a2 2 0 012 2v14a2 2 0 01-2 2H9a2 2 0 01-2-2V5a2 2 0 012-2z" /></svg>
            </button>

            <button 
                onClick={handleAnalyze}
                disabled={loadingAnalysis}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white text-sm font-medium rounded-lg flex items-center transition-colors"
            >
                {loadingAnalysis ? (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                ) : (
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                )}
                AI Analysis
            </button>
             <button className="p-2 text-slate-400 hover:text-white transition-colors">
                <svg className={`w-6 h-6 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                </svg>
            </button>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t border-slate-800 bg-slate-950/50">
            {analysis && (
                <div className="p-4 m-4 rounded-lg bg-indigo-900/20 border border-indigo-500/20 text-indigo-200 text-sm leading-relaxed">
                    <div className="flex items-center mb-2 text-indigo-400 font-semibold uppercase tracking-wide text-xs">
                        <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>
                        Gemini Insight
                    </div>
                    <div className="markdown-prose space-y-2">
                        {analysis.split('\n').map((line, i) => (
                            <p key={i}>{line}</p>
                        ))}
                    </div>
                </div>
            )}
            
            <div className="p-4 pt-0">
                <h4 className="text-slate-400 text-xs font-semibold uppercase mb-3 px-1">Moneyline Comparison</h4>
                <OddsGrid match={match} onOddClick={onOddClick} />
            </div>
        </div>
      )}

      {/* Arbitrage Calculator Modal */}
      {showCalculator && (
          <ArbCalculator 
            isOpen={showCalculator} 
            onClose={() => setShowCalculator(false)}
            bestOdds={getBestOddsForCalc()}
            teamNames={`${match.homeTeam} vs ${match.awayTeam}`}
            onPlaceBets={(legs) => {
                onPlaceArbBets?.(legs);
                setShowCalculator(false);
            }}
          />
      )}
    </div>
  );
};

export default MatchCard;
