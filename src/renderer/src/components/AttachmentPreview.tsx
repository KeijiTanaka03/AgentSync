import { useEffect, useState } from 'react'
import type { AttachmentMediaType, FileAttachment } from '../../../shared/types'
import { errorMessage } from '../errors'
import { Modal } from './Modal'

/** An attached image or PDF, shown in the app as the Claude chat does. */
export function AttachmentPreview({
  file,
  read,
  onReveal,
  onClose,
}: {
  file: FileAttachment
  read(): Promise<{ bytes: Uint8Array; mediaType: AttachmentMediaType }>
  onReveal(): void
  onClose(): void
}) {
  const [shown, setShown] = useState<{ url: string; pdf: boolean } | { error: string } | null>(null)

  useEffect(() => {
    let url: string | null = null
    let closed = false
    read().then(
      ({ bytes, mediaType }) => {
        if (closed) return
        url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mediaType }))
        setShown({ url, pdf: mediaType === 'application/pdf' })
      },
      (error: unknown) => !closed && setShown({ error: errorMessage(error) }),
    )
    return () => {
      closed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [read])

  return (
    <Modal
      title={file.name}
      wide
      onClose={onClose}
      actions={<button type="button" className="modal-action" onClick={onReveal}>Finder で表示</button>}
    >
      {shown === null && <p className="attachment-preview-status">読み込み中…</p>}
      {shown && 'error' in shown && <p className="attachment-preview-status error" role="alert">{shown.error}</p>}
      {shown && 'url' in shown && (shown.pdf
        ? <iframe className="attachment-preview-pdf" src={shown.url} title={file.name} />
        : <img className="attachment-preview-image" src={shown.url} alt={file.name} />)}
    </Modal>
  )
}
