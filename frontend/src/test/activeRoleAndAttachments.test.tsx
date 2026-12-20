import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FilesPanel } from '@/features/rfq/components/RfqAttachmentsPanel'
import { resolveEffectiveRole } from '@/features/auth/hooks/useAuth'
import { useAuthStore } from '@/features/auth/store/authStore'
import type { RfqRecord } from '@/features/rfq/types'
import type { RoleName, UserSummary } from '@/types/api'
import { renderWithProviders } from './test-utils'

vi.mock('@tanstack/react-router', async () => {
  const ReactModule = await import('react')
  return {
    createFileRoute: () => () => ({}),
    useNavigate: () => vi.fn(),
    Link: ({ children, to }: { children: React.ReactNode; to?: string }) =>
      ReactModule.createElement('a', { href: to ?? '#' }, children),
  }
})

const multiRoleUser: UserSummary = {
  id: 42,
  fullName: 'Multi Role User',
  officialEmail: 'multi@company.test',
  officialEmailVerified: true,
  personalEmailVerified: false,
  status: 'ACTIVE',
  mustChangePassword: false,
  roles: ['ADMIN', 'REVIEWER'],
}

const sampleRfq = {
  id: '11111111-1111-1111-1111-111111111111',
  sourceRfqId: 'PR-100',
  sourceReference: 'PR-100',
  customerName: 'Acme Corp',
  customerCompany: 'Acme Corp',
  buyerName: '',
  buyerEmail: '',
  requestTitle: 'Test RFQ',
  dueAt: '',
  dueTimeZone: 'Asia/Kolkata',
  requestedDeliveryDate: '',
  shipToText: '',
  sourceSystem: 'SAP',
  sourceFileName: '',
  status: 'QUOTATION_IN_PROGRESS',
  customerDecision: 'PENDING',
  quotationManagerCanAssignReviewer: false,
  version: 1,
  rejectionCount: 0,
  currentQuotationVersion: 0,
  lineItemCount: 0,
  quotationVersions: [],
  assignments: [],
  lineItems: [],
  quoteDraft: {
    currency: 'USD',
    freight: 0,
    otherCharges: 0,
    discount: 0,
    taxAmount: 0,
    items: [],
    deliveryTimeline: '',
    warranty: '',
    notes: '',
  },
  events: [],
  createdAt: new Date().toISOString(),
} as unknown as RfqRecord

describe('Active role scoping and attachment upload validation', () => {
  afterEach(() => {
    act(() => useAuthStore.getState().clearSession())
  })

  it('prefers session activeRole over full user.roles list', () => {
    expect(resolveEffectiveRole(multiRoleUser, 'REVIEWER')).toBe('REVIEWER')
    act(() => useAuthStore.getState().setSession('token', 900, multiRoleUser, 'REVIEWER'))
    expect(useAuthStore.getState().activeRole).toBe('REVIEWER')
    const hasAdmin = (role: RoleName) => {
      const state = useAuthStore.getState()
      return state.activeRole ? state.activeRole === role : (state.user?.roles.includes(role) ?? false)
    }
    expect(hasAdmin('ADMIN')).toBe(false)
    expect(hasAdmin('REVIEWER')).toBe(true)
  })

  it('limits attachment categories to QUOTATION_SUPPORT for an assigned quotation manager and rejects .webp', async () => {
    const { container } = renderWithProviders(
      <FilesPanel
        rfq={sampleRfq}
        demo={false}
        canUpload
        isAdmin={false}
        isAssignedManager
        isAssignedReviewer={false}
        attachments={[]}
        loading={false}
        demoFiles={[]}
        setDemoFiles={vi.fn()}
        saving={false}
        setSaving={vi.fn()}
      />,
    )

    const select = screen.getByLabelText<HTMLSelectElement>('Attachment category')
    expect(select.value).toBe('QUOTATION_SUPPORT')
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['QUOTATION_SUPPORT'])

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    const webpFile = new File(['img'], 'photo.webp', { type: 'image/webp' })
    fireEvent.change(fileInput, { target: { files: [webpFile] } })

    expect(
      await screen.findByText(/Use PDF, PNG\/JPG image, Word, Excel, CSV, or text/i),
    ).toBeInTheDocument()
  })
})
