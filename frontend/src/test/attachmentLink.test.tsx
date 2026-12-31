import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearReturnPath, getReturnPath, rememberReturnPath } from '@/lib/returnPath'
import { AttachmentView } from '@/routes/_authenticated.rfqs.$rfqId_.attachments.$attachmentId'
import { server } from './mocks/server'
import { renderWithProviders } from './test-utils'

vi.mock('@tanstack/react-router', async () => {
  const ReactModule = await import('react')
  return {
    createFileRoute: () => () => ({}),
    useNavigate: () => vi.fn(),
    Link: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement('a', { href: '#' }, children),
  }
})

describe('login return path', () => {
  beforeEach(() => clearReturnPath())

  it('returns to the opened page after login', () => {
    expect(getReturnPath()).toBe('/dashboard')
    rememberReturnPath('/rfqs/a/attachments/b')
    expect(getReturnPath()).toBe('/rfqs/a/attachments/b')
    clearReturnPath()
    expect(getReturnPath()).toBe('/dashboard')
  })

  it('never leaves this site', () => {
    for (const path of ['//evil.example', '/\\evil.example', 'https://evil.example']) {
      rememberReturnPath(path)
      expect(getReturnPath()).toBe('/dashboard')
    }
  })
})

describe('attachment link page', () => {
  function mockAttachment(scanState: string) {
    server.use(
      http.get('*/api/rfqs/r1/attachments', () =>
        HttpResponse.json({
          success: true,
          data: [{ id: 'a1', fileName: 'part.png', mediaType: 'image/png', scanState }],
        }),
      ),
      http.get('*/api/rfqs/r1/attachments/a1/download', () => HttpResponse.text('image')),
    )
  }

  it('shows a clean image with a download button', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
    mockAttachment('CLEAN')
    renderWithProviders(<AttachmentView rfqId="r1" attachmentId="a1" />)
    expect(await screen.findByAltText('part.png')).toHaveAttribute('src', 'blob:test')
    expect(screen.getByText('Download').closest('a')).toHaveAttribute('download', 'part.png')
  })

  it('does not open a file before its scan is finished', async () => {
    mockAttachment('PENDING_SCAN')
    renderWithProviders(<AttachmentView rfqId="r1" attachmentId="a1" />)
    await waitFor(() => expect(screen.getByText(/still being scanned/)).toBeInTheDocument())
    expect(screen.queryByText('Download')).not.toBeInTheDocument()
  })
})
