import { formatVisitDuration, VISIT_DURATION_OPTIONS } from '@/lib/utils/visitor-duration'

interface ExpectedDurationSelectProps {
  value: number
  onChange: (minutes: number) => void
  error?: string | null
  touched?: boolean
  onBlur?: () => void
}

export default function ExpectedDurationSelect({
  value,
  onChange,
  error,
  touched = false,
  onBlur,
}: ExpectedDurationSelectProps) {
  const hasError = touched && Boolean(error)

  return (
    <div>
      <label htmlFor="expected_duration" className="block text-sm font-medium text-gray-700 mb-1">
        Expected Duration *
      </label>
      <select
        id="expected_duration"
        value={value || ''}
        onChange={(event) => onChange(Number(event.target.value))}
        onBlur={onBlur}
        required
        aria-invalid={hasError}
        aria-describedby={hasError ? 'expected_duration_error' : undefined}
        className={`${hasError ? 'border-red-500 text-red-600' : 'border-gray-300'} w-full rounded-lg border px-3 py-2`}
      >
        <option value="" disabled>Select duration</option>
        {VISIT_DURATION_OPTIONS.map((minutes) => (
          <option key={minutes} value={minutes}>
            {formatVisitDuration(minutes)}
          </option>
        ))}
      </select>
      {hasError && (
        <p id="expected_duration_error" className="text-sm text-red-600 mt-1">
          {error}
        </p>
      )}
    </div>
  )
}
