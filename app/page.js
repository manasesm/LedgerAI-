'use client';
import { useState, useRef, useCallback } from 'react';
import { parseFile } from '../lib/parseFile';

const CATEGORY_STYLES = {
  'Payroll':              { bg: '#EFF6FF', color: '#1D4ED8' },
  'Marketing':            { bg: '#FFFBEB', color: '#92400E' },
  'Software':             { bg: '#F0FDF4', color: '#166534' },
  'Facilities Rental':    { bg: '#F0FDF4', color: '#166534' },
  'Transportation':       { bg: '#FFF7ED', color: '#9A3412' },
  'Meals & Entertainment':{ bg: '#FDF4FF', color: '#6B21A8' },
  'Fees & Adjustments':   { bg: '#FEF2F2', color: '#991B1B' },
  'Travel':               { bg: '#EFF6FF', color: '#1E40AF' },
  'Personal':             { bg: '#F9FAFB', color: '#6B7280' },
  'Other':                { bg: '#F9FAFB', color: '#6B7280' },
};

const FLAG_STYLES = {
  'Business':       { dot: '#16A34A', label: 'Business' },
  'Personal':       { dot: '#9CA3AF', label: 'Personal' },
  'Review Needed':  { dot: '#D97706', label: 'Review' },
};

export default function Home() {
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [rows, setRows] = useState([]);
  const [insights, setInsights] = useState('');
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('upload');
  const [error, setError] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [filterFlag, setFilterFlag] = useState('All');
  const inputRef = useRef();

  const addFiles = useCallback((newFiles) => {
    const valid = Array.from(newFiles).filter(f =>
      ['csv', 'xlsx', 'xls', 'pdf', 'tsv'].includes(f.name.split('.').pop().toLowerCase())
    );
    setFiles(prev => {
      const existing = new Set(prev.map(f => f.name));
      return [...prev, ...valid.filter(f => !existing.has(f.name))];
    });
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const removeFile = (name) => setFiles(f => f.filter(x => x.name !== name));

  const run = async () => {
    if (!files.length) return;
    setProcessing(true);
    setError('');
    setRows([]);
    setInsights('');
    setInsightsLoading(false);

    try {
      let allRows = [];
      for (const file of files) {
        const text = await parseFile(file);
        const chunkSize = 6000;
        const chunks = [];
        for (let i = 0; i < text.length; i += chunkSize) {
          chunks.push(text.slice(i, i + chunkSize));
        }
        for (const chunk of chunks) {
          const res = await fetch('/api/clean', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rawText: chunk, fileName: file.name, mode: 'clean' }),
          });
          const data = await res.json();
          if (data.error) throw new Error(data.error);
          allRows = [...allRows, ...data.rows];
        }
      }
      setRows(allRows);
      setActiveTab('results');
      fetchInsights(allRows);
    } catch (e) {
      setError(e.message);
    }
    setProcessing(false);
  };

  const fetchInsights = async (allRows) => {
    setInsightsLoading(true);
    try {
      const summary = allRows
        .slice(0, 60)
        .map(r => `${r.date} | ${r.vendor} | ${r.category} | $${r.amount}`)
        .join('\n');
      const res = await fetch('/api/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: `Analyze these transactions:\n${summary}`, mode: 'insights' }),
      });
      const data = await res.json();
      setInsights(data.text || '');
    } catch (_) {}
    setInsightsLoading(false);
  };

  const filteredRows = rows.filter(r => {
    const catOk = filterCat === 'All' || r.category === filterCat;
    const flagOk = filterFlag === 'All' || r.flag === filterFlag;
    return catOk && flagOk;
  });

  const stats = {
    total: rows.length,
    business: rows.filter(r => r.flag === 'Business').length,
    review: rows.filter(r => r.flag === 'Review Needed').length,
    spend: rows.filter(r => parseFloat(r.amount) < 0)
      .reduce((s, r) => s + Math.abs(parseFloat(r.amount)), 0),
  };

  const categories = ['All', ...Object.keys(CATEGORY_STYLES)];
  const flags = ['All', 'Business', 'Personal', 'Review Needed'];

  const toCSV = () => {
    const headers = ['Date', 'Vendor', 'Description', 'Amount', 'Category', 'Source', 'Flag'];
    const lines = [headers.join(',')];
    rows.forEach(r => lines.push([
      r.date,
      `"${(r.vendor || '').replace(/"/g, '""')}"`,
      `"${(r.description || '').replace(/"/g, '""')}"`,
      r.amount, r.category, r.source, r.flag,
    ].join(',')));
    return lines.join('\n');
  };

  const downloadCSV = () => {
    const blob = new Blob([toCSV()], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ledgerai_cleaned.csv';
    a.click();
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7F6F3' }}>

      {/* Header */}
      <header style={{ background: '#fff', borderBottom: '1px solid #E8E6E0', padding: '0 2rem' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 30, height: 30, background: '#EFF6FF', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="1" y="2" width="14" height="2" rx="1" fill="#2563EB" opacity=".7"/>
                <rect x="1" y="6" width="10" height="2" rx="1" fill="#2563EB" opacity=".5"/>
                <rect x="1" y="10" width="12" height="2" rx="1" fill="#2563EB" opacity=".7"/>
                <circle cx="13" cy="12" r="2.5" fill="#2563EB"/>
                <path d="M12 12l.7.7 1.3-1.3" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span style={{ fontWeight: 600, fontSize: 17, letterSpacing: '-0.3px' }}>LedgerAI</span>
            <span style={{ fontSize: 11, background: '#F0FDF4', color: '#16A34A', padding: '2px 8px', borderRadius: 20, fontWeight: 500 }}>powered by Claude</span>
          </div>
          <span style={{ fontSize: 13, color: '#6B7280' }}>Raw data in → QuickBooks-ready CSV out</span>
        </div>
      </header>

      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 2rem' }}>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, background: '#ECEAE3', borderRadius: 10, padding: 4, width: 'fit-content', marginBottom: 24 }}>
          {['upload', 'results'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ padding: '7px 20px', borderRadius: 8, border: 'none', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', fontWeight: activeTab === tab ? 500 : 400, background: activeTab === tab ? '#fff' : 'transparent', color: activeTab === tab ? '#111' : '#6B7280', boxShadow: activeTab === tab ? '0 1px 3px rgba(0,0,0,0.08)' : 'none', transition: 'all 0.15s' }}>
              {tab === 'upload' ? 'Upload Files' : `Results ${rows.length ? `(${rows.length})` : ''}`}
            </button>
          ))}
        </div>

        {/* UPLOAD TAB */}
        {activeTab === 'upload' && (
          <div className="fade-in">
            {/* Drop zone */}
            <div className={`drop-zone ${dragging ? 'drag-over' : ''}`}
              style={{ background: '#fff', padding: '3rem 2rem', textAlign: 'center', marginBottom: 20, cursor: 'pointer' }}
              onClick={() => inputRef.current.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}>
              <input ref={inputRef} type="file" multiple accept=".csv,.xlsx,.xls,.pdf,.tsv" style={{ display: 'none' }} onChange={e => addFiles(e.target.files)} />
              <div style={{ width: 48, height: 48, background: '#EFF6FF', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <p style={{ fontWeight: 500, fontSize: 15, marginBottom: 6 }}>Drop files here or click to upload</p>
              <p style={{ fontSize: 13, color: '#9CA3AF' }}>Supports CSV, XLSX, XLS, PDF — multiple files at once</p>
            </div>

            {/* File list */}
            {files.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                {files.map(f => (
                  <div key={f.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff', border: '1px solid #E8E6E0', borderRadius: 10, padding: '10px 16px', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 32, height: 32, background: '#F3F4F6', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#6B7280', letterSpacing: 0.5 }}>
                        {f.name.split('.').pop().toUpperCase()}
                      </div>
                      <div>
                        <p style={{ fontSize: 13, fontWeight: 500, margin: 0 }}>{f.name}</p>
                        <p style={{ fontSize: 12, color: '#9CA3AF', margin: 0 }}>{(f.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <button onClick={() => removeFile(f.name)} style={{ border: 'none', background: 'none', color: '#9CA3AF', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: 4 }}>×</button>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div style={{ background: '#FEF2F2', color: '#991B1B', borderRadius: 10, padding: '12px 16px', fontSize: 13, marginBottom: 16 }}>
                {error}
              </div>
            )}

            <button onClick={run} disabled={!files.length || processing}
              style={{ width: '100%', padding: '14px', background: files.length && !processing ? '#2563EB' : '#93C5FD', color: '#fff', border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 500, cursor: files.length && !processing ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontFamily: 'inherit', transition: 'background 0.15s' }}>
              {processing ? (
                <>
                  <svg className="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
                  </svg>
                  Cleaning {files.length} file{files.length > 1 ? 's' : ''} with AI...
                </>
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Clean & Categorize {files.length > 0 ? `${files.length} file${files.length > 1 ? 's' : ''}` : 'Files'} with AI
                </>
              )}
            </button>

            <p style={{ textAlign: 'center', fontSize: 12, color: '#9CA3AF', marginTop: 12 }}>
              AI reads your files → cleans descriptions → categorizes every transaction → exports QuickBooks-ready CSV
            </p>
          </div>
        )}

        {/* RESULTS TAB */}
        {activeTab === 'results' && rows.length > 0 && (
          <div className="fade-in">

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
              {[
                { label: 'Transactions', value: stats.total },
                { label: 'Business', value: stats.business },
                { label: 'Needs Review', value: stats.review },
                { label: 'Total Spend', value: `$${stats.spend.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
              ].map(s => (
                <div key={s.label} style={{ background: '#fff', border: '1px solid #E8E6E0', borderRadius: 10, padding: '14px 16px' }}>
                  <p style={{ fontSize: 12, color: '#9CA3AF', margin: '0 0 4px' }}>{s.label}</p>
                  <p style={{ fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.5px' }}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Insights */}
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 10, padding: '14px 18px', marginBottom: 20 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#92400E', letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 6 }}>AI Expense Insights</p>
              <p style={{ fontSize: 13, color: '#78350F', margin: 0, lineHeight: 1.7 }}>
                {insightsLoading ? 'Generating insights...' : insights || 'No insights available.'}
              </p>
            </div>

            {/* Filters + download */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
                  style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #E8E6E0', fontSize: 13, background: '#fff', fontFamily: 'inherit', cursor: 'pointer' }}>
                  {categories.map(c => <option key={c}>{c}</option>)}
                </select>
                <select value={filterFlag} onChange={e => setFilterFlag(e.target.value)}
                  style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #E8E6E0', fontSize: 13, background: '#fff', fontFamily: 'inherit', cursor: 'pointer' }}>
                  {flags.map(f => <option key={f}>{f}</option>)}
                </select>
              </div>
              <button onClick={downloadCSV}
                style={{ padding: '7px 18px', background: '#2563EB', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Download CSV
              </button>
            </div>

            {/* Table */}
            <div style={{ background: '#fff', border: '1px solid #E8E6E0', borderRadius: 12, overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F9FAFB' }}>
                    {['Date', 'Vendor', 'Description', 'Amount', 'Category', 'Source', 'Type'].map(h => (
                      <th key={h} style={{ padding: '10px 14px', textAlign: h === 'Amount' ? 'right' : 'left', fontSize: 11, fontWeight: 600, color: '#6B7280', letterSpacing: '0.5px', textTransform: 'uppercase', borderBottom: '1px solid #E8E6E0', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((r, i) => {
                    const catStyle = CATEGORY_STYLES[r.category] || CATEGORY_STYLES['Other'];
                    const flagStyle = FLAG_STYLES[r.flag] || FLAG_STYLES['Review Needed'];
                    const amt = parseFloat(r.amount);
                    return (
                      <tr key={i} style={{ borderBottom: '1px solid #F3F4F6' }}
                        onMouseEnter={e => e.currentTarget.style.background = '#F9FAFB'}
                        onMouseLeave={e => e.currentTarget.style.background = ''}>
                        <td style={{ padding: '9px 14px', fontFamily: 'DM Mono, monospace', fontSize: 12, color: '#6B7280', whiteSpace: 'nowrap' }}>{r.date}</td>
                        <td style={{ padding: '9px 14px', fontWeight: 500, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.vendor}</td>
                        <td style={{ padding: '9px 14px', color: '#6B7280', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description}</td>
                        <td style={{ padding: '9px 14px', textAlign: 'right', fontFamily: 'DM Mono, monospace', fontSize: 12, fontWeight: 500, color: amt < 0 ? '#DC2626' : '#16A34A', whiteSpace: 'nowrap' }}>
                          {amt > 0 ? '+' : ''}${Math.abs(amt).toFixed(2)}
                        </td>
                        <td style={{ padding: '9px 14px' }}>
                          <span className="badge" style={{ background: catStyle.bg, color: catStyle.color }}>{r.category}</span>
                        </td>
                        <td style={{ padding: '9px 14px', fontSize: 12, color: '#9CA3AF' }}>{r.source}</td>
                        <td style={{ padding: '9px 14px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#374151' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: flagStyle.dot, display: 'inline-block', flexShrink: 0 }}/>
                            {flagStyle.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredRows.length === 0 && (
                <div style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF', fontSize: 13 }}>No transactions match the current filter.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'results' && rows.length === 0 && (
          <div style={{ textAlign: 'center', padding: '4rem 2rem', color: '#9CA3AF' }}>
            <p style={{ fontSize: 15 }}>No results yet — upload files and run the cleaner first.</p>
            <button onClick={() => setActiveTab('upload')} style={{ marginTop: 12, padding: '8px 20px', background: '#2563EB', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>Go to Upload</button>
          </div>
        )}

      </main>
    </div>
  );
}
