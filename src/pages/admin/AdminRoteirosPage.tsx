import { useEffect, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { Button } from '../../components/atoms/Button'
import { ConfirmModal } from '../../components/molecules/ConfirmModal'
import { Spinner } from '../../components/atoms/Spinner'
import { ScriptStatusBadge } from '../../components/molecules/ScriptStatusBadge'
import { createDraft, deleteDraft, listScripts } from '../../services/adminApi'
import type { InterviewScript } from '../../types/interviewScript'
import { countQuestions } from '../../utils/scriptEditor'
import { formatDateTime } from '../../utils/adminFormat'

const editorPath = (id: number) => `/admin/roteiros/${id}`

/** Script list (CS-1035/1037): the one in use, drafts and the version history. */
export default function AdminRoteirosPage() {
  const [scripts, setScripts] = useState<InterviewScript[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<InterviewScript | null>(null)
  const published = new URLSearchParams(window.location.search).get('publicado')

  const load = () => {
    setError('')
    listScripts()
      .then(setScripts)
      .catch(e => setError(e.message))
  }
  useEffect(load, [])

  const newDraft = async (from?: InterviewScript) => {
    setBusy(true)
    setError('')
    try {
      const name = from ? `${from.name} (rascunho)` : 'Novo roteiro'
      const draft = await createDraft(name, from?.id)
      window.location.href = editorPath(draft.id)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!toDelete) return
    const target = toDelete
    setToDelete(null)
    try {
      await deleteDraft(target.id)
      setScripts(list => (list ?? []).filter(s => s.id !== target.id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const current = scripts?.find(s => s.status === 'published') ?? null
  const drafts = (scripts ?? []).filter(s => s.status === 'draft').sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const history = (scripts ?? []).filter(s => s.status !== 'draft').sort((a, b) => b.version - a.version)

  return (
    <AdminPageTemplate current="/admin/roteiros">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Roteiros da entrevista</h1>
          <p className="mt-2 text-lg text-slate-600">O roteiro define o que a entrevistadora fala e pergunta na entrevista por voz.</p>
        </div>
        {scripts && (
          <Button variant="primary" size="md" disabled={busy} onClick={() => newDraft(current ?? undefined)}>
            {current ? 'Criar rascunho a partir do publicado' : 'Criar roteiro'}
          </Button>
        )}
      </div>

      {published && (
        <Alerta tipo="sucesso" titulo={`Versão ${published} publicada`} className="mt-6">
          Os próximos candidatos já fazem a entrevista com este roteiro. Quem está no meio de uma entrevista continua na versão anterior.
        </Alerta>
      )}
      {error && (
        <div role="alert" className="mt-6">
          <Alerta tipo="erro" titulo="Algo deu errado">
            {error}{' '}
            {!scripts && (
              <button type="button" onClick={load} className="font-semibold text-primary-dark underline cursor-pointer">
                Tentar de novo
              </button>
            )}
          </Alerta>
        </div>
      )}

      {!scripts && !error && (
        <div className="mt-10 flex items-center gap-3 text-lg text-slate-600">
          <Spinner /> Carregando roteiros…
        </div>
      )}

      {scripts && (
        <>
          <section aria-labelledby="em-uso" className="mt-8">
            <h2 id="em-uso" className="text-xl font-bold text-slate-900">Em uso agora</h2>
            {current ? (
              <ScriptCard script={current}>
                <a href={editorPath(current.id)} className={linkButton}>
                  Ver roteiro
                </a>
              </ScriptCard>
            ) : (
              <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">
                Nenhum roteiro publicado. Enquanto isso, os candidatos não conseguem começar a entrevista por voz.
              </p>
            )}
          </section>

          <section aria-labelledby="rascunhos" className="mt-8">
            <h2 id="rascunhos" className="text-xl font-bold text-slate-900">Rascunhos</h2>
            {drafts.length === 0 ? (
              <p className="mt-3 text-lg text-slate-600">Nenhum rascunho. Crie um a partir do roteiro publicado para fazer mudanças.</p>
            ) : (
              drafts.map(d => (
                <ScriptCard key={d.id} script={d}>
                  <a href={editorPath(d.id)} className={linkButton}>
                    Continuar editando
                  </a>
                  <button type="button" onClick={() => setToDelete(d)} className={`${linkButton} text-red-700 border-red-200 hover:bg-red-50`}>
                    Excluir
                  </button>
                </ScriptCard>
              ))
            )}
          </section>

          <section aria-labelledby="historico" className="mt-8">
            <h2 id="historico" className="text-xl font-bold text-slate-900">Histórico de versões</h2>
            {history.length === 0 ? (
              <p className="mt-3 text-lg text-slate-600">Nenhuma versão publicada ainda.</p>
            ) : (
              <ol className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white" aria-label="Versões publicadas">
                {history.map(s => (
                  <li key={s.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
                    <div className="flex-1 min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-900">
                        <span>Versão {s.version}</span>
                        <ScriptStatusBadge status={s.status} />
                      </p>
                      <p className="text-base text-slate-600 truncate">
                        {s.name}
                        {s.published_at && ` · publicada em ${formatDateTime(s.published_at)}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <a href={editorPath(s.id)} className={linkButton} aria-label={`Ver versão ${s.version}`}>
                        Ver
                      </a>
                      <button type="button" disabled={busy} onClick={() => newDraft(s)} className={linkButton} aria-label={`Criar rascunho a partir da versão ${s.version}`}>
                        Usar como base
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      <ConfirmModal
        open={toDelete !== null}
        title="Excluir este rascunho?"
        message={`O rascunho "${toDelete?.name ?? ''}" será apagado. O roteiro publicado não muda.`}
        confirmLabel="Excluir rascunho"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </AdminPageTemplate>
  )
}

const linkButton =
  'inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer disabled:opacity-50'

function ScriptCard({ script, children }: { script: InterviewScript; children: React.ReactNode }) {
  const { total, active } = countQuestions(script.blocks)
  const blocks = script.blocks.filter(b => b.enabled).length
  return (
    <article aria-label={script.name} className="mt-3 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
      <div className="flex-1 min-w-0">
        <h3 className="flex flex-wrap items-center gap-2 text-xl font-bold text-slate-900">
          <span className="truncate">{script.name || 'Sem nome'}</span>
          <ScriptStatusBadge status={script.status} version={script.version} />
        </h3>
        <p className="mt-1 text-base text-slate-600">
          {blocks} {blocks === 1 ? 'bloco ativo' : 'blocos ativos'} · {active} de {total} {total === 1 ? 'pergunta ativa' : 'perguntas ativas'}
          {script.persona.agent_name && ` · entrevistadora ${script.persona.agent_name}`}
        </p>
        <p className="text-sm text-slate-500">
          {script.status === 'draft' ? `Alterado em ${formatDateTime(script.updated_at)}` : `Publicado em ${formatDateTime(script.published_at)}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </article>
  )
}
