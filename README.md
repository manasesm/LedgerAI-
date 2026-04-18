# LedgerAI

AI-powered financial data cleaner for small businesses. Upload messy Venmo, Amex CSV/XLSX/PDF files → get clean, categorized, QuickBooks-ready CSV output.

## Stack
- Next.js 14 (App Router)
- Claude API (claude-opus-4-5) via Anthropic SDK
- XLSX library for spreadsheet parsing
- PDF.js for PDF parsing

## Local Setup

```bash
npm install
cp .env.local.example .env.local
# Add your Anthropic API key to .env.local
npm run dev
```

Open http://localhost:3000

## Deploy to Vercel (10 minutes)

1. Push this folder to a GitHub repo
2. Go to vercel.com → New Project → import your repo
3. Add environment variable: `ANTHROPIC_API_KEY` = your key
4. Click Deploy

That's it. Vercel auto-detects Next.js.

## How it works

1. User uploads CSV, XLSX, or PDF files (multiple at once)
2. Browser parses files into raw text using xlsx / pdfjs-dist
3. Raw text is chunked and sent to Claude API with a detailed system prompt
4. Claude returns structured JSON: date, vendor, description, amount, category, flag
5. A second Claude call generates expense insights
6. User can filter results and download a clean CSV

## Prompt Engineering

The system prompt instructs Claude to:
- Standardize vendor names (e.g. "FACEBK *FXXSXD55M2" → "Facebook Ads")
- Categorize into: Payroll, Marketing, Software, Facilities Rental, Transportation, Meals & Entertainment, Fees & Adjustments, Travel, Personal, Other
- Flag each transaction as: Business, Personal, or Review Needed
- Output strict JSON (no markdown, no preamble)
