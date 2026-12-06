import { beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadReportPdf, formatReportPeriod } from '@/lib/utils/report-pdf'

const { autoTableMock, docMock } = vi.hoisted(() => ({
  autoTableMock: vi.fn(),
  docMock: {
    internal: {
      pageSize: {
        getWidth: vi.fn(() => 210),
        getHeight: vi.fn(() => 297),
      },
    },
    setProperties: vi.fn(),
    setFontSize: vi.fn(),
    text: vi.fn(),
    addPage: vi.fn(),
    getNumberOfPages: vi.fn(() => 1),
    setPage: vi.fn(),
    save: vi.fn(),
  },
}))

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => docMock),
}))

vi.mock('jspdf-autotable', () => ({
  default: autoTableMock,
}))

describe('report PDF export', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    docMock.getNumberOfPages.mockReturnValue(1)
  })

  it('creates a PDF with the summary and report rows', () => {
    downloadReportPdf({
      title: 'Visitor Reports',
      filename: 'visitor-report-7days',
      period: 'Last 7 Days',
      summary: [['Total Visitors', 12]],
      tableTitle: 'Recent Visitors',
      columns: ['Visitor', 'Status'],
      rows: [['Alex Visitor', 'checked in']],
    })

    expect(docMock.setProperties).toHaveBeenCalledWith({ title: 'Visitor Reports' })
    expect(autoTableMock).toHaveBeenCalledTimes(2)
    expect(autoTableMock).toHaveBeenNthCalledWith(2, docMock, expect.objectContaining({
      head: [['Visitor', 'Status']],
      body: [['Alex Visitor', 'checked in']],
    }))
    expect(docMock.save).toHaveBeenCalledWith(expect.stringMatching(/^visitor-report-7days-\d{4}-\d{2}-\d{2}\.pdf$/))
  })

  it('formats standard and custom report periods', () => {
    expect(formatReportPeriod('30days', '', '')).toBe('Last 30 Days')
    expect(formatReportPeriod('custom', '2026-12-01', '2026-12-06')).toBe('2026-12-01 to 2026-12-06')
  })
})
