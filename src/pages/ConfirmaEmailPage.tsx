import { useState } from 'react'
import { Heading } from '../components/atoms/Heading'
import { Text } from '../components/atoms/Text'
import { Button } from '../components/atoms/Button'
import { EmailField } from '../components/molecules/EmailField'
import { formatClock, useCountdown } from '../hooks/useCountdown'
import { isValidEmail, useFieldError } from '../hooks/useFieldError'
import { useFocusOnShow } from '../hooks/useFocusOnShow'
import { authApi } from '../services/authApi'
import { RESEND_WAIT, emailFromUrl } from '../utils/confirmEmail'

export default function ConfirmaEmailPage() {
  const [sentTo] = useState(() => emailFromUrl(window.location.search))
  const [email, setEmail] = useState(sentTo)
  // Just came from the sign-up with the e-mail: a message was sent now, so wait before resending.
  const { seconds, start } = useCountdown(sentTo ? RESEND_WAIT : 0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const feedbackRef = useFocusOnShow<HTMLParagraphElement>(feedback)
  const { errorFor, fail, clear, refFor } = useFieldError<'email'>()

  const waiting = seconds > 0
  const resend = async () => {
    const value = email.trim()
    if (!value) return fail('email', 'Digite seu e-mail para receber a mensagem de novo.')
    if (!isValidEmail(value)) return fail('email', 'Confira o e-mail: ele precisa ter @ e um ponto, como maria.silva@gmail.com.')
    clear()
    setBusy(true)
    setFeedback(null)
    try {
      await authApi.resendConfirmation(value)
      setFeedback({ ok: true, text: `Pronto! Enviamos de novo para ${value}. Use sempre o código do e-mail mais recente.` })
      start(RESEND_WAIT)
    } catch (e) {
      setFeedback({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface p-6">
      <div className="w-full max-w-md bg-white rounded-xl p-8 shadow text-center">
        <Heading level={1} className="text-3xl font-bold text-slate-900">Confira seu e-mail</Heading>
        <Text className="mt-4 text-xl leading-relaxed text-slate-700">
          {sentTo
            ? <>Enviamos um código de confirmação para <strong className="block [overflow-wrap:anywhere]">{sentTo}</strong>Use esse código para entrar.</>
            : 'Enviamos um código de confirmação para o seu e-mail. Use esse código para entrar.'}
        </Text>
        <Text className="mt-3 text-lg leading-relaxed text-slate-700">
          Não chegou? Procure também nas pastas Spam ou Lixo eletrônico. O código vale por 10 minutos.
        </Text>
        {!sentTo && (
          <div className="mt-6 text-left">
            <EmailField value={email} onChange={setEmail} error={errorFor('email')} inputRef={refFor('email')} hint="O mesmo e-mail do cadastro." />
          </div>
        )}
        <Button
          type="button"
          variant="secondary"
          className="mt-6 w-full px-4! tabular-nums disabled:opacity-100! disabled:bg-slate-100 disabled:text-slate-700"
          onClick={resend}
          disabled={busy || waiting}
        >
          {busy ? 'Enviando…' : waiting ? `Reenviar e-mail em ${formatClock(seconds)}` : 'Reenviar e-mail'}
        </Button>
        {feedback && (
          <p
            ref={feedbackRef}
            tabIndex={-1}
            role={feedback.ok ? 'status' : 'alert'}
            className={`mt-4 rounded-2xl border-2 p-4 text-lg font-semibold focus:outline-none ${feedback.ok ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-red-700 bg-red-50 text-red-900'}`}
          >
            {feedback.text}
          </p>
        )}
        <a href="/entrar" className="mt-6 inline-flex min-h-[48px] items-center rounded text-xl font-semibold text-[#1d4ed8] underline underline-offset-4">
          Já tenho o código: entrar
        </a>
      </div>
    </main>
  )
}
