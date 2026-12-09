import { NaacLoader } from '@/components/ui/naac-loader'
import { Suspense } from 'react'
import NotificationsClient from './NotificationsClient'

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center p-8"><NaacLoader className="h-8 w-8" /></div>}>
      <NotificationsClient />
    </Suspense>
  )
}


