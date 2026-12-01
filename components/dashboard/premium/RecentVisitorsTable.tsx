'use client'

import { motion } from 'framer-motion'
import { useState, useRef } from 'react'
import { Users, Clock, UserCheck, LogOut, CheckCircle, XCircle, AlertTriangle, ShieldAlert, Eye, Printer, BadgeCheck, BadgeMinus, FileText } from 'lucide-react'
import { fadeIn, staggerContainer } from '@/lib/animations/variants'

interface RecentVisitor {
  id: string
  full_name: string
  photo_url?: string | null
  status: string
  created_at: string
  purpose?: string
  host_name?: string
  host_department?: string
  pa_commander_comment?: string | null
}

interface RecentVisitorsTableProps {
  visitors: RecentVisitor[]
  onViewProfile?: (id: string) => void
  onPrintBadge?: (id: string) => void
  onApprove?: (id: string, message?: string) => void
  onReject?: (id: string, message?: string) => void
  commanderMessages?: Map<string, string>
  setCommanderMessages?: React.Dispatch<React.SetStateAction<Map<string, string>>>
  isSubmitting?: string | null
  userRole?: string
}

const statusConfig: Record<string, { color: string; bg: string; border: string; text: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending: { color: 'text-[#C8A646]', bg: 'bg-[#C8A646]/10', border: 'border-[#C8A646]/30', text: 'Pending', icon: Clock },
  approved: { color: 'text-[#6B8E23]', bg: 'bg-[#6B8E23]/10', border: 'border-[#6B8E23]/30', text: 'Approved', icon: CheckCircle },
  checked_in: { color: 'text-[#6B8E23]', bg: 'bg-[#6B8E23]/10', border: 'border-[#6B8E23]/30', text: 'Checked In', icon: UserCheck },
  checked_out: { color: 'text-[#9A9F87]', bg: 'bg-[#9A9F87]/10', border: 'border-[#9A9F87]/30', text: 'Checked Out', icon: LogOut },
  completed: { color: 'text-[#6B8E23]', bg: 'bg-[#6B8E23]/10', border: 'border-[#6B8E23]/30', text: 'Completed', icon: CheckCircle },
  cancelled: { color: 'text-[#f87171]', bg: 'bg-[#8B3A3A]/10', border: 'border-[#8B3A3A]/30', text: 'Cancelled', icon: XCircle },
  rejected: { color: 'text-[#f87171]', bg: 'bg-[#8B3A3A]/10', border: 'border-[#8B3A3A]/30', text: 'Rejected', icon: XCircle },
  expired: { color: 'text-[#f87171]', bg: 'bg-[#8B3A3A]/10', border: 'border-[#8B3A3A]/30', text: 'Expired', icon: AlertTriangle },
  overstayed: { color: 'text-[#C8A646]', bg: 'bg-[#C8A646]/10', border: 'border-[#C8A646]/30', text: 'Overstayed', icon: AlertTriangle },
  documents_verified: { color: 'text-[#C8A646]', bg: 'bg-[#C8A646]/10', border: 'border-[#C8A646]/30', text: 'Documents Verified', icon: ShieldAlert },
  badge_issued: { color: 'text-[#6B8E23]', bg: 'bg-[#6B8E23]/10', border: 'border-[#6B8E23]/30', text: 'Badge Issued', icon: Printer },
}

const badgeConfig: Record<string, { text: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  checked_in: { text: 'Active', color: 'text-[#6B8E23]', icon: BadgeCheck },
  badge_issued: { text: 'Issued', color: 'text-[#6B8E23]', icon: BadgeCheck },
  checked_out: { text: 'Returned', color: 'text-[#9A9F87]', icon: BadgeMinus },
  completed: { text: 'Completed', color: 'text-[#6B8E23]', icon: BadgeCheck },
  approved: { text: 'Pending Print', color: 'text-[#C8A646]', icon: Printer },
  documents_verified: { text: 'Pending Print', color: 'text-[#C8A646]', icon: Printer },
  pending: { text: 'Pending', color: 'text-[#C8A646]', icon: Clock },
  rejected: { text: 'N/A', color: 'text-[#f87171]', icon: XCircle },
  cancelled: { text: 'N/A', color: 'text-[#f87171]', icon: XCircle },
  expired: { text: 'Expired', color: 'text-[#f87171]', icon: AlertTriangle },
  overstayed: { text: 'Overstayed', color: 'text-[#C8A646]', icon: AlertTriangle },
  default: { text: '—', color: 'text-[#9A9F87]', icon: Clock },
}

export default function RecentVisitorsTable({
  visitors,
  onViewProfile,
  onPrintBadge,
  onApprove,
  onReject,
  commanderMessages,
  setCommanderMessages,
  userRole,
}: RecentVisitorsTableProps) {
  const [submitting, setSubmitting] = useState<string | null>(null)
  if (visitors.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[20px] border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Recent Visitors</h2>
          <span className="text-xs text-gray-500 font-medium bg-gray-100 px-2.5 py-1 rounded-full">0</span>
        </div>
        <div className="p-8 text-center">
          <Users className="h-12 w-12 mx-auto mb-3 text-[#9A9F87]" />
          <p className="text-sm text-[#F5F5DC]">No recent visitors</p>
          <p className="text-xs text-[#9A9F87] mt-1">Visitor activity will appear here</p>
        </div>
      </motion.div>
    )
  }

   return (
     <motion.div
       initial={{ opacity: 0, y: 20 }}
       animate={{ opacity: 1, y: 0 }}
       className="rounded-[20px] border border-gray-200 bg-white shadow-sm overflow-hidden"
     >
       <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Recent Visitors</h2>
          <p className="text-sm text-gray-500 mt-0.5">Latest visitor activity</p>
        </div>
        <motion.span
          layout
          className="text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full"
        >
          {visitors.length}
        </motion.span>
      </div>

      <div className="overflow-x-auto">
        <motion.table variants={staggerContainer} initial="hidden" animate="visible" className="w-full text-left text-sm">
<thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Visitor</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Host</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Department</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Time</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Badge</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Commander's Message</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
          <tbody className="divide-y divide-gray-50">
            {visitors.map((visitor, index) => {
              const config = statusConfig[visitor.status] || statusConfig.pending
              const StatusIcon = config.icon
              const badge = badgeConfig[visitor.status] || badgeConfig.default
              const BadgeIcon = badge.icon
              const initials = (visitor.full_name || '')
                .split(' ')
                .map(n => (n || '?').charAt(0))
                .join('')
                .toUpperCase()
                .slice(0, 2)

              return (
                <motion.tr
                  key={visitor.id}
                  variants={fadeIn}
                  custom={index}
                  className="hover:bg-gray-50/80 transition-colors"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      {visitor.photo_url ? (
                        <img
                          src={visitor.photo_url}
                          alt={visitor.full_name}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/10 to-primary/20 flex items-center justify-center">
                          <span className="text-xs font-bold text-primary">{initials}</span>
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-gray-900">{visitor.full_name}</p>
                        {visitor.purpose && (
                          <p className="text-xs text-gray-500">{visitor.purpose}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-gray-700">{visitor.host_name || '—'}</p>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-gray-600">{visitor.host_department || '—'}</p>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <Clock className="h-3 w-3" />
                       {new Date(visitor.created_at || new Date().toISOString()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${config.border} ${config.bg} ${config.color}`}>
                      <StatusIcon className="h-3 w-3" />
                      {config.text}
                    </span>
                  </td>
<td className="px-5 py-3">
                      {visitor.pa_commander_comment ? (
                        <div className="max-w-[200px]">
                          <p className="text-xs font-medium text-[#4B5320]">Commander's Liaison Message:</p>
                          <p className="text-xs text-[#9A9F87] truncate max-w-[200px]">{visitor.pa_commander_comment}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-[#9A9F87]">—</span>
                      )}
</td>
                    <td className="px-5 py-3">
                    {userRole === 'PA_TO_COMMANDER' && visitor.status === 'pending' && (
                      <div className="mb-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Commander's Message:
                        </label>
                        <textarea
                          className="w-full h-12 px-2 py-1 text-xs text-gray-700 bg-gray-50 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                          placeholder="Add a message to Reception..."
                          value={commanderMessages?.get(visitor.id) || ''}
                          onChange={(e) => setCommanderMessages?.((prev: Map<string, string>) => new Map(prev).set(visitor.id, e.target.value))}
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-1.5">
                      {onPrintBadge && (
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onPrintBadge(visitor.id)}
                          aria-label={`Print badge for ${visitor.full_name}`}
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50"
                        >
                          <Printer className="h-4 w-4" />
                        </motion.button>
                      )}
                      {onViewProfile && (
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onViewProfile(visitor.id)}
                          aria-label={`View profile of ${visitor.full_name}`}
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50"
                        >
                          <Eye className="h-4 w-4" />
                        </motion.button>
                      )}
                      {visitor.status === 'pending' && onApprove && (
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onApprove(visitor.id, commanderMessages?.get(visitor.id))}
                          disabled={submitting === visitor.id}
                          aria-label={`Approve ${visitor.full_name}`}
                          className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 transition-colors focus:outline-none focus:ring-2 focus:ring-green-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <FileText className="h-4 w-4" />
                        </motion.button>
                      )}
                      {visitor.status === 'pending' && onReject && (
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onReject(visitor.id, commanderMessages?.get(visitor.id))}
                          disabled={submitting === visitor.id}
                          aria-label={`Reject ${visitor.full_name}`}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <XCircle className="h-4 w-4" />
                        </motion.button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              )
            })}
          </tbody>
        </motion.table>
      </div>
    </motion.div>
  )
}
