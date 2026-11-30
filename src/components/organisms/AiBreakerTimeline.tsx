import { useCallback, useEffect, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { getBreakerEvents, type BreakerEvent, type BreakerEvents } from '../../services/adminApi'
import { formatDateTime } from '../../utils/adminFormat'

const KIND: Record<BreakerEvent['tipo'], { label: string; dot: string; badge: string }> = {
  abriu: { label: 'Foi para o reserva', dot: 'bg-red-600', badge: 'bg-red-100 text-red-900 border-red-300' },
  duplo: { label: 'Teste com os dois', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-900 border-amber-300' },
  voltou: { label: 'Voltou ao normal', dot: 'bg-green-600', badge: 'bg-green-100 text-green-900 border-green-300' }
}

export function noticeText(aviso: string): string {
  switch (aviso) {
    case 'email':
      return 'Aviso enviado por e-mail.'
    case 'webhook':
      return 'Aviso enviado pelo webhook.'
    case 'email+webhook':
      return 'Aviso enviado por e-mail e pelo webhook.'
    case 'antispam':
      return 'Sem aviso: já tinha sido avisado há menos de 15 minutos.'
    case 'falhou':
      return 'O aviso não pôde ser enviado (veja o log da API).'
    case 'desligado':
      return 'Avisos desligados.'
  }
  return ''
}

/** Linha do tempo do breaker com o motivo de cada troca e o aviso enviado (CS-1013). `refreshKey` muda para reler. */
export function AiBreakerTimeline({ refreshKey = 0 }: { refreshKey?: number | string }) {
  const [data, setData] = useState<BreakerEvents | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    getBreakerEvents()
      .then(setData)
      .catch(e => setError((e as Error).message))
  }, [])
  useEffect(load, [load, refreshKey])

  const a = data?.alertas
  return (
    <section aria-labelledby="ia-linha-tempo" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 id="ia-linha-tempo" className="text-xl font-bold text-slate-900">
        Linha do tempo da IA
      </h2>
      <p className="text-base text-slate-600">Quando a IA passou para o reserva, quando testou os dois e quando voltou ao normal, com o motivo.</p>
      {a && (
        <p className="mt-2 text-base text-slate-700" data-testid="ia-alertas-resumo">
          {a.email_ligado ? (
            <>
              Aviso por e-mail <strong>ligado</strong> para {a.destinatarios} {a.destinatarios === 1 ? 'administrador' : 'administradores'}
              {!a.servico_email_configurado && <> (mas o serviço de e-mail do servidor não está configurado)</>}.
            </>
          ) : (
            <>
              Aviso por e-mail <strong>desligado</strong>. Ligue em "Custo e alertas", abaixo.
            </>
          )}{' '}
          {a.webhook_configurado ? 'Webhook configurado.' : 'Sem webhook.'} No máximo um aviso do mesmo tipo a cada {a.intervalo_minutos} minutos.
        </p>
      )}
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="text-base text-red-900">{error}</p>
          <Button size="md" variant="secondary" className="mt-2" onClick={load}>
            Tentar de novo
          </Button>
        </div>
      )}
      {!data && !error && (
        <p className="mt-3 flex items-center gap-3 text-base text-slate-600" role="status">
          <Spinner /> Carregando a linha do tempo…
        </p>
      )}
      {data && data.itens.length === 0 && <p className="mt-3 text-base text-slate-600">Nenhuma troca registrada: a IA da casa vem atendendo sozinha.</p>}
      {data && data.itens.length > 0 && (
        <ol className="mt-4 border-l-4 border-slate-200 pl-5" aria-label="Trocas de provedor">
          {data.itens.map(ev => {
            const k = KIND[ev.tipo]
            const notice = noticeText(ev.aviso)
            return (
              <li key={ev.id} className="relative pb-5 last:pb-0" aria-label={`${k.label} em ${formatDateTime(ev.em)}`}>
                <span aria-hidden="true" className={`absolute -left-[30px] top-1.5 h-4 w-4 rounded-full ring-4 ring-white ${k.dot}`} />
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-3 py-0.5 text-base font-bold ${k.badge}`}>{k.label}</span>
                  <span className="text-base font-semibold text-slate-800">{formatDateTime(ev.em)}</span>
                </p>
                <p className="mt-1 text-lg text-slate-800">{ev.motivo || 'Sem motivo registrado.'}</p>
                <p className="text-sm text-slate-600">
                  {ev.manual && ev.por && <>Feito por {ev.por}. </>}
                  {notice && <>{notice} </>}
                  {ev.instancia && <>Instância: {ev.instancia}.</>}
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
