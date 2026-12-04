'use client'

import { formatVisitDuration } from '@/lib/utils/visitor-duration'

interface Step7Props {
  visitorType?: string
  full_name?: string
  phone?: string
  email?: string
  is_pre_arranged?: boolean | null
  visitor_address?: string
  nationality?: string
  gender?: string
  emergency_contact?: string
  emergency_relationship?: string
  host_employee_id?: string
  host_department?: string | null
  office_location?: string | null
  purpose?: string
  custom_purpose?: string
  expected_duration?: number
  photo_url?: string | null
}

export default function Step7Review({
  visitorType = '',
  full_name = '',
  phone = '',
  email = '',
  is_pre_arranged = null,
  visitor_address = '',
  nationality = '',
  gender = '',
  emergency_contact = '',
  emergency_relationship = '',
  host_employee_id = '',
  host_department = '',
  office_location = '',
  purpose = '',
  custom_purpose = '',
  expected_duration = 0,
  photo_url = null,
}: Step7Props) {
  const displayPurpose = purpose === 'Other' && custom_purpose ? custom_purpose : purpose
  const emergencyDetails = emergency_contact
    ? `${emergency_contact}${emergency_relationship ? ` (${emergency_relationship})` : ''}`
    : '—'
  return (
    <div className="space-y-4 text-gray-900">
      <h3 className="text-lg font-medium text-gray-900">Review & Confirmation</h3>
      <div className="rounded-lg border border-gray-200 p-4 space-y-2 text-sm text-gray-900">
        <p className="text-gray-900"><strong className="text-gray-700">Type:</strong> <span className="text-gray-900">{visitorType}</span></p>
        {photo_url && (
          <div className="text-gray-900">
            <strong className="text-gray-700">Photo:</strong>
            <div className="mt-2">
              <img src={photo_url} alt={full_name} className="h-24 w-24 rounded-full object-cover border border-gray-200" />
            </div>
          </div>
        )}
        <p className="text-gray-900"><strong className="text-gray-700">Name:</strong> <span className="text-gray-900">{full_name}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Email:</strong> <span className="text-gray-900">{email}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Phone:</strong> <span className="text-gray-900">{phone}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Pre-arranged Visit:</strong> <span className="text-gray-900">{is_pre_arranged === true ? 'Yes' : is_pre_arranged === false ? 'No' : '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Address:</strong> <span className="text-gray-900">{visitor_address || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Nationality:</strong> <span className="text-gray-900">{nationality || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Gender:</strong> <span className="text-gray-900">{gender || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Host:</strong> <span className="text-gray-900">{host_employee_id || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Host Department:</strong> <span className="text-gray-900">{host_department || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Office Location:</strong> <span className="text-gray-900">{office_location || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Purpose:</strong> <span className="text-gray-900">{displayPurpose || '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Duration:</strong> <span className="text-gray-900">{expected_duration ? formatVisitDuration(expected_duration) : '—'}</span></p>
        <p className="text-gray-900"><strong className="text-gray-700">Emergency Contact:</strong> <span className="text-gray-900">{emergencyDetails}</span></p>
      </div>
    </div>
  )
}
