import { useEffect, useMemo, useState } from 'react'
import { applySwap, languageGuideApi } from '../../services/languageGuideApi'
import type { LintFinding } from '../../types/languageGuide'

export type AgeBiasField = {
  /** Key sent to the backend ("title", "description") */
  key: string
  /** Field name shown to the person ("Título") */
  label: string
  value: string
  onChange: (next: string) => void
}

type Props = {
  fields: AgeBiasField[]
  /** Wait after the last keystroke before checking (ms) */
  delay?: number
}

export const LANGUAGE_GUIDE_PATH = '/guia-linguagem'

/**
 * Non-blocking warning of the job form (Titan CS-0969): points out age-biased terms in the
 * job texts ("jovem", "recém-formado", "até 35 anos", "nativo digital"...), explains why and
 * offers a replacement. The list lives in the backend (POST /jobs/lint-linguagem); if the
 * check fails, nothing is shown and the form works as usual.
 */
export function AgeBiasNotice({ fields, delay = 700 }: Props) {
  const [found, setFound] = useState<LintFinding[]>([])
  const key = useMemo(() => JSON.stringify(fields.map(f => [f.key, f.value])), [fields])

  useEffect(() => {
    const campos = Object.fromEntries(fields.filter(f => f.value.trim()).map(f => [f.key, f.value]))
    if (Object.keys(campos).length === 0) {
      setFound([])
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      languageGuideApi
        .lint(campos, ctrl.signal)
        .then(r => setFound(r.achados))
        .catch(() => undefined)
    }, delay)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
    // `key` stands for the field values; the callbacks change on every render
  }, [key, delay])

  const byKey = Object.fromEntries(fields.map(f => [f.key, f]))
  // only what is still in the text (a swap or an edit may have removed it)
  const visible = found.filter(a => byKey[a.campo]?.value.includes(a.trecho))

  const resumo = visible.length === 0 ? '' : visible.length === 1 ? 'um trecho pode afastar' : `${visible.length} trechos podem afastar`

  // The live region is visually hidden (absolute, no space in the form when there is nothing to say)
  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {resumo && `Atenção à linguagem: ${resumo} profissionais experientes. O aviso está logo abaixo da descrição.`}
      </p>
      {visible.length > 0 && (
        <section aria-labelledby="aviso-linguagem-titulo" data-testid="aviso-linguagem" className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-4 md:p-5">
          <h3 id="aviso-linguagem-titulo" className="text-lg font-bold text-slate-900">
            Atenção à linguagem: {resumo} profissionais experientes
          </h3>
          <p className="mt-1 text-base text-slate-800">
            É só um aviso: você pode salvar a vaga assim mesmo. Trocar esses termos ajuda a atrair pessoas de todas as idades.
          </p>
          <ul className="mt-3 space-y-3">
            {visible.map((a, i) => {
              const field = byKey[a.campo]
              return (
                <li key={`${a.campo}-${a.trecho}-${i}`} className="rounded-xl bg-white p-3 md:p-4 border border-amber-200">
                  <p className="text-base text-slate-900">
                    <strong>“{a.trecho}”</strong> em {field.label}
                    {a.nivel === 'atencao' && <span className="ml-2 text-sm font-semibold text-slate-700">(depende do contexto)</span>}
                  </p>
                  <p className="mt-1 text-base leading-relaxed text-slate-800">{a.por_que}</p>
                  {a.alternativas.length > 0 && (
                    <p className="mt-1 text-base text-slate-800">
                      <span className="font-semibold">Prefira:</span> {a.alternativas.join('; ')}.
                    </p>
                  )}
                  {a.troca && (
                    <button
                      type="button"
                      onClick={() => field.onChange(applySwap(field.value, a.trecho, a.troca!))}
                      className="mt-2 inline-flex min-h-[44px] items-center rounded-xl border-2 border-slate-400 bg-white px-4 text-base font-semibold text-slate-900 hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/40"
                    >
                      Trocar por “{a.troca}”
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <a
            href={LANGUAGE_GUIDE_PATH}
            target="_blank"
            rel="noopener"
            className="mt-3 inline-flex min-h-[44px] items-center text-base font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/40 rounded"
          >
            Ver o guia de linguagem sem preconceito de idade (abre em nova aba)
          </a>
        </section>
      )}
    </>
  )
}
