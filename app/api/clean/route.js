import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a financial data cleaning assistant for small businesses. Your job is to take raw, messy transaction data from Venmo or Amex statements and transform it into clean, structured, QuickBooks-ready records.

For each transaction, output a JSON array where each object has exactly these fields:
- date: ISO format (YYYY-MM-DD). If missing or unclear, use "Unknown".
- vendor: Clean, standardized vendor name (e.g. "Facebook Ads" not "FACEBK *FXXSXD55M2 MENLO PARK"). Max 30 chars.
- description: A short, clean human-readable description (1 sentence, max 60 chars).
- amount: Numeric value only (negative = expense, positive = income). Strip $ and commas.
- category: One of: Payroll | Marketing | Software | Facilities Rental | Transportation | Meals & Entertainment | Fees & Adjustments | Travel | Personal | Other
- source: The source file name or "Venmo" / "Amex" based on context
- flag: One of: Business | Personal | Review Needed

Categorization rules:
- Coach payments for classes/hours/Soccer Shots work = Payroll, Business
- Facility/field rentals = Facilities Rental, Business
- Facebook/Instagram/Meta ads = Marketing, Business
- QuickBooks, software subscriptions = Software, Business
- Gas stations (Maverik, Shell, etc.) = Transportation, Business
- Bank fees, interest charges, card fees = Fees & Adjustments, Business
- Personal items (furniture, games, personal travel, personal memberships) = Personal
- Ambiguous items with unclear business purpose = Review Needed

Output ONLY a valid JSON array. No markdown, no explanation, no extra text.`;

const INSIGHTS_PROMPT = `You are a financial advisor for small businesses. Given a list of cleaned transactions, write 2-3 short specific actionable insights about spending patterns. Be direct and practical. Focus on: largest categories, anything unusual, and one cost-saving suggestion. 3 sentences max, plain prose.`;

export async function POST(req) {
  try {
    const { rawText, fileName, mode } = await req.json();

    if (mode === 'insights') {
      const msg = await client.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 400,
        system: INSIGHTS_PROMPT,
        messages: [{ role: 'user', content: rawText }],
      });
      return Response.json({ text: msg.content[0].text });
    }

    const msg = await client.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: `Clean and categorize these transactions from "${fileName}". Return ONLY a JSON array.\n\nRAW DATA:\n${rawText}`
      }],
    });

    let text = msg.content[0].text.trim().replace(/```json|```/g, '').trim();
    const rows = JSON.parse(text);
    return Response.json({ rows });

  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
