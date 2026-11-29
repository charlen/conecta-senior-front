import { useState } from 'react'
import { Button } from '../atoms/Button'

type Props = {
  saving: boolean
  error: string | null
  onAccept: () => void
  onCancel: () => void
}

/** Consent before the first use of the AI (Titan CS-0979). Text version: AI_CONSENT_VERSION. */
export function AiConsentPanel({ saving, error, onAccept, onCancel }: Props) {
  const [checked, setChecked] = useState(false)
  const [missingCheck, setMissingCheck] = useState(false)

  const submit = () => {
    if (!checked) {
      setMissingCheck(true)
      document.getElementById('ia-consentimento')?.focus()
      return
    }
    onAccept()
  }

  return (
    <section aria-labelledby="consent-title" className="space-y-8">
      <div>
        <h2 id="consent-title" className="text-3xl font-bold text-slate-900">Antes de começar</h2>
        <p className="mt-3 text-xl leading-relaxed text-slate-800">
          A ajuda da IA lê o seu currículo e sugere textos mais claros. Leia como ela funciona.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border-2 border-slate-200 p-6">
          <h3 className="text-2xl font-bold text-slate-900">O que a IA faz</h3>
          <ul className="mt-4 list-disc space-y-3 pl-6 text-xl leading-relaxed text-slate-800">
            <li>Mostra o que falta no seu currículo.</li>
            <li>Compara seu currículo com as vagas abertas e mostra o que elas pedem.</li>
            <li>Sugere textos mais claros para o resumo, as experiências e as habilidades.</li>
          </ul>
        </div>
        <div className="rounded-3xl border-2 border-green-700 bg-green-50 p-6">
          <h3 className="text-2xl font-bold text-slate-900">O que a IA nunca faz</h3>
          <ul className="mt-4 list-disc space-y-3 pl-6 text-xl leading-relaxed text-slate-800">
            <li>Não inventa informações. Quando falta alguma coisa, ela pergunta a você.</li>
            <li>Não muda nada sozinha. Você decide cada mudança.</li>
            <li>Não envia seu currículo para nenhuma empresa.</li>
          </ul>
        </div>
      </div>

      <div className="rounded-3xl bg-slate-100 p-6">
        <h3 className="text-2xl font-bold text-slate-900">Seus dados</h3>
        <p className="mt-3 text-xl leading-relaxed text-slate-800">
          Usamos o texto do seu currículo só para criar as sugestões. Guardamos cada sugestão, a sua escolha e uma cópia de
          cada versão do currículo, para você poder voltar atrás. Você pode desligar a ajuda da IA quando quiser, nesta mesma
          página. Saiba mais na{' '}
          <a href="/privacidade" className="font-semibold text-[#1d4ed8] underline underline-offset-4">Política de Privacidade</a>.
        </p>
      </div>

      <div>
        <label
          htmlFor="ia-consentimento"
          className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-5 text-xl leading-relaxed text-slate-900 ${missingCheck && !checked ? 'border-red-700 bg-red-50' : 'border-slate-300'}`}
        >
          <input
            id="ia-consentimento"
            type="checkbox"
            className="mt-1 h-7 w-7 shrink-0 accent-[#2563eb]"
            checked={checked}
            aria-describedby={missingCheck && !checked ? 'ia-consentimento-erro' : undefined}
            aria-invalid={missingCheck && !checked}
            onChange={e => setChecked(e.target.checked)}
          />
          <span>Li e concordo em usar a ajuda da IA no meu currículo.</span>
        </label>
        {missingCheck && !checked && (
          <p id="ia-consentimento-erro" className="mt-3 text-xl font-semibold text-red-800">
            Marque a caixa acima para continuar.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-5 text-xl text-red-900">{error}</p>
      )}

      <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-between">
        <Button variant="secondary" onClick={onCancel}>Agora não</Button>
        <Button variant="primary" onClick={submit} disabled={saving}>
          {saving ? 'Guardando…' : 'Continuar'}
        </Button>
      </div>
    </section>
  )
}
