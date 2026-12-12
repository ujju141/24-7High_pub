import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ColumnProfile, CorrelationPair, DatasetProfile } from '../types/domain';

export interface ParsedDataset {
  profile: DatasetProfile;
  rows: Record<string, unknown>[];
}

function maskPiiValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val).trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return '[REDACTED_EMAIL]';
  if (/^(\+?\d[\d\s\-()]{7,18}\d)$/.test(s)) return '[REDACTED_PHONE]';
  return s.length > 80 ? `${s.slice(0, 77)}...` : s;
}

function isDateLike(val: string): boolean {
  if (!val || /^\d+(\.\d+)?$/.test(val)) return false;
  if (!/[-/T:]/.test(val)) return false;
  const t = Date.parse(val);
  return !Number.isNaN(t);
}

function computeStats(nums: number[]): ColumnProfile['stats'] {
  const sorted = [...nums].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const mid = Math.floor(n / 2);
  const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = sorted[Math.floor(n * 0.25)];
  const q3 = sorted[Math.floor(n * 0.75)];
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outlierCount = sorted.filter((v) => v < lowerFence || v > upperFence).length;

  const freq = new Map<string, number>();
  for (const v of sorted) {
    const k = String(Number(v.toFixed(4)));
    freq.set(k, (freq.get(k) || 0) + 1);
  }
  let mode = String(sorted[0]);
  let best = 0;
  for (const [k, count] of freq.entries()) {
    if (count > best) {
      best = count;
      mode = k;
    }
  }

  return {
    mean: Number(mean.toFixed(4)),
    median: Number(median.toFixed(4)),
    mode,
    stdDev: Number(stdDev.toFixed(4)),
    min: Number(min.toFixed(4)),
    max: Number(max.toFixed(4)),
    q1: Number(q1.toFixed(4)),
    q3: Number(q3.toFixed(4)),
    outlierCount,
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return 0;
  return Number((num / den).toFixed(4));
}

export function profileRows(
  rows: Record<string, unknown>[],
  fileName: string,
  fileFormat: 'CSV' | 'XLSX' | 'XLS',
  fileSizeBytes: number
): ParsedDataset {
  const cleanRows = rows.filter((row) =>
    Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== '')
  );

  if (cleanRows.length === 0) {
    throw new Error('The uploaded file contains no readable data rows.');
  }

  const colNames = Array.from(
    cleanRows.reduce((set, row) => {
      Object.keys(row).forEach((k) => {
        if (k.trim()) set.add(k);
      });
      return set;
    }, new Set<string>())
  );

  if (colNames.length === 0) {
    throw new Error('No column headers were detected in the uploaded dataset.');
  }

  const rowSignatures = new Set<string>();
  let duplicateCount = 0;
  for (const row of cleanRows) {
    const sig = colNames.map((c) => String(row[c] ?? '')).join('|');
    if (rowSignatures.has(sig)) {
      duplicateCount++;
    } else {
      rowSignatures.add(sig);
    }
  }

  const numericVectors: Record<string, (number | null)[]> = {};

  const columns: ColumnProfile[] = colNames.map((col) => {
    let missingCount = 0;
    const nonEmptyStrings: string[] = [];
    const parsedNums: number[] = [];
    let dateMatches = 0;
    let boolMatches = 0;
    const freqMap = new Map<string, number>();

    const vector: (number | null)[] = [];

    for (const row of cleanRows) {
      const raw = row[col];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        missingCount++;
        vector.push(null);
        continue;
      }
      const str = String(raw).trim();
      nonEmptyStrings.push(str);

      const safeKey = String(maskPiiValue(str) ?? '');
      freqMap.set(safeKey, (freqMap.get(safeKey) || 0) + 1);

      const lower = str.toLowerCase();
      if (lower === 'true' || lower === 'false') {
        boolMatches++;
      }
      const cleanedNum = str.replace(/[₹$,%\s,]/g, '');
      const n = Number(cleanedNum);
      if (cleanedNum !== '' && !Number.isNaN(n) && Number.isFinite(n)) {
        parsedNums.push(n);
        vector.push(n);
      } else {
        vector.push(null);
        if (isDateLike(str)) {
          dateMatches++;
        }
      }
    }

    const totalNonEmpty = nonEmptyStrings.length;
    let inferredType: ColumnProfile['inferredType'] = 'text';
    let inconsistentFormatCount = 0;

    if (totalNonEmpty > 0) {
      const numRatio = parsedNums.length / totalNonEmpty;
      const dateRatio = dateMatches / totalNonEmpty;
      const boolRatio = boolMatches / totalNonEmpty;

      if (boolRatio >= 0.9) {
        inferredType = 'boolean';
        inconsistentFormatCount = totalNonEmpty - boolMatches;
      } else if (numRatio >= 0.8) {
        inferredType = 'numerical';
        inconsistentFormatCount = totalNonEmpty - parsedNums.length;
        numericVectors[col] = vector;
      } else if (dateRatio >= 0.75) {
        inferredType = 'datetime';
        inconsistentFormatCount = totalNonEmpty - dateMatches;
      } else if (freqMap.size <= Math.max(25, Math.floor(totalNonEmpty * 0.35))) {
        inferredType = 'categorical';
      } else {
        inferredType = 'text';
      }
    }

    const topFrequencies = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([value, count]) => ({ value, count }));

    return {
      name: col,
      inferredType,
      missingCount,
      missingPercent: Number(((missingCount / cleanRows.length) * 100).toFixed(2)),
      uniqueCount: freqMap.size,
      stats: inferredType === 'numerical' && parsedNums.length > 0 ? computeStats(parsedNums) : undefined,
      topFrequencies,
      inconsistentFormatCount,
    };
  });

  const numericCols = Object.keys(numericVectors);
  const correlations: CorrelationPair[] = [];
  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i];
      const colB = numericCols[j];
      const vA = numericVectors[colA];
      const vB = numericVectors[colB];
      const xs: number[] = [];
      const ys: number[] = [];
      for (let k = 0; k < cleanRows.length; k++) {
        if (vA[k] !== null && vB[k] !== null) {
          xs.push(vA[k] as number);
          ys.push(vB[k] as number);
        }
      }
      if (xs.length >= 3) {
        correlations.push({
          colA,
          colB,
          pearsonR: pearsonCorrelation(xs, ys),
        });
      }
    }
  }
  correlations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));

  const anonymizedSampleRows = cleanRows.slice(0, 5).map((row) => {
    const masked: Record<string, string | number | boolean | null> = {};
    for (const col of colNames) {
      masked[col] = maskPiiValue(row[col]);
    }
    return masked;
  });

  return {
    profile: {
      fileName,
      fileFormat,
      fileSizeBytes,
      rowCount: cleanRows.length,
      columnCount: colNames.length,
      duplicateCount,
      columns,
      correlations: correlations.slice(0, 20),
      anonymizedSampleRows,
    },
    rows: cleanRows,
  };
}

export async function parseDatasetFile(file: File): Promise<ParsedDataset> {
  const ext = file.name.split('.').pop()?.toUpperCase() || '';
  if (ext === 'CSV') {
    const text = await file.text();
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
    });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
    }
    return profileRows(parsed.data, file.name, 'CSV', file.size);
  }

  if (ext === 'XLSX' || ext === 'XLS') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel workbook has no sheets.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return profileRows(rows, file.name, ext === 'XLS' ? 'XLS' : 'XLSX', file.size);
  }

  throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls dataset.');
}

export function generateSampleHospitalityCsv(): string {
  const headers = [
    'Order_Date',
    'Hour_Of_Day',
    'Day_Type',
    'Category',
    'Item_Name',
    'Is_Alcoholic',
    'Units_Sold',
    'Unit_Price_INR',
    'Unit_Cost_INR',
    'Gross_Revenue_INR',
    'Net_Profit_INR',
    'Customer_Segment',
    'Seating_Zone',
    'Promo_Applied',
    'Guest_Rating',
  ];

  const sampleItems = [
    ['Cocktails', '24x7 Smoked Old Fashioned', 'Yes', 950, 280],
    ['Whisky', 'Highland Reserve 18Y Single Malt', 'Yes', 1650, 680],
    ['Mocktails', 'Rosemary Grapefruit Elixir', 'No', 420, 95],
    ['Beer', 'Hazy Skyline Craft IPA', 'Yes', 520, 170],
    ['Starters', 'Charcoal Chicken Tikka', 'No', 680, 210],
    ['Main Course', 'Smoked Butter Chicken', 'No', 860, 270],
    ['Cocktails', 'Velvet Espresso Martini', 'Yes', 880, 240],
    ['Wine', 'Moet Imperial Brut Glass', 'Yes', 1600, 650],
  ] as const;

  const segments = ['New', 'Regular', 'Premium', 'Inactive'];
  const zones = ['Main Lounge', 'VIP Mezzanine', 'Skyline Rooftop', 'Obsidian Bar Front'];
  const hours = [13, 17, 19, 20, 21, 22, 23, 0];

  const lines = [headers.join(',')];
  for (let i = 0; i < 64; i++) {
    const day = ((i % 28) + 1).toString().padStart(2, '0');
    const date = `2026-11-${day}`;
    const isWeekend = i % 7 === 5 || i % 7 === 6;
    const item = sampleItems[i % sampleItems.length];
    const hour = hours[i % hours.length];
    const units = (isWeekend ? 4 : 2) + (i % 5);
    const revenue = units * item[3];
    const cost = units * item[4];
    const profit = revenue - cost;
    const promo = hour === 17 || hour === 19 ? 'GOLDENHOUR' : 'None';
    const seg = segments[(i + (item[3] > 1000 ? 2 : 0)) % segments.length];
    const zone = zones[i % zones.length];
    const rating = i === 19 ? '' : (4 + ((i % 10) * 0.1)).toFixed(1);

    lines.push(
      [
        date,
        hour,
        isWeekend ? 'Weekend' : 'Weekday',
        item[0],
        item[1],
        item[2],
        units,
        item[3],
        item[4],
        revenue,
        profit,
        seg,
        zone,
        promo,
        rating,
      ].join(',')
    );
  }
  return lines.join('\n');
}
