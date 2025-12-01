
import React, { useState, useEffect } from 'react';
import { Sport, Match, BrowserWindow, Bet, BetStatus, AIStats, ArbitrageLeg } from './types';
import { fetchLiveMatches } from './services/geminiService';
import MatchCard from './components/MatchCard';
import MiniBrowser from './components/MiniBrowser';
import AutoBetConsole from './components/AutoBetConsole';

// Initial AI Brain State
const DEFAULT_AI_STATS: AIStats = {
    level: 1,
    experience: 0,
    matchesAnalyzed: 0,
    totalBets: 0,
    wins: 0,
    losses: 0,
    profit: 0,
    walletBalance: 1000, 
    totalWithdrawn: 0,
    withdrawalThreshold: 2000, 
    lastTrainingDate: Date.now(),
    strategyVersion: "1.0.0",
    lastSaveTime: Date.now()
};

const App: React.FC = () => {
  const [activeSport, setActiveSport] = useState<Sport>(Sport.SOCCER);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // UI State
  const [showArbsOnly, setShowArbsOnly] = useState(false);
  const [matchStatusFilter, setMatchStatusFilter] = useState<'ALL' | 'LIVE' | 'PREMATCH'>('ALL');
  
  // Window Management State
  const [windows, setWindows] = useState<BrowserWindow[]>([]);
  const [topZIndex, setTopZIndex] = useState(100);

  // AI Auto-Bet State
  const [isBotActive, setIsBotActive] = useState(false);
  const [placedBets, setPlacedBets] = useState<Bet[]>([]);
  const [botLogs, setBotLogs] = useState<string[]>([]);
  
  // Offline Modal State
  const [offlineReport, setOfflineReport] = useState<{bets: number, profit: number, time: string} | null>(null);

  // Persistent AI Stats
  const [aiStats, setAiStats] = useState<AIStats>(() => {
      const saved = localStorage.getItem('oddsVantage_aiStats');
      return saved ? JSON.parse(saved) : DEFAULT_AI_STATS;
  });

  const addLog = (msg: string) => {
      setBotLogs(prev => [...prev.slice(-49), msg]); 
  };

  // 1. OFFLINE PROGRESS CALCULATOR
  useEffect(() => {
    const now = Date.now();
    const lastSave = aiStats.lastSaveTime || now;
    const diffMs = now - lastSave;
    const diffSeconds = Math.floor(diffMs / 1000);

    if (diffSeconds > 60) {
        const simulatedBetsCount = Math.floor(diffSeconds / 30);
        
        if (simulatedBetsCount > 0) {
            const winRate = 0.5 + (aiStats.level * 0.005);
            let simulatedProfit = 0;
            let wins = 0;
            
            for (let i = 0; i < simulatedBetsCount; i++) {
                const stake = 100;
                const isArb = Math.random() < (0.01 + aiStats.level * 0.001); 
                
                if (isArb) {
                    simulatedProfit += stake * 0.05; 
                    wins++;
                } else {
                    const isWin = Math.random() < winRate;
                    if (isWin) {
                        simulatedProfit += stake * 0.85; 
                        wins++;
                    } else {
                        simulatedProfit -= stake;
                    }
                }
            }
            
            const newBalance = aiStats.walletBalance + simulatedProfit;
            let withdrawn = 0;
            let finalBalance = newBalance;

            if (newBalance > aiStats.withdrawalThreshold) {
                withdrawn = newBalance - 1000;
                finalBalance = 1000;
            }

            setAiStats(prev => ({
                ...prev,
                walletBalance: finalBalance,
                totalWithdrawn: prev.totalWithdrawn + withdrawn,
                totalBets: prev.totalBets + simulatedBetsCount,
                wins: prev.wins + wins,
                losses: prev.losses + (simulatedBetsCount - wins),
                profit: prev.profit + simulatedProfit,
                matchesAnalyzed: prev.matchesAnalyzed + (simulatedBetsCount * 10),
                experience: prev.experience + (simulatedBetsCount * 50),
                lastSaveTime: now
            }));

            const hours = Math.floor(diffSeconds / 3600);
            const minutes = Math.floor((diffSeconds % 3600) / 60);
            const timeStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

            setOfflineReport({
                bets: simulatedBetsCount,
                profit: simulatedProfit,
                time: timeStr
            });
            
            addLog(`🟢 System back online. Processed ${simulatedBetsCount} bets while sleeping.`);
        }
    }
    // Automatically start bot after checking offline progress
    setIsBotActive(true);
  }, []);

  // 2. SAVE STATS CONTINUOUSLY
  useEffect(() => {
      const saveInterval = setInterval(() => {
          const statsToSave = { ...aiStats, lastSaveTime: Date.now() };
          localStorage.setItem('oddsVantage_aiStats', JSON.stringify(statsToSave));
      }, 5000);
      return () => clearInterval(saveInterval);
  }, [aiStats]);

  const loadMatches = async (sport: Sport) => {
    setLoading(true);
    setError(null);
    try {
      addLog(`Fetching market data for ${sport}...`);
      const data = await fetchLiveMatches(sport);
      setMatches(data);
      addLog(`Loaded ${data.length} matches. Analysis engine starting...`);
      
      setAiStats(prev => ({
          ...prev,
          matchesAnalyzed: prev.matchesAnalyzed + data.length,
          experience: prev.experience + (data.length * 10)
      }));

    } catch (err) {
      setError("Failed to fetch odds data. Please check your API key.");
      addLog("Error fetching market data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches(activeSport);
  }, [activeSport]);

  // LEARNING, RESOLUTION & WALLET ENGINE
  useEffect(() => {
      const resolutionInterval = setInterval(() => {
          setPlacedBets(currentBets => {
              let statsUpdated = false;
              let newStats = { ...aiStats };
              const now = Date.now();

              const updatedBets = currentBets.map(bet => {
                  if (bet.status === BetStatus.PENDING && now - bet.timestamp > 15000) {
                      let isWin = false;
                      let profitChange = 0;

                      if (bet.isArbitrage) {
                          isWin = true;
                          profitChange = bet.potentialReturn - bet.stake;
                      } else {
                          const winProbability = (1 / bet.odds) * (1 + (aiStats.level * 0.01)); 
                          isWin = Math.random() < winProbability;
                          profitChange = isWin ? (bet.potentialReturn - bet.stake) : -bet.stake;
                      }
                      
                      const result = isWin ? BetStatus.WON : BetStatus.LOST;

                      newStats.totalBets += 1;
                      newStats.wins += isWin ? 1 : 0;
                      newStats.losses += isWin ? 0 : 1;
                      newStats.profit += profitChange;
                      
                      if (isWin || bet.isArbitrage) {
                          newStats.walletBalance += bet.potentialReturn; 
                      }
                      
                      newStats.experience += isWin ? 100 : 25;
                      statsUpdated = true;

                      const icon = bet.isArbitrage ? '👑 ARB WON' : isWin ? '✅ WON' : '❌ LOST';
                      addLog(`${icon}: ${bet.selection}. Profit: $${profitChange.toFixed(0)}`);
                      
                      return { ...bet, status: result, resultTimestamp: now };
                  }
                  return bet;
              });

              if (statsUpdated) {
                  if (newStats.walletBalance >= newStats.withdrawalThreshold) {
                      const bufferAmount = 1000;
                      const withdrawAmount = newStats.walletBalance - bufferAmount;
                      
                      if (withdrawAmount > 0) {
                          newStats.walletBalance = bufferAmount;
                          newStats.totalWithdrawn += withdrawAmount;
                          addLog(`💸 AUTOMATED WITHDRAWAL: Transferred $${withdrawAmount.toLocaleString()} to Owner Wallet.`);
                      }
                  }

                  const xpForNextLevel = newStats.level * 1000;
                  if (newStats.experience >= xpForNextLevel) {
                      newStats.level += 1;
                      newStats.strategyVersion = `1.${Math.floor(newStats.level / 5)}.${newStats.level % 5}`;
                      addLog(`🚀 AI LEVEL UP! Reaching Level ${newStats.level}. Strategy upgraded to v${newStats.strategyVersion}`);
                  }
                  setAiStats(newStats);
              }

              return updatedBets;
          });
      }, 5000);

      return () => clearInterval(resolutionInterval);
  }, [aiStats]);

  // SIMULATION ENGINE: Fluctuate odds & Place Bets (Includes Arbitrage Logic)
  useEffect(() => {
    if (matches.length === 0) return;

    const interval = setInterval(() => {
        setMatches(prevMatches => {
            // 1. SIMULATE MARKET MOVEMENTS
            const updatedMatches = prevMatches.map(match => {
                // Live matches fluctuate more often and more violently
                if (!match.isLive && Math.random() > 0.3) return match;

                const createArb = Math.random() < 0.30; 
                
                const newOdds = match.odds.map(market => {
                    const marketType = market.marketType;
                    
                    let arbBookieHomeIdx = -1;
                    let arbBookieAwayIdx = -1;
                    
                    if (createArb && marketType === 'Moneyline') {
                        arbBookieHomeIdx = Math.floor(Math.random() * market.bookmakers.length);
                        arbBookieAwayIdx = Math.floor(Math.random() * market.bookmakers.length);
                        if (arbBookieHomeIdx === arbBookieAwayIdx) arbBookieAwayIdx = (arbBookieHomeIdx + 1) % market.bookmakers.length;
                    }

                    return {
                        ...market,
                        bookmakers: market.bookmakers.map((bookie, bIdx) => {
                            // Volatility: Live matches have wider swings (0.04 vs 0.08)
                            const volatility = match.isLive ? 0.15 : 0.05;
                            let changeFactor = 1 + (Math.random() * volatility - (volatility/2));
                            
                            if (createArb && marketType === 'Moneyline') {
                                if (bIdx === arbBookieHomeIdx) {
                                    changeFactor = 1.25 + (Math.random() * 0.25); 
                                } else if (bIdx === arbBookieAwayIdx) {
                                    changeFactor = 1.25 + (Math.random() * 0.25);
                                }
                            }

                            const newValues = bookie.values.map(v => Number((v * changeFactor).toFixed(2)));
                            const newHistory = [...(bookie.history || []), bookie.values].slice(-20);

                            return {
                                ...bookie,
                                values: newValues,
                                history: newHistory
                            };
                        })
                    };
                });

                // 2. LIVE ARBITRAGE SCANNER (Per Match)
                let hasActiveArb = false;
                newOdds.forEach(market => {
                    if (market.marketType === 'Moneyline') {
                        const bestOdds = market.outcomes.map((_, outcomeIdx) => {
                            let maxOdd = 0;
                            market.bookmakers.forEach(b => {
                                if (b.values[outcomeIdx] > maxOdd) maxOdd = b.values[outcomeIdx];
                            });
                            return maxOdd;
                        });
                        const impliedProbSum = bestOdds.reduce((sum, odd) => sum + (1 / odd), 0);
                        if (impliedProbSum < 0.98) hasActiveArb = true;
                    }
                });

                return { ...match, odds: newOdds, hasActiveArb };
            });

            // 3. AI BOT EXECUTION LOGIC
            if (isBotActive) {
                updatedMatches.forEach(match => {
                    if (match.hasActiveArb) {
                        const market = match.odds.find(m => m.marketType === 'Moneyline');
                        if (market) {
                             const bestOdds = market.outcomes.map((_, outcomeIdx) => {
                                let maxOdd = 0;
                                let bestBookie = '';
                                let bestUrl = '';
                                market.bookmakers.forEach(b => {
                                    if (b.values[outcomeIdx] > maxOdd) {
                                        maxOdd = b.values[outcomeIdx];
                                        bestBookie = b.bookmakerName;
                                        bestUrl = b.url;
                                    }
                                });
                                return { val: maxOdd, bookie: bestBookie, url: bestUrl, outcome: market.outcomes[outcomeIdx] };
                            });
                            
                            const impliedProbSum = bestOdds.reduce((sum, o) => sum + (1 / o.val), 0);
                            
                            if (impliedProbSum < 0.98) {
                                const recentBet = placedBets.find(b => b.matchId === match.id && b.isArbitrage && Date.now() - b.timestamp < 60000);
                                if (!recentBet && aiStats.walletBalance > 200) {
                                    const totalInvestment = 200; 
                                    const idealStakes = bestOdds.map(o => (totalInvestment / impliedProbSum) / o.val);
                                    const roundedStakes = idealStakes.map(s => Math.round(s));
                                    const actualTotalStake = roundedStakes.reduce((a, b) => a + b, 0);

                                    const returns = bestOdds.map((o, i) => roundedStakes[i] * o.val);
                                    const minReturn = Math.min(...returns);
                                    const guaranteedProfit = minReturn - actualTotalStake;

                                    if (guaranteedProfit > 0) {
                                        // AUTOMATIC WINDOW GENERATION REMOVED (Manual only)

                                        const roi = (guaranteedProfit / actualTotalStake) * 100;
                                        const betId = `ARB-${match.id}-${Date.now()}`;
                                        
                                        const newBet: Bet = {
                                            id: betId,
                                            matchId: match.id,
                                            selection: `💎 SUREBET: ${match.homeTeam} vs ${match.awayTeam}`,
                                            odds: Number((1 + (roi/100)).toFixed(2)),
                                            bookmaker: `Multiple (${bestOdds.map(o => o.bookie).join('+')})`,
                                            timestamp: Date.now(),
                                            stake: actualTotalStake,
                                            potentialReturn: actualTotalStake + guaranteedProfit,
                                            autoPlaced: true,
                                            status: BetStatus.PENDING,
                                            isArbitrage: true,
                                            legs: bestOdds.map((o, i) => ({
                                                selection: o.outcome,
                                                bookmaker: o.bookie,
                                                odds: o.val,
                                                url: o.url,
                                                stake: roundedStakes[i]
                                            }))
                                        };

                                        setPlacedBets(curr => [newBet, ...curr]);
                                        setAiStats(prev => ({ ...prev, walletBalance: prev.walletBalance - actualTotalStake }));
                                        addLog(`🔥 ARBITRAGE EXECUTED! Profit: $${guaranteedProfit.toFixed(0)} (${roi.toFixed(1)}%).`);
                                    }
                                }
                            }
                        } 
                    } else {
                        // Fallback Value Betting Logic
                        match.odds.forEach(market => {
                            if (market.marketType !== 'Moneyline') return;
                            market.bookmakers.forEach(bookie => {
                                const pIndex = Math.floor(Math.random() * bookie.values.length);
                                const currentOdd = bookie.values[pIndex];
                                const history = bookie.history || [];
                                
                                if (history.length > 5) {
                                    const prevOdd = history[history.length - 2][pIndex];
                                    if (currentOdd > prevOdd * 1.05) {
                                        const outcomeName = market.outcomes[pIndex];
                                        const recentBet = placedBets.find(b => b.matchId === match.id && Date.now() - b.timestamp < 30000);

                                        if (!recentBet && aiStats.walletBalance > 100) {
                                            const stake = 100;
                                            const newBet: Bet = {
                                                id: `${match.id}-${Date.now()}`,
                                                matchId: match.id,
                                                selection: `${match.homeTeam} vs ${match.awayTeam} - ${outcomeName}`,
                                                odds: currentOdd,
                                                bookmaker: bookie.bookmakerName,
                                                timestamp: Date.now(),
                                                stake: stake,
                                                potentialReturn: stake * currentOdd,
                                                autoPlaced: true,
                                                status: BetStatus.PENDING,
                                                isArbitrage: false
                                            };
                                            
                                            setPlacedBets(curr => [newBet, ...curr]);
                                            setAiStats(prev => ({ ...prev, walletBalance: prev.walletBalance - stake }));
                                            addLog(`🤖 Placed bet: ${outcomeName} @ ${currentOdd} (${bookie.bookmakerName})`);
                                        }
                                    }
                                }
                            });
                        });
                    }
                });
            }

            return updatedMatches;
        });
    }, 2000);

    return () => clearInterval(interval);
  }, [matches.length, isBotActive, placedBets, aiStats.walletBalance]);

  // Window Management Functions
  const handleOpenWindow = (url: string, title: string) => {
      if (!url || url === '#' || url.trim() === '') return;

      setWindows(prevWindows => {
          const existingWindow = prevWindows.find(w => w.url === url);
          if (existingWindow) {
              const newZ = topZIndex + 1;
              setTopZIndex(newZ);
              return prevWindows.map(w => w.id === existingWindow.id ? { ...w, zIndex: newZ } : w);
          }

          const newZIndex = topZIndex + 1;
          setTopZIndex(newZIndex);
          const offset = (prevWindows.length % 5) * 30; 
          const startX = 20 + offset; 
          const startY = 110; 

          const newWindow: BrowserWindow = {
              id: Date.now().toString(),
              url,
              title,
              position: { x: window.innerWidth > 768 ? window.innerWidth - 600 - 20 - offset : startX, y: startY },
              zIndex: newZIndex,
              isMinimized: false
          };
          return [...prevWindows, newWindow];
      });
  };

  const handleOpenArbWindows = (legs: ArbitrageLeg[]) => {
      setWindows(prevWindows => {
          let currentWindows = [...prevWindows];
          let maxZ = prevWindows.reduce((max, w) => Math.max(max, w.zIndex), 100);
          let updated = false;

          const windowWidth = 380; 
          const gap = 10;
          const startX = 20;

          legs.forEach((leg, i) => {
              if (!leg.url) return;
              const legTitle = `${leg.bookmaker}: Bet $${leg.stake} on ${leg.selection}`;
              
              const xPos = startX + (i * (windowWidth + gap));
              maxZ++;
              
              const newWindow: BrowserWindow = {
                  id: `arb-manual-${Date.now()}-${i}`,
                  url: leg.url,
                  title: legTitle,
                  position: { x: xPos, y: 110 },
                  zIndex: maxZ,
                  isMinimized: false
              };
              currentWindows.push(newWindow);
              updated = true;
          });
          
          if (updated) setTopZIndex(maxZ);
          return updated ? currentWindows : prevWindows;
      });
  };

  const closeWindow = (id: string) => {
      setWindows(prev => prev.filter(w => w.id !== id));
  };

  const closeAllWindows = () => {
      setWindows([]);
  };

  const bringWindowToFront = (id: string) => {
      setTopZIndex(prev => {
          const newZ = prev + 1;
          setWindows(windows.map(w => w.id === id ? { ...w, zIndex: newZ } : w));
          return newZ;
      });
  };

  const updateWindowPosition = (id: string, x: number, y: number) => {
      setWindows(windows.map(w => w.id === id ? { ...w, position: { x, y } } : w));
  };

  const toggleMinimize = (id: string, isMinimized: boolean) => {
      setWindows(windows.map(w => w.id === id ? { ...w, isMinimized } : w));
  };

  const minimizeAll = () => {
      setWindows(windows.map(w => ({ ...w, isMinimized: true })));
  };

  // Filter Logic: Filter by Status first, then by Arb flag
  const filteredMatches = matches.filter(m => {
      // 1. Status Filter
      if (matchStatusFilter === 'LIVE' && !m.isLive) return false;
      if (matchStatusFilter === 'PREMATCH' && m.isLive) return false;
      
      // 2. Arb Filter
      if (showArbsOnly && !m.hasActiveArb) return false;
      
      return true;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-emerald-500/30 selection:text-emerald-200 pb-20">
      
      {/* Navigation */}
      <nav className="sticky top-0 z-30 w-full border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center space-x-2">
               <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <span className="text-white font-bold text-lg">V</span>
               </div>
               <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                 OddsVantage
               </span>
            </div>
            <div className="flex items-center space-x-4">
                 {windows.length > 0 && (
                    <>
                        <button 
                            onClick={minimizeAll}
                            className="hidden md:flex text-xs text-slate-400 hover:text-white items-center space-x-1 px-3 py-1 rounded bg-slate-800/50 hover:bg-slate-800 transition-colors"
                        >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            <span>Minimize All</span>
                        </button>
                        <button 
                            onClick={closeAllWindows}
                            className="hidden md:flex text-xs text-red-400 hover:text-white items-center space-x-1 px-3 py-1 rounded bg-slate-800/50 hover:bg-red-500/20 transition-colors border border-transparent hover:border-red-500/30"
                        >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            <span>Close All</span>
                        </button>
                    </>
                 )}
                 <div className="hidden md:block">
                  <span className="text-xs text-slate-500 px-3 py-1 border border-slate-800 rounded-full">
                    Powered by Gemini 2.5
                  </span>
                </div>
            </div>
          </div>
        </div>
      </nav>

      {/* OFFLINE REPORT MODAL */}
      {offlineReport && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-500">
            <div className="bg-slate-900 border border-emerald-500/50 rounded-2xl p-8 max-w-md w-full shadow-[0_0_50px_rgba(16,185,129,0.2)] relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-emerald-500 to-indigo-500"></div>
                <div className="text-center">
                    <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/40">
                         <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">Background Earnings</h2>
                    <p className="text-slate-400 text-sm mb-6">
                        While you were away for <span className="text-white font-semibold">{offlineReport.time}</span>, 
                        the AI Agent continued to find Arbitrage opportunities.
                    </p>
                    
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                            <div className="text-xs text-slate-500 uppercase">Bets Placed</div>
                            <div className="text-xl font-bold text-white">{offlineReport.bets}</div>
                        </div>
                        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                            <div className="text-xs text-slate-500 uppercase">Total Profit</div>
                            <div className={`text-xl font-bold ${offlineReport.profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                {offlineReport.profit >= 0 ? '+' : ''}{offlineReport.profit.toFixed(0)}u
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={() => setOfflineReport(null)}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-emerald-600/20"
                    >
                        Claim Earnings
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
                <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Market Overview</h1>
                <p className="text-slate-400 text-sm max-w-xl">
                    Real-time odds aggregation from top global bookmakers. 
                    Enable the AI Bot to auto-trade on value opportunities.
                </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter Group */}
                <div className="bg-slate-800 p-1 rounded-lg flex space-x-1 border border-slate-700">
                    <button
                        onClick={() => setMatchStatusFilter('ALL')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${matchStatusFilter === 'ALL' ? 'bg-slate-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                    >
                        All
                    </button>
                    <button
                        onClick={() => setMatchStatusFilter('LIVE')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center space-x-1 ${matchStatusFilter === 'LIVE' ? 'bg-red-500/20 text-red-400 shadow ring-1 ring-red-500/50' : 'text-slate-400 hover:text-red-400'}`}
                    >
                        <span className={`w-1.5 h-1.5 rounded-full bg-red-500 ${matchStatusFilter === 'LIVE' ? 'animate-pulse' : ''}`}></span>
                        <span>Live</span>
                    </button>
                    <button
                        onClick={() => setMatchStatusFilter('PREMATCH')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${matchStatusFilter === 'PREMATCH' ? 'bg-indigo-500/20 text-indigo-400 shadow ring-1 ring-indigo-500/50' : 'text-slate-400 hover:text-indigo-400'}`}
                    >
                        Prematch
                    </button>
                </div>

                <button
                    onClick={() => setShowArbsOnly(!showArbsOnly)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 border ${showArbsOnly ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40' : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'}`}
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    <span>{showArbsOnly ? 'Arbs Only' : 'All Odds'}</span>
                </button>

                <button 
                    onClick={() => loadMatches(activeSport)}
                    disabled={loading}
                    className="group flex items-center justify-center px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-all active:scale-95 disabled:opacity-50 border border-slate-700"
                    title="Refresh Data"
                >
                    <svg className={`w-4 h-4 ${loading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                </button>
            </div>
        </div>

        {/* Sport Selector */}
        <div className="flex space-x-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
            {Object.values(Sport).map((sport) => (
                <button
                    key={sport}
                    onClick={() => setActiveSport(sport)}
                    className={`
                        whitespace-nowrap px-5 py-2.5 rounded-full text-sm font-medium transition-all duration-200
                        ${activeSport === sport 
                            ? 'bg-white text-slate-950 shadow-lg shadow-white/10 scale-105' 
                            : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white border border-slate-800'}
                    `}
                >
                    {sport}
                </button>
            ))}
        </div>

        {/* Content Area */}
        {error ? (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-8 text-center text-red-400">
                <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                <p>{error}</p>
                <button onClick={() => window.location.reload()} className="mt-4 text-sm underline hover:text-red-300">Reload App</button>
            </div>
        ) : loading && matches.length === 0 ? (
            // Skeleton Loader
            <div className="space-y-4">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-32 bg-slate-900/50 rounded-xl animate-pulse border border-slate-800"></div>
                ))}
            </div>
        ) : filteredMatches.length === 0 ? (
            <div className="text-center py-20 text-slate-500">
                <p>{showArbsOnly ? 'No Active Arbitrage Opportunities found. Waiting for market movement...' : 'No matches found for this category currently.'}</p>
            </div>
        ) : (
            <div className="space-y-4">
                {filteredMatches.map((match) => (
                    <MatchCard key={match.id} match={match} onOddClick={handleOpenWindow} onPlaceArbBets={handleOpenArbWindows} />
                ))}
            </div>
        )}
      </main>

      {/* Mini Browser Windows */}
      {windows.map(windowData => (
          <MiniBrowser
            key={windowData.id}
            windowData={windowData}
            isActive={windowData.zIndex === topZIndex}
            onClose={closeWindow}
            onFocus={bringWindowToFront}
            onMove={updateWindowPosition}
            onMinimize={toggleMinimize}
          />
      ))}

      {/* Taskbar for open windows (Dock) */}
      {windows.length > 0 && (
          <div className="fixed bottom-0 left-0 right-0 h-14 bg-slate-900/90 backdrop-blur border-t border-slate-800 z-[9990] flex items-center px-4 space-x-2 overflow-x-auto">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest mr-2">Active View:</span>
              {windows.map(w => (
                  <button
                    key={w.id}
                    onClick={() => { toggleMinimize(w.id, false); bringWindowToFront(w.id); }}
                    className={`
                        flex items-center space-x-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap border
                        ${w.zIndex === topZIndex && !w.isMinimized
                            ? 'bg-slate-700 text-white border-slate-600 shadow-md' 
                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200'}
                    `}
                  >
                      <span className={`w-2 h-2 rounded-full ${w.zIndex === topZIndex && !w.isMinimized ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                      <span className="max-w-[100px] truncate">{w.title}</span>
                  </button>
              ))}
          </div>
      )}

      {/* AI Bot Console */}
      <AutoBetConsole 
        bets={placedBets} 
        isScanning={isBotActive} 
        toggleScanning={() => {
            setIsBotActive(!isBotActive);
            addLog(isBotActive ? "Stopping AI Bot..." : "Starting AI Bot...");
        }}
        logs={botLogs}
        stats={aiStats}
      />

        <footer className="border-t border-slate-900 mt-12 py-8 mb-14">
            <div className="max-w-7xl mx-auto px-4 text-center text-slate-600 text-sm">
                <p>© 2024 OddsVantage AI. Data simulated for demonstration purposes.</p>
                <p className="mt-2 text-xs">Gambling involves risk. Please gamble responsibly.</p>
            </div>
        </footer>
    </div>
  );
};

export default App;
