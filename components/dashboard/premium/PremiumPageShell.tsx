'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/lib/auth-client'
import PremiumHeader from '@/components/dashboard/premium/PremiumHeader'
import PremiumSidebar from '@/components/dashboard/premium/PremiumSidebar'

interface PremiumPageShellProps {
  userRole: UserRole
  userEmail: string
  userName: string
  currentPath: string
  title: string
  subtitle: string
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  showSearch?: boolean
  showSearchOnMobile?: boolean
  children: React.ReactNode
}

export default function PremiumPageShell({
  userRole,
  userEmail,
  userName,
  currentPath,
  title,
  subtitle,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  showSearch = true,
  showSearchOnMobile = true,
  children,
}: PremiumPageShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <div className="flex min-h-screen bg-dashboard-bg lg:h-screen">
      <PremiumSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userRole={userRole}
        userEmail={userEmail}
        userName={userName}
        onLogout={async () => {
          await supabase.auth.signOut()
          window.location.href = '/login'
        }}
        currentPath={currentPath}
        brandSubtitle="Administration"
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <PremiumHeader
          userName={userName}
          userRole={userRole}
          filters={{ range: 'today' }}
          onFilterChange={() => {}}
          onExport={() => {}}
          exporting={false}
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          title={title}
          subtitle={subtitle}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          searchPlaceholder={searchPlaceholder}
          showSearch={showSearch}
          showSearchOnMobile={showSearchOnMobile}
          showExport={false}
          showSettings={false}
          showFilter={false}
        />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
