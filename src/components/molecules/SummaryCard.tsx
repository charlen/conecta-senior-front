import type { ReactNode } from 'react'
import { Button } from '../atoms/Button'
import { IconAlertCircle, IconCheckCircle, IconChevronDown } from '../atoms/icons'

type SummaryCardProps = {
  id: string
  title: string
  /** id of the <section>, target of the "Neste perfil" index links */
  anchor?: string
  /** Red border (and red chip) when a required item in this card is missing */
  missing?: boolean
  optional?: boolean
  /** Status chip (Completo / Falta preencher); without it only `missing` shows a chip */
  complete?: boolean
  /** Collapsible card: with `onToggle` the title becomes a disclosure button */
  open?: boolean
  onToggle?: () => void
  onEdit?: () => void
  editLabel?: string
  children: ReactNode
}

/** "Completo" / "Falta preencher" chip shared by the summary cards and the "Neste perfil" index. */
export function SectionStatusChip({ complete, optional }: { complete: boolean; optional?: boolean }) {
  if (complete) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-4 py-1 text-lg font-semibold text-green-800">
        <IconCheckCircle size={20} /> Completo
      </span>
    )
  }
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 rounded-full px-4 py-1 text-lg font-semibold ${optional ? 'bg-amber-50 text-amber-900' : 'bg-red-50 text-red-800'}`}>
      <IconAlertCircle size={20} /> Falta preencher{optional && <span className="font-normal">(opcional)</span>}
    </span>
  )
}

/** Read-only summary block with a single "Alterar" action (GOV.UK "check answers" pattern). */
export function SummaryCard({ id, title, anchor, missing, optional, complete, open = true, onToggle, onEdit, editLabel = 'Alterar', children }: SummaryCardProps) {
  const bodyId = `${id}-conteudo`
  const collapsible = Boolean(onToggle)
  return (
    <section
      id={anchor}
      aria-labelledby={id}
      className={`scroll-mt-6 rounded-3xl border-2 bg-white p-6 md:p-8 ${open ? 'space-y-5' : ''} ${missing ? 'border-red-300' : 'border-slate-200'}`}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <h2 id={id} className="text-2xl md:text-3xl font-bold text-slate-900">
            {collapsible ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={onToggle}
                className="-mx-2 flex min-h-[56px] items-center gap-3 rounded-xl px-2 text-left hover:text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-primary">
                  <IconChevronDown size={28} className={open ? 'rotate-180' : ''} />
                </span>
                {title}
              </button>
            ) : title}
          </h2>
          {complete !== undefined ? (
            <div className="flex flex-wrap items-center gap-3">
              <SectionStatusChip complete={complete} optional={optional} />
              {collapsible && !open && <span className="text-lg text-slate-600">Toque no título para ver</span>}
            </div>
          ) : (
            <>
              {missing && (
                <p className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-1 text-lg font-semibold text-red-800">
                  <span aria-hidden="true">●</span> Falta preencher
                </p>
              )}
              {optional && !missing && <p className="text-lg text-slate-500">Opcional</p>}
            </>
          )}
        </div>
        {onEdit && (
          <Button type="button" variant="secondary" onClick={onEdit} aria-label={`${editLabel}: ${title}`}>
            {editLabel}
          </Button>
        )}
      </div>
      <div id={bodyId} hidden={!open} className="text-xl text-slate-800">{children}</div>
    </section>
  )
}

/** Label/value pair used inside summary cards. */
export function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="grid gap-1 py-2 md:grid-cols-[220px_1fr] md:gap-6 border-b border-slate-100 last:border-0">
      <dt className="font-semibold text-slate-600">{label}</dt>
      <dd className={value ? 'text-slate-900' : 'text-slate-400 italic'}>{value || 'Não informado'}</dd>
    </div>
  )
}
