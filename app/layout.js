import './globals.css'

export const metadata = {
  title: 'LedgerAI — AI-Powered Financial Data Cleaner',
  description: 'Transform messy Venmo and Amex data into clean, QuickBooks-ready records using AI.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
