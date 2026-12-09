'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react'
import RecoveryPageCard from '@/components/auth/RecoveryPageCard'
import { supabase } from '@/lib/supabase'
import { logAuditAction } from '@/lib/client/audit'

function isValidPassword(password: string): { valid: boolean; error?: string } {
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters' }
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one uppercase letter' }
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one lowercase letter' }
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one number' }
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one special character' }
  }
  return { valid: true }
}

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        const hash = window.location.hash.substring(1)
        const params = new URLSearchParams(hash)
        const accessToken = params.get('access_token')
        if (!accessToken) {
          window.location.href = '/forgot-password'
        }
      }
    }

    checkUser()
  }, [])

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (newPassword !== confirmPassword) {
        setError('Passwords do not match')
        return
      }

      const passwordValidation = isValidPassword(newPassword)
      if (!passwordValidation.valid) {
        setError(passwordValidation.error || 'Invalid password')
        return
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) {
        setError(updateError.message)
        return
      }

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        await logAuditAction(
          'Password Reset Completed',
          'user',
          user?.id || null,
          `Password reset completed for ${user?.email || 'unknown'}`,
        )
      } catch (auditError) {
        console.error('Failed to record password reset completion', auditError)
      }

      setSuccess(true)
      window.setTimeout(() => {
        window.location.href = '/login'
      }, 3000)
    } catch {
      setError('Unable to update your password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <RecoveryPageCard
        icon={CheckCircle2}
        title="Password updated"
        description="Your password has been changed successfully."
      >
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-[#D8E8D5] bg-[#F3F8F1] p-4 text-sm leading-6 text-[#315638]"
          >
            Redirecting you to sign in...
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0B3D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#176B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A646] focus-visible:ring-offset-2"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Sign in now
          </Link>
        </div>
      </RecoveryPageCard>
    )
  }

  return (
    <RecoveryPageCard
      icon={Lock}
      title="Create a new password"
      description="Choose a strong password to secure your account."
    >
      <form onSubmit={handleReset} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-[#F2CACA] bg-[#FFF5F5] p-4 text-sm text-[#8F2929]"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <div>
          <label htmlFor="newPassword" className="mb-2 block text-sm font-semibold text-[#334B37]">
            New password
          </label>
          <div className="relative">
            <input
              id="newPassword"
              name="newPassword"
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Enter your new password"
              aria-invalid={Boolean(error)}
              aria-describedby="password-requirements"
              className="h-12 w-full rounded-xl border border-[#D5DED2] bg-[#F8FAF6] px-4 pr-12 text-base text-[#17251A] placeholder:text-[#788579] transition-colors focus:border-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/15"
              style={{ color: '#17251A', backgroundColor: '#F8FAF6' }}
            />
            <button
              type="button"
              onClick={() => setShowNew((visible) => !visible)}
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
              aria-pressed={showNew}
              className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#536657] transition-colors hover:text-[#0B3D20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B3D20]"
            >
              {showNew ? (
                <EyeOff aria-hidden="true" className="h-5 w-5" />
              ) : (
                <Eye aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
          </div>
          <p id="password-requirements" className="mt-2 text-xs leading-5 text-[#64715F]">
            Use at least 8 characters with uppercase and lowercase letters, a number, and a special character.
          </p>
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-[#334B37]">
            Confirm new password
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Enter your new password again"
              aria-invalid={Boolean(error)}
              className="h-12 w-full rounded-xl border border-[#D5DED2] bg-[#F8FAF6] px-4 pr-12 text-base text-[#17251A] placeholder:text-[#788579] transition-colors focus:border-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/15"
              style={{ color: '#17251A', backgroundColor: '#F8FAF6' }}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((visible) => !visible)}
              aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
              aria-pressed={showConfirm}
              className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#536657] transition-colors hover:text-[#0B3D20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B3D20]"
            >
              {showConfirm ? (
                <EyeOff aria-hidden="true" className="h-5 w-5" />
              ) : (
                <Eye aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B3D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#176B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A646] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <NaacLoader aria-hidden="true" className="h-4 w-4" />
              Updating password...
            </>
          ) : (
            'Update password'
          )}
        </button>

        <Link
          href="/login"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D5DED2] px-4 py-3 text-sm font-medium text-[#315638] transition-colors hover:bg-[#F3F8F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D20] focus-visible:ring-offset-2"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to sign in
        </Link>
      </form>
    </RecoveryPageCard>
  )
}
