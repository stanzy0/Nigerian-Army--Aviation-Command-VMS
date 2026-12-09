import { NaacLoader } from '@/components/ui/naac-loader'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PublicRegistrationForm from '@/components/PublicRegistrationForm'

interface PageProps {
  params: Promise<{ token: string }>
}

export default async function RegisterPage({ params }: PageProps) {
  const { token } = await params

  const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/invitations/${token}`, {
    cache: 'no-store',
  })

  if (!res.ok) {
    const error = await res.json()
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-gray-200 bg-white shadow-sm p-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Invalid Invitation</h1>
          <p className="text-gray-600 mb-6">{error.error || 'This invitation link is invalid or has expired.'}</p>
          <Link href="/" className="inline-flex items-center rounded-lg bg-[#0B3D91] px-4 py-2 text-sm font-medium text-white hover:bg-[#4DA6FF] transition-colors">
            Go to Home
          </Link>
        </div>
      </div>
    )
  }

  const { data: invitation } = await res.json()

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-3xl mx-auto px-4 lg:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">Visitor Registration</h1>
          <p className="text-gray-600 mt-2">Complete your registration for your upcoming visit</p>
          <p className="text-sm text-gray-500 mt-1">Armed Forces Command and Staff College · Kaduna, Nigeria</p>
        </div>

        <Suspense fallback={<div className="flex justify-center py-12"><NaacLoader className="h-8 w-8" /></div>}>
          <PublicRegistrationForm invitation={invitation} />
        </Suspense>
      </div>
    </div>
  )
}