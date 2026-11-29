import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { candidateSearchApi, CandidateSearchError } from '../services/candidateSearchApi'
import type { MyInterestsResponse, ReceivedInterest } from '../types/candidateSearch'
import { candidateInterestLabel, pendingInterestsText, shortDate } from '../utils/interest'
import { modalityLabel } from '../utils/jobLabels'

type Pending = { interest: ReceivedInterest; decision: 'accept' | 'decline' }

const STATUS_BOX: Record<ReceivedInterest['status'], string> = {
  pending: 'bg-amber-100 text-amber-950',
  accepted: 'bg-emerald-100 text-emerald-900',
  declined: 'bg-slate-200 text-slate-800'
}

function InterestCard({ it, busy, onDecide }: { it: ReceivedInterest; busy: boolean; onDecide: (d: Pending) => void }) {
  const company = it.company.name || 'Uma empresa'
  const headingId = `interesse-${it.id}`
  const jobMeta = it.job ? [it.job.location, modalityLabel(it.job.modality)].filter(Boolean).join(' · ') : ''
  return (
    <article aria-labelledby={headingId} className="rounded-3xl border-2 border-slate-200 bg-white p-6 md:p-8 space-y-4" data-testid="interest-card">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 id={headingId} className="text-2xl font-bold text-slate-900 break-words">{company}</h2>
          {it.job ? (
            <p className="text-xl text-slate-800">
              Vaga: <strong>{it.job.title}</strong>
              {jobMeta && <span className="text-slate-600"> ({jobMeta})</span>}
            </p>
          ) : (
            <p className="text-xl text-slate-700">Gostou do seu perfil</p>
          )}
          <p className="text-lg text-slate-600">Recebido em {shortDate(it.created_at)}</p>
        </div>
        <p className={`self-start rounded-full px-4 py-1 text-lg font-semibold ${STATUS_BOX[it.status]}`}>{candidateInterestLabel(it.status)}</p>
      </div>

      {it.message && (
        <blockquote className="rounded-2xl bg-slate-50 border-l-4 border-primary px-5 py-4 text-xl text-slate-800">
          “{it.message}”
        </blockquote>
      )}

      {it.status === 'pending' && (
        <>
          <p className="text-lg text-slate-700">
            Se você aceitar, a empresa poderá ver seu e-mail, telefone e foto para falar com você. Se recusar, nada disso é mostrado.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="primary" disabled={busy} onClick={() => onDecide({ interest: it, decision: 'accept' })}>
              Aceitar e liberar meu contato
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => onDecide({ interest: it, decision: 'decline' })}>
              Recusar
            </Button>
          </div>
        </>
      )}
      {it.status === 'accepted' && (
        <div className="space-y-3">
          <p className="text-lg text-emerald-900">
            Você aceitou em {shortDate(it.responded_at)}. A empresa já pode ver seu e-mail, telefone e foto.
          </p>
          <Button variant="secondary" disabled={busy} onClick={() => onDecide({ interest: it, decision: 'decline' })}>
            Não quero mais
          </Button>
        </div>
      )}
      {it.status === 'declined' && (
        <div className="space-y-3">
          <p className="text-lg text-slate-700">Você recusou em {shortDate(it.responded_at)}. Seu contato continua protegido.</p>
          <Button variant="secondary" disabled={busy} onClick={() => onDecide({ interest: it, decision: 'accept' })}>
            Mudei de ideia: aceitar
          </Button>
        </div>
      )}
    </article>
  )
}

export default function InteressesPage() {
  const [data, setData] = useState<MyInterestsResponse | null>(null)
  const [error, setError] = useState<{ message: string; status: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'erro'; text: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await candidateSearchApi.myInterests())
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Não conseguimos carregar os interesses agora.',
        status: err instanceof CandidateSearchError ? err.status : 0
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const confirm = async () => {
    if (!pending) return
    const { interest, decision } = pending
    setPending(null)
    setBusyId(interest.id)
    setFeedback(null)
    try {
      const updated = await candidateSearchApi.decide(interest.id, decision)
      setData(prev => {
        if (!prev) return prev
        const interests = prev.interests.map(i => (i.id === updated.id ? { ...i, ...updated } : i))
        return { ...prev, interests, pending_count: interests.filter(i => i.status === 'pending').length }
      })
      const company = interest.company.name || 'a empresa'
      setFeedback({
        tone: 'ok',
        text: decision === 'accept'
          ? `Pronto! ${company} agora pode ver seu contato e deve falar com você em breve.`
          : `Tudo certo. ${company} não verá seu contato.`
      })
    } catch (err) {
      setFeedback({ tone: 'erro', text: err instanceof Error ? err.message : 'Não conseguimos salvar sua resposta. Tente novamente.' })
    } finally {
      setBusyId(null)
    }
  }

  const companyName = pending?.interest.company.name || 'A empresa'

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-2xl font-bold text-slate-900">Conecta Sênior</p>
          <a href="/vagas" className="inline-flex min-h-[48px] items-center rounded-2xl border-2 border-slate-300 bg-white px-5 text-lg font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30">
            ← Voltar para as vagas
          </a>
        </div>
      </header>

      <main id="conteudo" className="max-w-4xl mx-auto px-4 md:px-6 py-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900">Empresas interessadas em você</h1>
          <p className="text-xl text-slate-700">
            Seu e-mail, telefone e foto só aparecem para uma empresa se você aceitar. Você pode mudar de ideia quando quiser.
          </p>
          {data && data.pending_count > 0 && (
            <p className="text-xl font-semibold text-amber-950" data-testid="pending-count">
              {pendingInterestsText(data.pending_count)} e aguarda sua resposta.
            </p>
          )}
        </div>

        {feedback && (
          <p role={feedback.tone === 'erro' ? 'alert' : 'status'}
            className={`rounded-2xl border-2 p-5 text-xl ${feedback.tone === 'erro' ? 'border-red-700 bg-red-50 text-red-900' : 'border-emerald-700 bg-emerald-50 text-emerald-950'}`}>
            {feedback.text}
          </p>
        )}

        {loading && (
          <p className="flex items-center gap-3 text-xl text-slate-700" role="status"><Spinner /> Carregando…</p>
        )}

        {!loading && error && (
          <div role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-6 space-y-4">
            <p className="text-xl text-red-900">{error.message}</p>
            {error.status === 401 ? (
              <Button variant="primary" onClick={() => (window.location.href = '/entrar')}>Entrar novamente</Button>
            ) : (
              <Button variant="primary" onClick={() => void load()}>Tentar novamente</Button>
            )}
          </div>
        )}

        {!loading && !error && data && data.interests.length === 0 && (
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-8 text-center space-y-4" data-testid="interests-empty">
            <p className="text-2xl font-bold text-slate-900">Nenhuma empresa demonstrou interesse ainda</p>
            <p className="text-xl text-slate-700">
              Um perfil completo, com suas experiências e habilidades, ajuda as empresas a encontrarem você.
            </p>
            <Button variant="primary" onClick={() => (window.location.href = '/meu-perfil')}>Completar meu perfil</Button>
          </div>
        )}

        {!loading && data && data.interests.map(it => (
          <InterestCard key={it.id} it={it} busy={busyId === it.id} onDecide={setPending} />
        ))}
      </main>

      <ConfirmModal
        open={pending !== null}
        tone={pending?.decision === 'decline' ? 'danger' : 'default'}
        title={pending?.decision === 'accept' ? 'Liberar seu contato?' : 'Recusar este interesse?'}
        message={
          pending?.decision === 'accept'
            ? `${companyName} vai ver seu nome, e-mail, telefone e foto para falar com você.`
            : `${companyName} não verá seu e-mail, telefone nem sua foto.`
        }
        confirmLabel={pending?.decision === 'accept' ? 'Sim, liberar meu contato' : 'Sim, recusar'}
        cancelLabel="Voltar"
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
