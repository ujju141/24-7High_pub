import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Award,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  ParsedDataset,
  generateSampleHospitalityCsv,
  parseDatasetFile,
} from '../lib/datasetProfiler';
import { db } from '../lib/firebase';
import { exportAnalyticsReportPdf } from '../lib/pdfExport';
import { GeminiAnalysisResult } from '../types/domain';

const CHART_PALETTE = ['#D4AF37', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#38BDF8'];

type VizTab = 'bar' | 'line' | 'pie' | 'histogram' | 'scatter' | 'heatmap';

export const AIBusinessIntelligence: React.FC<{ onRequireAuth: () => void }> = ({ onRequireAuth }) => {
  const { firebaseUser } = useAuth();
  const [dragging, setDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'parsing' | 'profiled' | 'analyzing' | 'analyzed' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedDataset | null>(null);
  const [businessContext, setBusinessContext] = useState('');
  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);
  const [activeViz, setActiveViz] = useState<VizTab>('bar');
  const [selectedNumCol, setSelectedNumCol] = useState<string>('');
  const [selectedCatCol, setSelectedCatCol] = useState<string>('');
  const [scatterX, setScatterX] = useState<string>('');
  const [scatterY, setScatterY] = useState<string>('');

  const numericCols = useMemo(
    () => parsed?.profile.columns.filter((c) => c.inferredType === 'numerical').map((c) => c.name) || [],
    [parsed]
  );

  const categoricalCols = useMemo(
    () =>
      parsed?.profile.columns
        .filter((c) => c.inferredType === 'categorical' || c.inferredType === 'boolean')
        .map((c) => c.name) || [],
    [parsed]
  );

  const handleParsedResult = (result: ParsedDataset) => {
    setParsed(result);
    setAnalysis(null);
    setUploadStatus('profiled');
    setErrorMsg(null);
    const nums = result.profile.columns.filter((c) => c.inferredType === 'numerical').map((c) => c.name);
    const cats = result.profile.columns
      .filter((c) => c.inferredType === 'categorical' || c.inferredType === 'boolean')
      .map((c) => c.name);
    setSelectedNumCol(nums[0] || '');
    setSelectedCatCol(cats[0] || result.profile.columns[0]?.name || '');
    setScatterX(nums[0] || '');
    setScatterY(nums[1] || nums[0] || '');
  };

  const handleFile = async (file: File) => {
    setUploadStatus('parsing');
    setErrorMsg(null);
    try {
      const result = await parseDatasetFile(file);
      handleParsedResult(result);
    } catch (err) {
      setUploadStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse dataset.');
    }
  };

  const loadSampleDataset = async () => {
    const csvText = generateSampleHospitalityCsv();
    const file = new File([csvText], '24x7_HIGH_Hospitality_Sales_Sample.csv', { type: 'text/csv' });
    await handleFile(file);
  };

  const runGeminiAnalysis = async () => {
    if (!parsed) return;
    if (!firebaseUser || !firebaseUser.emailVerified) {
      onRequireAuth();
      return;
    }

    setUploadStatus('analyzing');
    setErrorMsg(null);

    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch('/api/ai/analyze-dataset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          profile: parsed.profile,
          businessContext,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Gemini AI analysis request failed.');
      }

      const aiResult = payload.analysis as GeminiAnalysisResult;
      setAnalysis(aiResult);
      setUploadStatus('analyzed');

      // Persist profiling & report summary metadata to Firestore
      const datasetId = `ds_${Date.now().toString(36)}`;
      const reportId = `rep_${Date.now().toString(36)}`;
      await setDoc(doc(db, 'uploaded_datasets', datasetId), {
        uploadedBy: firebaseUser.uid,
        fileName: parsed.profile.fileName.slice(0, 190),
        fileFormat: parsed.profile.fileFormat,
        fileSizeBytes: parsed.profile.fileSizeBytes,
        rowCount: parsed.profile.rowCount,
        columnCount: parsed.profile.columnCount,
        duplicateCount: parsed.profile.duplicateCount,
        status: 'Analyzed',
        createdAt: serverTimestamp(),
      });

      const topRec = aiResult.algorithmRecommendations?.[0];
      await setDoc(doc(db, 'analytics_reports', reportId), {
        datasetId,
        uploadedBy: firebaseUser.uid,
        fileName: parsed.profile.fileName.slice(0, 190),
        primaryObjective: (aiResult.analyticalObjectives?.[0]?.objectiveName || 'Exploratory BI').slice(0, 190),
        topAlgorithm: (topRec?.algorithmName || 'Descriptive Profiling').slice(0, 110),
        executiveSummary: (aiResult.executiveReport?.overview || '').slice(0, 1900),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setUploadStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'AI analysis failed.');
    }
  };

  // Derived visualization datasets from real parsed rows
  const barAndPieData = useMemo(() => {
    if (!parsed || !selectedCatCol) return [];
    const grouped = new Map<string, number>();
    for (const row of parsed.rows) {
      const key = String(row[selectedCatCol] ?? 'Missing').trim() || 'Missing';
      const val = selectedNumCol
        ? Number(String(row[selectedNumCol] ?? 0).replace(/[₹$,%\s,]/g, '')) || 0
        : 1;
      grouped.set(key, (grouped.get(key) || 0) + val);
    }
    return Array.from(grouped.entries())
      .map(([name, value]) => ({ name: name.slice(0, 22), value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [parsed, selectedCatCol, selectedNumCol]);

  const lineTrendData = useMemo(() => {
    if (!parsed || !selectedNumCol) return [];
    const dateCol = parsed.profile.columns.find((c) => c.inferredType === 'datetime')?.name;
    return parsed.rows.slice(0, 40).map((row, idx) => ({
      index: dateCol ? String(row[dateCol] ?? idx + 1).slice(0, 12) : `Row ${idx + 1}`,
      value: Number(String(row[selectedNumCol] ?? 0).replace(/[₹$,%\s,]/g, '')) || 0,
    }));
  }, [parsed, selectedNumCol]);

  const histogramData = useMemo(() => {
    if (!parsed || !selectedNumCol) return [];
    const vals = parsed.rows
      .map((r) => Number(String(r[selectedNumCol] ?? '').replace(/[₹$,%\s,]/g, '')))
      .filter((n) => !Number.isNaN(n) && Number.isFinite(n));
    if (vals.length === 0) return [];
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const binCount = 8;
    const step = max === min ? 1 : (max - min) / binCount;
    const bins = Array.from({ length: binCount }, (_, i) => ({
      range: `${(min + i * step).toFixed(0)}–${(min + (i + 1) * step).toFixed(0)}`,
      count: 0,
    }));
    vals.forEach((v) => {
      const idx = Math.min(binCount - 1, Math.floor((v - min) / step));
      bins[idx].count++;
    });
    return bins;
  }, [parsed, selectedNumCol]);

  const scatterData = useMemo(() => {
    if (!parsed || !scatterX || !scatterY) return [];
    return parsed.rows
      .slice(0, 120)
      .map((r) => ({
        x: Number(String(r[scatterX] ?? '').replace(/[₹$,%\s,]/g, '')),
        y: Number(String(r[scatterY] ?? '').replace(/[₹$,%\s,]/g, '')),
      }))
      .filter((p) => !Number.isNaN(p.x) && !Number.isNaN(p.y));
  }, [parsed, scatterX, scatterY]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37]">
            AI-Powered Data Analytics Advisor
          </p>
          <h2 className="text-3xl font-semibold text-white mt-1">
            24×7 HIGH – AI Business Intelligence
          </h2>
          <p className="text-xs text-neutral-400 mt-1.5 max-w-2xl leading-relaxed">
            Upload any CSV or Excel/XLSX dataset for privacy-conscious statistical profiling, data quality diagnostics, dynamic ML algorithm ranking, and executive PDF reporting powered by Google Gemini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadSampleDataset}
            className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-neutral-200 hover:bg-white/5 whitespace-nowrap"
          >
            Load Sample 24×7 HIGH CSV
          </button>
          {parsed && analysis && (
            <button
              type="button"
              onClick={() => exportAnalyticsReportPdf(parsed.profile, analysis)}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export PDF Report
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: DRAG-AND-DROP DATASET UPLOAD */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          dragging
            ? 'border-[#D4AF37] bg-[#D4AF37]/10'
            : 'border-white/15 bg-[#121218] hover:border-white/30'
        }`}
      >
        <UploadCloud className="w-10 h-10 text-[#D4AF37] mx-auto mb-3" />
        <p className="text-sm font-medium text-white">
          Drag and drop a CSV or Excel (.xlsx / .xls) dataset here
        </p>
        <p className="text-xs text-neutral-400 mt-1">
          Original dataset is never mutated. PII fields are automatically masked before AI profiling.
        </p>
        <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer">
          <FileSpreadsheet className="w-4 h-4 text-[#D4AF37]" />
          <span>Choose Dataset File</span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>

        {parsed && (
          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-6 gap-4 text-left text-xs">
            <div>
              <span className="text-neutral-500 block">File Name</span>
              <span className="text-white font-medium truncate block">{parsed.profile.fileName}</span>
            </div>
            <div>
              <span className="text-neutral-500 block">Format</span>
              <span className="text-white font-mono">{parsed.profile.fileFormat}</span>
            </div>
            <div>
              <span className="text-neutral-500 block">File Size</span>
              <span className="text-white font-mono tabular-nums">
                {(parsed.profile.fileSizeBytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Rows</span>
              <span className="text-white font-mono tabular-nums">{parsed.profile.rowCount}</span>
            </div>
            <div>
              <span className="text-neutral-500 block">Columns</span>
              <span className="text-white font-mono tabular-nums">{parsed.profile.columnCount}</span>
            </div>
            <div>
              <span className="text-neutral-500 block">Status</span>
              <span className="text-emerald-400 font-medium capitalize">{uploadStatus}</span>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-xs text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Trigger Gemini Analysis */}
      {parsed && (
        <div className="p-5 rounded-xl bg-[#121218] border border-white/10 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          <div className="flex-1">
            <label className="block text-xs text-neutral-400 mb-1">
              Optional Business Focus / Analytical Question
            </label>
            <input
              type="text"
              value={businessContext}
              onChange={(e) => setBusinessContext(e.target.value)}
              placeholder="e.g. Forecast weekend cocktail demand, segment guests, or rank pricing drivers..."
              className="w-full px-3.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <button
            type="button"
            disabled={uploadStatus === 'analyzing'}
            onClick={runGeminiAnalysis}
            className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
          >
            {uploadStatus === 'analyzing' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Dataset Profile with Gemini...
              </>
            ) : (
              <>
                <BrainCircuit className="w-4 h-4" />
                Run Gemini AI Advisory Analysis
              </>
            )}
          </button>
        </div>
      )}

      {/* STEP 2: AUTOMATIC DATA PROFILING & DESCRIPTIVE STATS */}
      {parsed && (
        <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="text-lg font-semibold text-white">
                Automatic Data Profiling & Descriptive Statistics
              </h3>
            </div>
            <span className="text-xs text-neutral-400 tabular-nums">
              Duplicates Detected: <strong className="text-white">{parsed.profile.duplicateCount}</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-neutral-400">
                  <th className="py-2.5 pr-4">Column</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4 text-right">Missing</th>
                  <th className="py-2.5 pr-4 text-right">Unique</th>
                  <th className="py-2.5 pr-4 text-right">Outliers</th>
                  <th className="py-2.5 pr-4 text-right">Mean / Mode</th>
                  <th className="py-2.5 pr-4 text-right">Median / Q1–Q3</th>
                  <th className="py-2.5 text-right">StdDev [Min..Max]</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 tabular-nums">
                {parsed.profile.columns.map((col) => (
                  <tr key={col.name} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 font-medium text-white">{col.name}</td>
                    <td className="py-2.5 pr-4 text-[#D4AF37] capitalize">{col.inferredType}</td>
                    <td className="py-2.5 pr-4 text-right text-neutral-300">
                      {col.missingCount} ({col.missingPercent}%)
                    </td>
                    <td className="py-2.5 pr-4 text-right text-neutral-300">{col.uniqueCount}</td>
                    <td className="py-2.5 pr-4 text-right text-neutral-300">
                      {col.stats ? col.stats.outlierCount : col.inconsistentFormatCount}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-neutral-300">
                      {col.stats ? col.stats.mean : col.topFrequencies[0]?.value || '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-neutral-300">
                      {col.stats ? `${col.stats.median} (${col.stats.q1}–${col.stats.q3})` : '—'}
                    </td>
                    <td className="py-2.5 text-right text-neutral-300 font-mono">
                      {col.stats ? `${col.stats.stdDev} [${col.stats.min}..${col.stats.max}]` : 'Categorical'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STEP 9: INTERACTIVE VISUALIZATION STUDIO */}
      {parsed && (
        <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="text-lg font-semibold text-white">Interactive Dataset Visualizations</h3>
            </div>

            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#09090C] border border-white/10">
              {(
                [
                  { id: 'bar', label: 'Bar Chart' },
                  { id: 'line', label: 'Trend Line' },
                  { id: 'pie', label: 'Pie Share' },
                  { id: 'histogram', label: 'Histogram' },
                  { id: 'scatter', label: 'Scatter Plot' },
                  { id: 'heatmap', label: 'Correlation Matrix' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveViz(v.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    activeViz === v.id
                      ? 'bg-[#D4AF37] text-[#09090C] font-semibold'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            {(activeViz === 'bar' || activeViz === 'pie') && (
              <div>
                <label className="block text-neutral-400 mb-1">Group By Column</label>
                <select
                  value={selectedCatCol}
                  onChange={(e) => setSelectedCatCol(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                >
                  {parsed.profile.columns.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeViz !== 'scatter' && activeViz !== 'heatmap' && numericCols.length > 0 && (
              <div>
                <label className="block text-neutral-400 mb-1">Numerical Metric</label>
                <select
                  value={selectedNumCol}
                  onChange={(e) => setSelectedNumCol(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                >
                  {numericCols.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeViz === 'scatter' && (
              <>
                <div>
                  <label className="block text-neutral-400 mb-1">X Axis</label>
                  <select
                    value={scatterX}
                    onChange={(e) => setScatterX(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {numericCols.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Y Axis</label>
                  <select
                    value={scatterY}
                    onChange={(e) => setScatterY(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {numericCols.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="h-80 w-full">
            {activeViz === 'bar' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barAndPieData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                  <Bar dataKey="value" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {activeViz === 'line' && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lineTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="index" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                  <Line type="monotone" dataKey="value" stroke="#8B5CF6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}

            {activeViz === 'pie' && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={barAndPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={110}
                    label
                  >
                    {barAndPieData.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}

            {activeViz === 'histogram' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogramData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="range" stroke="#9CA3AF" fontSize={11} />
                  <YAxis stroke="#9CA3AF" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                  <Bar dataKey="count" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {activeViz === 'scatter' && (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis type="number" dataKey="x" name={scatterX} stroke="#9CA3AF" fontSize={11} />
                  <YAxis type="number" dataKey="y" name={scatterY} stroke="#9CA3AF" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                  <Scatter data={scatterData} fill="#D4AF37" />
                </ScatterChart>
              </ResponsiveContainer>
            )}

            {activeViz === 'heatmap' && (
              <div className="h-full overflow-y-auto grid sm:grid-cols-2 lg:grid-cols-3 gap-3 content-start">
                {parsed.profile.correlations.length === 0 ? (
                  <p className="text-xs text-neutral-400">
                    Need at least two numerical columns to compute Pearson correlations.
                  </p>
                ) : (
                  parsed.profile.correlations.map((c) => {
                    const strength = Math.abs(c.pearsonR);
                    const bg =
                      c.pearsonR >= 0
                        ? `rgba(212, 175, 55, ${0.12 + strength * 0.35})`
                        : `rgba(139, 92, 246, ${0.12 + strength * 0.35})`;
                    return (
                      <div
                        key={`${c.colA}_${c.colB}`}
                        style={{ backgroundColor: bg }}
                        className="p-3.5 rounded-lg border border-white/10 flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-white font-medium truncate">{c.colA}</p>
                          <p className="text-neutral-300 truncate">vs {c.colB}</p>
                        </div>
                        <span className="font-mono font-semibold text-white tabular-nums">
                          r = {c.pearsonR}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEPS 3–8 & 10: GEMINI AI OUTPUT PANELS */}
      {analysis && (
        <div className="space-y-6">
          {/* Dataset Assessment */}
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Sparkles className="w-4 h-4" />
                <h3 className="text-lg font-semibold text-white">Gemini Dataset Assessment</h3>
              </div>
              <span className="text-xs text-neutral-400">{analysis.datasetAssessment.domainFit}</span>
            </div>
            <p className="text-sm text-neutral-200 leading-relaxed">{analysis.datasetAssessment.summary}</p>
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-2.5">
              Limitation & Caveat: {analysis.datasetAssessment.keyLimitationOrCaveat}
            </p>
          </div>

          {/* Step 3: Data Quality & Preprocessing */}
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Data Quality Diagnostics & Preprocessing Plan
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              {analysis.dataQualityFindings.map((q, i) => (
                <div key={i} className="p-4 rounded-lg bg-[#09090C] border border-white/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{q.issue}</span>
                    <span
                      className={
                        q.severity === 'High'
                          ? 'text-red-400'
                          : q.severity === 'Medium'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }
                    >
                      {q.severity} Severity
                    </span>
                  </div>
                  <p className="text-neutral-400">Columns: {q.affectedColumns.join(', ') || 'Dataset-wide'}</p>
                  <p className="text-[#D4AF37]">Technique: {q.recommendedPreprocessing}</p>
                  <p className="text-neutral-400 leading-relaxed">{q.rationale}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Step 4: Analytical Objectives */}
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Identified Analytical Objectives & Variable Mapping
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              {analysis.analyticalObjectives.map((obj, i) => (
                <div key={i} className="p-4 rounded-lg bg-[#09090C] border border-white/10 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{obj.objectiveName}</span>
                    <span className="text-[#8B5CF6]">{obj.category}</span>
                  </div>
                  <p className="text-neutral-300">
                    Target: <strong className="text-[#D4AF37]">{obj.targetVariable}</strong>
                  </p>
                  <p className="text-neutral-400">
                    Inputs: {obj.inputVariables.join(', ') || 'None specified'}
                  </p>
                  <p className="text-neutral-400">
                    Feasibility: <span className="text-white">{obj.feasibility}</span> — {obj.limitationNote}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Step 5 & 6: Ranked ML Algorithm Recommendations */}
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-lg font-semibold text-white">
                  Dynamic ML Algorithm Recommendations & Ranking
                </h3>
              </div>
              <span className="text-[11px] text-neutral-400">
                Advisory Ranking Only — Not Trained or Cross-Validated Models
              </span>
            </div>

            <div className="space-y-3">
              {analysis.algorithmRecommendations.map((rec, i) => (
                <div key={i} className="p-4 rounded-lg bg-[#09090C] border border-white/10 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold text-[#D4AF37]">Rank #{rec.rank}</span>
                      <span className="text-sm font-semibold text-white">{rec.algorithmName}</span>
                      <span className="text-neutral-400">({rec.family})</span>
                    </div>
                    <span className="text-neutral-400">{rec.objectiveName}</span>
                  </div>
                  <p className="text-neutral-300 leading-relaxed">{rec.selectionReason}</p>
                  <div className="grid sm:grid-cols-2 gap-2 text-neutral-400 pt-1">
                    <p>
                      <strong className="text-neutral-200">Dataset Fit:</strong> {rec.supportingDatasetCharacteristics}
                    </p>
                    <p>
                      <strong className="text-neutral-200">Target / Inputs:</strong> {rec.targetVariable} ← [{rec.inputVariables.join(', ')}]
                    </p>
                    <p>
                      <strong className="text-emerald-400">Advantages:</strong> {rec.advantages}
                    </p>
                    <p>
                      <strong className="text-amber-300">Limitations:</strong> {rec.limitations}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex flex-wrap justify-between gap-2 text-[11px]">
                    <span className="text-neutral-300">
                      Expected Outcome: <strong className="text-white">{rec.expectedBusinessOutcome}</strong>
                    </span>
                    <span className="text-[#8B5CF6]">{rec.modelStatus}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Step 7 & 8: Statistical Techniques & Business Insights */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-white">Recommended Statistical Techniques</h3>
              <div className="space-y-3">
                {analysis.statisticalTechniques.map((st, i) => (
                  <div key={i} className="p-3.5 rounded-lg bg-[#09090C] border border-white/10 text-xs space-y-1">
                    <p className="font-semibold text-[#D4AF37]">{st.techniqueName}</p>
                    <p className="text-neutral-300">{st.relevanceReason}</p>
                    <p className="text-neutral-500">
                      Columns: {st.applicableColumns.join(', ')} · {st.expectedInsight}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-white">24×7 HIGH Business Insights</h3>
              <div className="space-y-3">
                {analysis.businessInsights.map((ins, i) => (
                  <div key={i} className="p-3.5 rounded-lg bg-[#09090C] border border-white/10 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{ins.title}</span>
                      <span className="text-[#8B5CF6]">{ins.category}</span>
                    </div>
                    <p className="text-neutral-300 leading-relaxed">{ins.finding}</p>
                    <p className="text-[#D4AF37]">Recommended Action: {ins.actionFor24x7High}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Step 10: Executive Summary & Recommendations */}
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Executive AI Recommendations</h3>
              <button
                type="button"
                onClick={() => parsed && exportAnalyticsReportPdf(parsed.profile, analysis)}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download PDF Report
              </button>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">{analysis.executiveReport.overview}</p>
            <ul className="space-y-2 text-xs text-neutral-200">
              {analysis.executiveReport.finalRecommendations.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
