import { GoogleGenAI } from "@google/genai";
import { Match, Sport } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to clean JSON string from markdown
const cleanJsonString = (str: string): string => {
  return str.replace(/```json/g, '').replace(/```/g, '').trim();
};

export const fetchLiveMatches = async (sport: Sport): Promise<Match[]> => {
  const modelId = "gemini-2.5-flash"; // Good for fast data generation/grounding
  
  const prompt = `
    Find 4 real, upcoming, or currently live ${sport} matches happening today or tomorrow globally.
    If no major matches are on right now, find the most high-profile upcoming ones.
    
    For each match, simulate realistic odds for the "Moneyline" (Winner) market from 4 distinct bookmakers:
    1. Bet365
    2. Pinnacle (Sharpest odds)
    3. DraftKings
    4. 1xBet
    
    Ensure the odds are realistic (e.g., favorites have lower odds). 
    If the match is "Live", include a current score and minute.
    
    CRITICAL: Provide the REAL homepage URL for each bookmaker (e.g. "https://www.bet365.com", "https://www.pinnacle.com") in the "url" field.
    
    Return the data strictly as a JSON array of objects matching this schema structure (do not include markdown block markers):
    [
      {
        "id": "unique_id",
        "sport": "${sport}",
        "league": "League Name",
        "homeTeam": "Team A",
        "awayTeam": "Team B",
        "startTime": "ISO String Date",
        "isLive": boolean,
        "score": "2-1" (optional),
        "minute": "45'" (optional),
        "odds": [
          {
            "marketType": "Moneyline",
            "outcomes": ["Home", "Draw", "Away"] (Draw only if sport allows),
            "bookmakers": [
              {
                "bookmakerId": "bet365",
                "bookmakerName": "Bet365",
                "values": [1.5, 4.0, 6.0],
                "url": "https://www.bet365.com"
              }
              ... other bookies
            ]
          }
        ]
      }
    ]
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }], // Grounding to get real matches
        // responseMimeType: "application/json", // Removed: Not supported with tools
      },
    });

    const text = response.text || "[]";
    const cleanedText = cleanJsonString(text);
    
    // Robust parsing: extract JSON array if surrounded by other text
    const jsonStart = cleanedText.indexOf('[');
    const jsonEnd = cleanedText.lastIndexOf(']') + 1;
    
    const finalJson = (jsonStart !== -1 && jsonEnd !== -1) 
        ? cleanedText.substring(jsonStart, jsonEnd) 
        : "[]";

    const matches: Match[] = JSON.parse(finalJson);
    
    // Post-processing to ensure UI flags and history are set correctly
    return matches.map(m => ({
      ...m,
      odds: m.odds.map(o => ({
        ...o,
        bookmakers: o.bookmakers.map(b => ({
            ...b,
            // Generate some fake history for the sparklines initially
            history: [
                b.values.map(v => v * (0.95 + Math.random() * 0.1)), // -5% to +5%
                b.values.map(v => v * (0.98 + Math.random() * 0.04)),
                b.values.map(v => v * (0.99 + Math.random() * 0.02)),
                b.values // Current
            ]
        }))
      }))
    }));

  } catch (error) {
    console.error("Gemini Match Fetch Error:", error);
    return [];
  }
};

export const analyzeMatchOdds = async (match: Match): Promise<string> => {
    const modelId = "gemini-2.5-flash";

    const oddsDataStr = JSON.stringify(match.odds);
    const prompt = `
      Act as a professional sports betting quant. Analyze the following odds for the match ${match.homeTeam} vs ${match.awayTeam}.
      
      Odds Data: ${oddsDataStr}
      
      1. Identify the best price for each outcome.
      2. Calculate the "Overround" (Vig) for the best available odds combination to see if an Arbitrage opportunity exists (Total Implied Probability < 100%).
      3. Recommend a value bet if one bookmaker is significantly off-market compared to Pinnacle.
      
      Keep the response concise, under 100 words. Use bullet points.
    `;

    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
      });
      return response.text || "Analysis unavailable.";
    } catch (e) {
      console.error(e);
      return "Could not generate analysis.";
    }
};