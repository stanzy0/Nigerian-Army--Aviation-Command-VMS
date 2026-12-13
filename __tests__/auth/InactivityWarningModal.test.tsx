import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBranding } from '@/hooks/useBranding'
import { InactivityWarningModal } from '@/components/auth/InactivityWarningModal'

vi.mock('@/hooks/useBranding', () => ({
  useBranding: vi.fn(),
}))

const mockUseBranding = vi.mocked(useBranding)

function brandingWithBackground(loginBackgroundUrl: string | null) {
  return {
    branding: {
      logo_url: null,
      login_background_url: loginBackgroundUrl,
      badge_template_url: null,
      signature_url: null,
      stamp_url: null,
      primary_color: '#0B3D20',
      secondary_color: '#176B35',
      accent_color: '#F59E0B',
      badge_header_text: 'VISITOR',
      badge_footer_text: null,
      college_name: 'Nigerian Army Aviation Command',
    },
    loading: false,
    refresh: vi.fn(),
  }
}

describe('InactivityWarningModal background', () => {
  beforeEach(() => {
    mockUseBranding.mockReturnValue(brandingWithBackground('https://example.test/current-background.jpg'))
  })

  it('uses the configured login background', () => {
    render(<InactivityWarningModal visible onStayLoggedIn={vi.fn()} secondsRemaining={120} />)

    const background = screen.getByRole('alertdialog').querySelector<HTMLElement>('[style]')
    expect(background?.style.backgroundImage).toContain('https://example.test/current-background.jpg')
  })

  it('uses the current local background when no custom image is configured', () => {
    mockUseBranding.mockReturnValue(brandingWithBackground(null))
    render(<InactivityWarningModal visible onStayLoggedIn={vi.fn()} secondsRemaining={120} />)

    const background = screen.getByRole('alertdialog').querySelector<HTMLElement>('[style]')
    expect(background?.style.backgroundImage).toContain('/images/naac-login.jpg')
  })
})
