import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../atoms/Button'

/**
 * "Ordem das experiências" suggestion (Titan CS-0968, campo `experiences_order`): the value is
 * one experience per line ("Cargo — Empresa (2016 a 2020)"). Only the order may change.
 */
export const EXPERIENCE_ORDER_FIELD = 'experiences_order'

export const orderLines = (value: string) => value.split('\n').map(l => l.trim()).filter(Boolean)

type ListProps = {
  lines: string[]
  /** Order before the change: items that moved up are marked "subiu" */
  before?: string[]
}

/** Numbered list of experiences (ANTES / DEPOIS). */
export function OrderList({ lines, before }: ListProps) {
  return (
    <ol className="mt-2 space-y-2">
      {lines.map((l, i) => {
        const was = before ? before.indexOf(l) : -1
        const up = before && was > i
        return (
          <li key={`${l}-${i}`} className="flex gap-3 text-xl leading-relaxed text-slate-900">
            <span aria-hidden="true" className="font-bold text-slate-700">{i + 1}.</span>
            <span>
              {l}
              {up && <span className="ml-2 inline-block rounded-full bg-green-100 px-2 text-base font-semibold text-green-900">subiu</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

type EditorProps = {
  initial: string[]
  busy: boolean
  onSave: (lines: string[]) => void
  onCancel: () => void
}

/** Reorders the experiences with "Subir" / "Descer" (no typing, nothing can be removed). */
export function OrderEditor({ initial, busy, onSave, onCancel }: EditorProps) {
  const [lines, setLines] = useState(initial)
  const [announce, setAnnounce] = useState('')
  const uid = useId()
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const move = (from: number, to: number, dir: 'subir' | 'descer') => {
    if (to < 0 || to >= lines.length) return
    const next = [...lines]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setLines(next)
    setAnnounce(`${item} agora é a ${to + 1}ª de ${next.length}.`)
    // keep the focus on the moved item (same button, or the other one at the ends, now disabled)
    const atEnd = dir === 'subir' ? to === 0 : to === next.length - 1
    focusNext.current = `${to}-${atEnd ? (dir === 'subir' ? 'descer' : 'subir') : dir}`
  }

  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    if (focusNext.current) refs.current[focusNext.current]?.focus()
    focusNext.current = null
  }, [lines])

  return (
    <div className="mt-6">
      <p id={`${uid}-ajuda`} className="text-xl font-bold text-slate-900">Mude a ordem como preferir</p>
      <p className="mt-1 text-lg text-slate-700">Use Subir e Descer. Nenhuma experiência sai do seu currículo.</p>
      <ol aria-describedby={`${uid}-ajuda`} className="mt-3 space-y-3">
        {lines.map((l, i) => (
          <li key={`${i}-${l}`} className="rounded-2xl border-2 border-slate-300 bg-white p-4">
            <p className="text-xl leading-relaxed text-slate-900"><span className="font-bold">{i + 1}.</span> {l}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button
                ref={el => { refs.current[`${i}-subir`] = el }}
                variant="secondary"
                disabled={i === 0 || busy}
                aria-label={`Subir: ${l}`}
                onClick={() => move(i, i - 1, 'subir')}
              >
                <span aria-hidden="true">↑ </span>Subir
              </Button>
              <Button
                ref={el => { refs.current[`${i}-descer`] = el }}
                variant="secondary"
                disabled={i === lines.length - 1 || busy}
                aria-label={`Descer: ${l}`}
                onClick={() => move(i, i + 1, 'descer')}
              >
                <span aria-hidden="true">↓ </span>Descer
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      <div className="mt-4 flex flex-col gap-3 md:flex-row">
        <Button variant="primary" disabled={busy} onClick={() => onSave(lines)}>Salvar esta ordem</Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  )
}
