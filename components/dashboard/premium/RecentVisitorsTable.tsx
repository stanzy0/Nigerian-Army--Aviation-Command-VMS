'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { motion } from 'framer-motion'
import { Users, Clock, UserCheck, LogIn, LogOut, CheckCircle, XCircle, AlertTriangle, ShieldAlert, Eye, Printer, BadgeCheck, BadgeMinus, FileText, QrCode } from 'lucide-react'
import { NaacStatusButton } from '@/components/ui/naac-status-button'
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
  badge?: { id: string; badge_number: string; badge_status: string } | null
}

interface RecentVisitorsTableProps {
  visitors: RecentVisitor[]
  onViewProfile?: (id: string) => void
  onCheckIn?: (id: string) => void
  onCheckOut?: (id: string) => void
  onGenerateBadge?: (id: string) => void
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
  checked_in: { text: 'Not Issued', color: 'text-[#C8A646]', icon: QrCode },
  badge_issued: { text: 'Issued', color: 'text-[#6B8E23]', icon: BadgeCheck },
  checked_out: { text: 'Not Issued', color: 'text-[#C8A646]', icon: QrCode },
  completed: { text: 'Completed', color: 'text-[#6B8E23]', icon: BadgeCheck },
  approved: { text: 'Not Issued', color: 'text-[#C8A646]', icon: QrCode },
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
  onCheckIn,
  onCheckOut,
  onGenerateBadge,
  onPrintBadge,
  onApprove,
  onReject,
  commanderMessages,
  setCommanderMessages,
  isSubmitting,
  userRole,
}: RecentVisitorsTableProps) {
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
          <p className="text-sm text-gray-600">No recent visitors</p>
          <p className="text-xs text-gray-400 mt-1">Visitor activity will appear here</p>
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
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider">Commander&apos;s Message</th>
                <th className="px-5 py-3 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
          <tbody className="divide-y divide-gray-50">
            {visitors.map((visitor, index) => {
              const config = statusConfig[visitor.status] || statusConfig.pending
              const StatusIcon = config.icon
              const badge = visitor.badge
                ? {
                    text: visitor.badge.badge_status,
                    color: visitor.badge.badge_status === 'Active' ? 'text-[#6B8E23]' : 'text-[#9A9F87]',
                    icon: visitor.badge.badge_status === 'Active' ? BadgeCheck : BadgeMinus,
                  }
                : badgeConfig[visitor.status] || badgeConfig.default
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
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${badge.color}`}>
                      <BadgeIcon className="h-3.5 w-3.5" />
                      {badge.text}
                    </span>
                  </td>
<td className="px-5 py-3">
                      {visitor.pa_commander_comment ? (
                        <div className="max-w-[200px]">
                          <p className="text-xs font-medium text-[#4B5320]">Commander&apos;s Liaison Message:</p>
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
                          Commander&apos;s Message:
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
                      {onCheckIn && visitor.status === 'approved' && (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onCheckIn(visitor.id)}
                          disabled={isSubmitting === visitor.id}
                          aria-label={`Check in ${visitor.full_name}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0B3D20] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#124526] disabled:opacity-50"
                        >
                          {isSubmitting === visitor.id ? <NaacLoader className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />}
                          Check In
                        </motion.button>
                      )}
                      {onCheckOut && visitor.status === 'checked_in' && (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onCheckOut(visitor.id)}
                          disabled={isSubmitting === visitor.id}
                          aria-label={`Check out ${visitor.full_name}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gray-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                        >
                          {isSubmitting === visitor.id ? <NaacLoader className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
                          Check Out
                        </motion.button>
                      )}
                      {onGenerateBadge && !visitor.badge && ['approved', 'checked_in', 'checked_out'].includes(visitor.status) && (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onGenerateBadge(visitor.id)}
                          disabled={isSubmitting === visitor.id}
                          aria-label={`Generate badge for ${visitor.full_name}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
                        >
                          {isSubmitting === visitor.id ? <NaacLoader className="h-3.5 w-3.5" /> : <QrCode className="h-3.5 w-3.5" />}
                          Generate Badge
                        </motion.button>
                      )}
                      {onPrintBadge && visitor.badge && (
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onPrintBadge(visitor.id)}
                          aria-label={`Print badge for ${visitor.full_name}`}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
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
                        <NaacStatusButton
                          variant="accept"
                          onClick={() => onApprove(visitor.id, commanderMessages?.get(visitor.id))}
                          disabled={isSubmitting === visitor.id}
                          aria-label={`Approve ${visitor.full_name}`}
                          className="p-1.5 rounded-lg"
                        >
                          <FileText className="h-4 w-4" />
                        </NaacStatusButton>
                      )}
                      {visitor.status === 'pending' && onReject && (
                        <NaacStatusButton
                          variant="decline"
                          onClick={() => onReject(visitor.id, commanderMessages?.get(visitor.id))}
                          disabled={isSubmitting === visitor.id}
                          aria-label={`Reject ${visitor.full_name}`}
                          className="p-1.5 rounded-lg"
                        >
                          <XCircle className="h-4 w-4" />
                        </NaacStatusButton>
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
