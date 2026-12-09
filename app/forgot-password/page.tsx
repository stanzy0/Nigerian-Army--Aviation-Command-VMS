'use client'

import { NaacLoader } from '@/components/ui/naac-loader'
import { useState } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import RecoveryPageCard from '@/components/auth/RecoveryPageCard'
import { supabase } from '@/lib/supabase'
import { logAuditAction } from '@/lib/client/audit'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/api/auth/callback`,
      })

      if (resetError) {
        setError(resetError.message)
      } else {
        setSent(true)
        try {
          await logAuditAction(
            'Password Reset Requested',
            'authentication',
            null,
            `Password reset request for ${email}`,
          )
        } catch (auditError) {
          console.error('Failed to record password reset request', auditError)
        }
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <RecoveryPageCard
        icon={CheckCircle2}
        title="Check your email"
        description="If an account exists for this email, a password reset link has been sent."
      >
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-[#D8E8D5] bg-[#F3F8F1] p-4 text-sm leading-6 text-[#315638]"
          >
            Check your inbox for the secure reset link. You can close this page after receiving it.
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0B3D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#176B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A646] focus-visible:ring-offset-2"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </RecoveryPageCard>
    )
  }

  return (
    <RecoveryPageCard
      icon={Mail}
      title="Recover your account"
      description="Enter the email address linked to your account. We’ll send you a secure password reset link."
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
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-[#334B37]">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="h-12 w-full rounded-xl border border-[#D5DED2] bg-[#F8FAF6] px-4 text-base text-[#17251A] placeholder:text-[#788579] transition-colors focus:border-[#0B3D20] focus:outline-none focus:ring-2 focus:ring-[#0B3D20]/15"
            style={{ color: '#17251A', backgroundColor: '#F8FAF6' }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B3D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#176B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A646] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <NaacLoader aria-hidden="true" className="h-4 w-4" />
              Sending reset link...
            </>
          ) : (
            'Send reset link'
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
