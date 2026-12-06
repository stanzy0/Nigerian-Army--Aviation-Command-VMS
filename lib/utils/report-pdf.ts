import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

interface ReportPdfOptions {
  title: string
  filename: string
  period: string
  summary: Array<[string, string | number]>
  tableTitle: string
  columns: string[]
  rows: Array<Array<string | number>>
}

const dateRangeLabels: Record<string, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7days': 'Last 7 Days',
  '30days': 'Last 30 Days',
  '90days': 'Last 90 Days',
  thisMonth: 'This Month',
  lastMonth: 'Last Month',
  thisYear: 'This Year',
}

export function formatReportPeriod(dateRange: string, from: string, to: string) {
  if (dateRange === 'custom') {
    return from && to ? `${from} to ${to}` : 'Custom range'
  }

  return dateRangeLabels[dateRange] || dateRange
}

export function downloadReportPdf({
  title,
  filename,
  period,
  summary,
  tableTitle,
  columns,
  rows,
}: ReportPdfOptions) {
  const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' })
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setProperties({ title })
  doc.setFontSize(18)
  doc.text(title, 14, 20)
  doc.setFontSize(10)
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28)
  doc.text(`Period: ${period}`, 14, 35)

  autoTable(doc, {
    startY: 42,
    head: [['Metric', 'Value']],
    body: [...summary, ['Records in detail table', rows.length]],
    theme: 'grid',
    headStyles: { fillColor: [11, 61, 32] },
    styles: { fontSize: 9, cellPadding: 2 },
  })

  let detailStartY = 54 + (summary.length + 1) * 8
  if (detailStartY > doc.internal.pageSize.getHeight() - 35) {
    doc.addPage()
    detailStartY = 20
  }

  doc.setFontSize(12)
  doc.text(tableTitle, 14, detailStartY)
  autoTable(doc, {
    startY: detailStartY + 5,
    head: [columns],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [11, 61, 32] },
    styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
  })

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFontSize(8)
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - 14, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  }

  const safeFilename = filename.replace(/[^a-z0-9-]/gi, '-')
  doc.save(`${safeFilename}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
