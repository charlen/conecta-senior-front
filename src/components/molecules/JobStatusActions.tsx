import { useState } from 'react'
import { Button } from '../atoms/Button'
import { ConfirmModal } from './ConfirmModal'
import type { JobStatus } from '../../types/companyJob'
import { statusActions, type JobStatusAction } from '../../utils/jobStatus'

type Props = {
  status: JobStatus
  jobTitle: string
  /** Applies the change; rejects with an Error whose message is shown to the person. */
  onChange: (to: JobStatus, action: JobStatusAction) => Promise<void>
  /** "row" for table cells, "grid" for full-width mobile buttons */
  layout?: 'row' | 'grid'
}

/** Pausar / Encerrar / Retomar / Reabrir buttons, each one asking for confirmation. */
export function JobStatusActions({ status, jobTitle, onChange, layout = 'row' }: Props) {
  const [pending, setPending] = useState<JobStatusAction | null>(null)
  const [busy, setBusy] = useState(false)
  const actions = statusActions(status)

  const confirm = async () => {
    if (!pending) return
    const action = pending
    setPending(null)
    setBusy(true)
    try {
      await onChange(action.to, action)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className={layout === 'grid' ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
        {actions.map(a => (
          <Button
            key={a.label}
            type="button"
            size="md"
            variant="secondary"
            disabled={busy}
            onClick={() => setPending(a)}
            aria-label={`${a.label} a vaga ${jobTitle}`}
            className={`${layout === 'grid' ? 'w-full' : ''} ${a.tone === 'danger' ? 'text-red-800 border-red-300 hover:bg-red-50' : ''}`}
          >
            {busy ? 'Salvando…' : a.label}
          </Button>
        ))}
      </div>
      <ConfirmModal
        open={pending !== null}
        title={pending?.title ?? ''}
        message={pending ? `“${jobTitle}”: ${pending.message}` : ''}
        confirmLabel={pending?.confirmLabel}
        cancelLabel="Agora não"
        tone={pending?.tone}
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      />
    </>
  )
}
