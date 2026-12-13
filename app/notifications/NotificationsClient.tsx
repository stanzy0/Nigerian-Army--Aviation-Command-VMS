'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, RefreshCcw, ChevronLeft, ChevronRight } from 'lucide-react'
import type { NotificationFilters } from '@/lib/types/notification'
import NotificationCard from '@/components/notifications/NotificationCard'
import NotificationFiltersComponent from '@/components/notifications/NotificationFilters'
import { useNotifications } from '@/contexts/NotificationContext'
import { resolveNotificationReturnPath } from '@/lib/notifications/navigation'

const ITEMS_PER_PAGE = 20

export default function NotificationsClient() {
  const searchParams = useSearchParams()
  const { notifications, loading, refresh, markAsRead, markAllAsRead, deleteNotification, clearRead } = useNotifications()
  const returnTo = resolveNotificationReturnPath(searchParams.get('returnTo'))
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<NotificationFilters>({
    search: '',
    type: 'all',
    read: 'all',
    dateFrom: '',
    dateTo: '',
    page: 1,
    limit: ITEMS_PER_PAGE,
    sortOrder: 'newest',
  })

  const filtered = useMemo(() => {
    let result = [...notifications]

    if (filters.search) {
      const q = filters.search.toLowerCase()
      result = result.filter(n => n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q))
    }

    if (filters.type !== 'all') {
      result = result.filter(n => n.type === filters.type)
    }

    if (filters.read !== 'all') {
      result = result.filter(n => n.is_read === (filters.read === 'read'))
    }

    if (filters.dateFrom) {
      result = result.filter(n => n.created_at >= filters.dateFrom)
    }

    if (filters.dateTo) {
      result = result.filter(n => n.created_at <= filters.dateTo)
    }

    result.sort((a, b) => {
      const da = new Date(a.created_at).getTime()
      const db = new Date(b.created_at).getTime()
      return filters.sortOrder === 'oldest' ? da - db : db - da
    })

    return result
  }, [notifications, filters])

  const totalPages = Math.max(1, Math.ceil(filtered.length / (filters.limit || ITEMS_PER_PAGE)))
  const paginated = filtered.slice((page - 1) * (filters.limit || ITEMS_PER_PAGE), page * (filters.limit || ITEMS_PER_PAGE))
  const total = filtered.length

  useEffect(() => {
    setPage(1)
  }, [filters.search, filters.type, filters.read, filters.dateFrom, filters.dateTo, filters.sortOrder])

  const handleMarkAsRead = async (id: string) => {
    await markAsRead(id)
  }

  const handleMarkAllAsRead = async () => {
    await markAllAsRead()
  }

  const handleDelete = async (id: string) => {
    await deleteNotification(id)
  }

  const handleClearRead = async () => {
    await clearRead()
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-4 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            href={returnTo}
            replace
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-[#0B3D20] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#124526] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
            <p className="text-sm text-gray-600">View and manage all notifications</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <button
            onClick={refresh}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>
          <button
            onClick={handleMarkAllAsRead}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B3D20] px-4 py-2 text-sm font-medium text-white hover:bg-[#124526] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
          >
            Mark All Read
          </button>
          <button
            onClick={handleClearRead}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
          >
            Clear Read
          </button>
        </div>
      </div>

      <NotificationFiltersComponent filters={filters} onFilterChange={setFilters} />

      {loading ? (
        <div className="flex items-center justify-center p-8">
          <NaacLoader className="h-8 w-8" />
        </div>
      ) : paginated.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm p-8 text-center text-gray-500">
          <p className="text-lg">No notifications found</p>
          <p className="text-sm mt-1">Try adjusting your filters</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {paginated.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                onMarkAsRead={handleMarkAsRead}
                onDelete={handleDelete}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200 pt-4">
              <p className="text-sm text-gray-600">
                Showing {((page - 1) * (filters.limit || ITEMS_PER_PAGE)) + 1} to {Math.min(page * (filters.limit || ITEMS_PER_PAGE), total)} of {total} notifications
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
