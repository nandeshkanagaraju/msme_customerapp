
import { LoanTemplate, Activity, CostType, AssetClass } from '../types';

const API_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

export const generateCustomTemplate = async (
  goal: string,
  problemDescription: string,
  apiKey: string
): Promise<LoanTemplate> => {

  const prompt = `
    You are a financial expert for MSMEs.
    Create a detailed Loan Template for a business goal: "${goal}".
    Context/Problem: "${problemDescription}".
    
    Return a valid JSON object with the following structure:
    {
      "id": "custom-${Date.now()}",
      "name": "Short descriptive title",
      "description": "2-line summary of the plan",
      "amount": Number (Total funding needed in INR),
      "interestRate": Number (Annual percentage, e.g., 10.5),
      "tenure": Number (Months, e.g., 60),
      "emi": Number (Estimated monthly installment),
      "roadmap": [
        { "id": "1", "title": "Step 1", "startMonth": 0, "durationMonths": 2, "status": "planned", "assignee": "Role" }
      ],
      "customActivities": [
        {
          "id": "act-1",
          "name": "Activity Name",
          "costType": "One-time" or "Recurring",
          "assetClass": "Fixed Asset" or "Current Asset",
          "estimatedCost": Number,
          "fundingInstrument": "term_loan" or "working_capital",
          "interestRate": Number,
          "duration": Number
        }
      ]
    }
    
    Ensure the "customActivities" sum up to approximately the "amount".
    Response must be ONLY valid JSON, no markdown formatting.
  `;

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API Error: ${response.statusText}`);
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    // Clean up potential markdown code blocks
    const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();

    return JSON.parse(jsonStr) as LoanTemplate;
  } catch (error) {
    console.error("Failed to generate template:", error);
    throw error;
  }
};

export const generateStrategicPlans = async (
  projectContext: any,
  apiKey: string
): Promise<any[]> => {

  const prompt = `
    You are a financial engineering expert.
    The user has a project with:
    - Goal: ${projectContext.goal}
    - Amount: ${projectContext.rawAmount || 0}
    - Activities Breakdown:
${(projectContext.activities || []).map((a: any) => `      - ${a.name || 'Activity'}: ₹${a.estimatedCost || 0} @ ${a.interestRate || 10}% interest, ${a.duration || 12} months`).join('\n')}

    The blended interest rate is determined by these activities. Consider this heavily.

    Generate 4 distinct **Repayment/Funding Strategies** optimized for this specific business goal ("${projectContext.goal}").
    
    CRITICAL:
    - Do NOT use generic names like "Smart Step-Up" or "Balloon Flex".
    - Create UNIQUE names that sound like financial products tailored to this business (e.g., for a 'Cafe', use 'Espresso Expansion Plan'; for 'Tech', use 'SaaS Scale-Up Series').
    - Focus on *how* the money is repaid (Step-Up, Moratorium, Balloon, etc.) but brand it creatively.

    Return a valid JSON object with a "plans" array. Each plan must have:
    {
      "id": "strat-${Date.now()}-1",
      "name": "Creative Strategy Name (e.g. 'Harvest Cycle Repayment')",
      "description": "Why this specific structure fits their cashflow.",
      "strategy": "Tag (e.g. Step-Up, Balloon)",
      "pros": ["Benefit 1", "Benefit 2"],
      "repaymentType": "standard" | "step_up" | "balloon" | "moratorium",
      "amount": Number,
      "interestRate": Number,
      "tenure": Number,
      "emi": Number, // Average or starting EMI
      "interestAdjustment": Number, // e.g. +0.5 or -0.2
      "tenureAdjustment": Number, // e.g. +12 or -6
      "roadmap": [] 
    }

    Response must be ONLY valid JSON object with key "plans".
    `;

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.9,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API Error Response:", errorText);
      throw new Error(`OpenAI API Error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("OpenAI Raw Response:", data);

    const content = data.choices[0].message.content;
    console.log("OpenAI Content:", content);

    // Clean up markdown code blocks if present
    let jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    // Try to extract JSON if there's extra text
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }

    console.log("Cleaned JSON String:", jsonStr);

    const parsed = JSON.parse(jsonStr);

    if (!parsed.plans || !Array.isArray(parsed.plans)) {
      console.error("Invalid response structure:", parsed);
      throw new Error("Response missing 'plans' array");
    }

    return parsed.plans;
  } catch (error: any) {
    console.error("Failed to generate strategic plans:", error);
    console.error("Error details:", error.message);
    throw error;
  }
};
