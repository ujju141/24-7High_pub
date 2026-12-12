import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DatasetProfile, GeminiAnalysisResult, OrderRecord } from '../types/domain';

export function exportAnalyticsReportPdf(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(12, 12, 16);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(20);
  doc.text('24x7 HIGH — AI BUSINESS INTELLIGENCE REPORT', 40, 38);
  doc.setTextColor(220, 218, 212);
  doc.setFontSize(10);
  doc.text('Where Every Hour Becomes an Experience  |  Gemini-Powered Data Analytics Advisor', 40, 58);
  doc.text(`Generated: ${new Date().toLocaleString()}  |  Dataset: ${profile.fileName}`, 40, 73);

  let y = 108;

  doc.setTextColor(25, 25, 30);
  doc.setFontSize(13);
  doc.text('1. Dataset Overview & Executive Summary', 40, y);
  y += 16;

  doc.setFontSize(9.5);
  const overviewLines = doc.splitTextToSize(
    `Format: ${profile.fileFormat} | Rows: ${profile.rowCount} | Columns: ${profile.columnCount} | Duplicate Rows: ${profile.duplicateCount}\n\n${analysis.executiveReport.overview}`,
    pageWidth - 80
  );
  doc.text(overviewLines, 40, y);
  y += overviewLines.length * 12 + 16;

  // Descriptive statistics table
  autoTable(doc, {
    startY: y,
    head: [['Column', 'Type', 'Missing', 'Unique', 'Mean / Mode', 'StdDev / Min-Max']],
    body: profile.columns.slice(0, 15).map((col) => [
      col.name,
      col.inferredType,
      `${col.missingCount} (${col.missingPercent}%)`,
      String(col.uniqueCount),
      col.stats ? `${col.stats.mean} (med ${col.stats.median})` : col.topFrequencies[0]?.value || '—',
      col.stats ? `σ=${col.stats.stdDev} [${col.stats.min}..${col.stats.max}]` : 'Categorical',
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [24, 24, 32], textColor: [212, 175, 55] },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 120;
  y += 22;

  if (y > 680) {
    doc.addPage();
    y = 48;
  }

  doc.setFontSize(13);
  doc.text('2. Data Quality Assessment & Preprocessing', 40, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [['Issue', 'Severity', 'Columns', 'Recommended Preprocessing']],
    body: analysis.dataQualityFindings.map((q) => [
      q.issue,
      q.severity,
      q.affectedColumns.join(', '),
      q.recommendedPreprocessing,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [24, 24, 32], textColor: [212, 175, 55] },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 100;
  y += 22;

  if (y > 660) {
    doc.addPage();
    y = 48;
  }

  doc.setFontSize(13);
  doc.text('3. Analytical Objectives & Ranked ML Algorithm Recommendations', 40, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [['Rank', 'Objective', 'Algorithm', 'Target', 'Expected Outcome', 'Status']],
    body: analysis.algorithmRecommendations.map((a) => [
      `#${a.rank}`,
      a.objectiveName,
      `${a.algorithmName} (${a.family})`,
      a.targetVariable,
      a.expectedBusinessOutcome,
      a.modelStatus,
    ]),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [24, 24, 32], textColor: [212, 175, 55] },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 120;
  y += 22;

  if (y > 660) {
    doc.addPage();
    y = 48;
  }

  doc.setFontSize(13);
  doc.text('4. Statistical Techniques & 24x7 HIGH Business Insights', 40, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    head: [['Category / Technique', 'Finding / Relevance', 'Hospitality Action']],
    body: [
      ...analysis.statisticalTechniques.map((s) => [
        `Stat: ${s.techniqueName}`,
        s.relevanceReason,
        s.expectedInsight,
      ]),
      ...analysis.businessInsights.map((b) => [
        `Insight: ${b.title}`,
        b.finding,
        b.actionFor24x7High,
      ]),
    ],
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [24, 24, 32], textColor: [212, 175, 55] },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 100;
  y += 22;

  if (y > 680) {
    doc.addPage();
    y = 48;
  }

  doc.setFontSize(12);
  doc.text('5. Limitations, Caveats & Final AI Recommendations', 40, y);
  y += 15;
  doc.setFontSize(9);
  const caveatLines = doc.splitTextToSize(
    `Limitations: ${analysis.executiveReport.limitationsAndCaveats}\n\nRecommendations:\n${analysis.executiveReport.finalRecommendations
      .map((r, i) => `${i + 1}. ${r}`)
      .join('\n')}`,
    pageWidth - 80
  );
  doc.text(caveatLines, 40, y);

  const safeName = profile.fileName.replace(/\.[^.]+$/, '');
  doc.save(`24x7_HIGH_AI_Report_${safeName}.pdf`);
}

export function exportOrderInvoicePdf(
  order: OrderRecord,
  items: { name: string; quantity: number; unitPrice: number; taxAmount: number; lineTotal: number }[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(12, 12, 16);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(16);
  doc.text('24x7 HIGH — TAX INVOICE', 28, 32);
  doc.setTextColor(220, 218, 212);
  doc.setFontSize(9);
  doc.text(`Order #${order.orderNumber}  |  ${order.source}  |  Table: ${order.tableNumber || 'Counter'}`, 28, 50);

  doc.setTextColor(30, 30, 35);
  doc.setFontSize(9);
  doc.text(`Guest: ${order.customerName}`, 28, 88);
  doc.text(`Payment: ${order.paymentMethod} (${order.paymentStatus})`, 28, 102);

  autoTable(doc, {
    startY: 118,
    head: [['Item', 'Qty', 'Rate', 'Tax', 'Total']],
    body: items.map((i) => [
      i.name,
      String(i.quantity),
      `INR ${i.unitPrice.toFixed(2)}`,
      `INR ${i.taxAmount.toFixed(2)}`,
      `INR ${i.lineTotal.toFixed(2)}`,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [24, 24, 32], textColor: [212, 175, 55] },
    margin: { left: 28, right: 28 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220) + 18;
  doc.setFontSize(9.5);
  doc.text(`Subtotal: INR ${order.subtotal.toFixed(2)}`, 28, finalY);
  doc.text(`Discount: -INR ${order.discount.toFixed(2)}`, 28, finalY + 14);
  doc.text(`GST & Excise VAT: INR ${order.taxTotal.toFixed(2)}`, 28, finalY + 28);
  doc.setFontSize(11);
  doc.text(`Grand Total: INR ${order.grandTotal.toFixed(2)}`, 28, finalY + 46);

  doc.save(`24x7_HIGH_Invoice_${order.orderNumber}.pdf`);
}
