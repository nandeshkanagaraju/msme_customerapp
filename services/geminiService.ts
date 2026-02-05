
import { GoogleGenAI, Type } from "@google/genai";
import { GoalCategory, ProjectState } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const getAIBlueprintSummary = async (state: ProjectState) => {
  if (!process.env.API_KEY) return "AI Summary unavailable (No API Key)";

  const prompt = `
    As a Senior MSME Credit Analyst, review this funding proposal:
    Goal: ${state.goal}
    Total Cost: ${state.activities.reduce((acc, curr) => acc + curr.estimatedCost, 0)} INR
    Has Collateral: ${state.hasCollateral ? 'Yes' : 'No'} (${state.collateralType})
    
    Activities:
    ${state.activities.map(a => `- ${a.name}: ${a.estimatedCost} INR`).join('\n')}

    Provide a professional, concise executive summary (3 paragraphs max) highlighting:
    1. Financial feasibility of the requested mix.
    2. Potential risks based on MSME industry standards.
    3. Strategic advice on loan tenure and repayment timing.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text;
  } catch (err) {
    console.error("AI Error:", err);
    return "Error generating AI summary. Please check your network.";
  }
};

export const getSchemeRecommendations = async (state: ProjectState) => {
   if (!process.env.API_KEY) return [];

   const prompt = `
    Based on this MSME loan requirement for ${state.goal} of amount ${state.activities.reduce((a,c) => a+c.estimatedCost, 0)} INR,
    list 3 relevant Indian Government Schemes (like CGTMSE, PMEGP, Stand-Up India, etc).
    Return ONLY a JSON array of objects with properties 'name', 'benefit', and 'eligibility'.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              benefit: { type: Type.STRING },
              eligibility: { type: Type.STRING }
            },
            required: ['name', 'benefit', 'eligibility']
          }
        }
      }
    });
    return JSON.parse(response.text || '[]');
  } catch (err) {
    return [];
  }
}
