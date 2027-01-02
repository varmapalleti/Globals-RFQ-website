import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { downloadAttachment, getAttachments } from '@/features/rfq/api/rfqApi'
import { normalizeError, unexpectedErrorMessage } from '@/lib/errors'

export const Route = createFileRoute('/_authenticated/rfqs/$rfqId_/attachments/$attachmentId')({
  component: AttachmentPage,
})

/** Target of the attachment links in PDF and Excel exports. */
function AttachmentPage() {
  const { rfqId, attachmentId } = Route.useParams()
  return (
    <AppShell>
      <AttachmentView key={attachmentId} rfqId={rfqId} attachmentId={attachmentId} />
    </AppShell>
  )
}

export function AttachmentView({ rfqId, attachmentId }: { rfqId: string; attachmentId: string }) {
  const listQuery = useQuery({
    queryKey: ['rfqs', rfqId, 'attachments'],
    queryFn: () => getAttachments(rfqId),
  })
  const attachment = listQuery.data?.find((row) => row.id === attachmentId)
  const isClean = attachment?.scanState === 'CLEAN'
  const fileQuery = useQuery({
    queryKey: ['rfqs', rfqId, 'attachments', attachmentId, 'content'],
    queryFn: () => downloadAttachment(rfqId, attachmentId),
    enabled: isClean,
    gcTime: 0,
    staleTime: Infinity,
  })

  const mediaType = attachment?.mediaType ?? ''
  const [url, setUrl] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!fileQuery.data) return
    const objectUrl = URL.createObjectURL(new Blob([fileQuery.data], { type: mediaType }))
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [fileQuery.data, mediaType])

  const error = listQuery.error ?? fileQuery.error
  let message: string | null = null
  if (error) message = unexpectedErrorMessage(normalizeError(error))
  else if (listQuery.isLoading) message = 'Loading attachment…'
  else if (!attachment) message = 'This attachment does not exist.'
  else if (!isClean)
    message =
      attachment.scanState === 'INFECTED'
        ? 'This file was blocked by the security scanner.'
        : 'This file is still being scanned. Try again in a few minutes.'
  else if (!url) message = 'Loading attachment…'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="sm" variant="ghost">
            <Link to="/rfqs/$rfqId" params={{ rfqId }}>
              <ArrowLeft className="size-4" />
              Open RFQ
            </Link>
          </Button>
          <h1 className="truncate text-lg font-bold text-brand-900">
            {attachment?.fileName ?? 'RFQ attachment'}
          </h1>
        </div>
        {url && attachment && (
          <Button asChild size="sm">
            <a href={url} download={attachment.fileName}>
              <Download className="size-4" />
              Download
            </a>
          </Button>
        )}
      </div>
      <div className="rounded-xl border border-brand-100 bg-white p-4">
        {message ? (
          <p className="py-16 text-center text-sm text-slate-500" role={error ? 'alert' : 'status'}>
            {message}
          </p>
        ) : url && mediaType.startsWith('image/') ? (
          <img className="mx-auto max-w-full object-contain" src={url} alt={attachment?.fileName} />
        ) : url && mediaType === 'application/pdf' ? (
          <iframe className="h-[78vh] w-full" src={url} title={attachment?.fileName} />
        ) : (
          <p className="flex flex-col items-center gap-3 py-16 text-sm text-slate-500">
            <FileText className="size-8 text-brand-900/40" />
            Use Download to open this file.
          </p>
        )}
      </div>
    </div>
  )
}
