import { useEffect, useMemo, useRef, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { Button } from '../../components/atoms/Button'
import { ConfirmModal } from '../../components/molecules/ConfirmModal'
import { Spinner } from '../../components/atoms/Spinner'
import { ScriptStatusBadge } from '../../components/molecules/ScriptStatusBadge'
import { BlockCard, PersonaFields, TextField, fieldId } from '../../components/organisms/ScriptEditorFields'
import { ScriptTestPanel } from '../../components/organisms/ScriptTestPanel'
import { useAudioPlayer } from '../../hooks/useAudioPlayer'
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard'
import { AdminApiError, createDraft, deleteDraft, getScript, listVoiceProfiles, previewVoice, publishScript, saveDraft, type VoiceProfile } from '../../services/adminApi'
import type { InterviewScript, Persona, ScriptBlock, ScriptIssue, ScriptQuestion } from '../../types/interviewScript'
import { countQuestions, issuesByPath, move, newBlock, newQuestion, pathLabel, spokenPreview, validateScript } from '../../utils/scriptEditor'
import { formatDateTime, formatTime } from '../../utils/adminFormat'

/** Editor-only key so open/closed state survives edits and reordering (never sent). */
type Keyed<T> = T & { _key: string }
type EditorBlock = Keyed<Omit<ScriptBlock, 'questions'> & { questions: Keyed<ScriptQuestion>[] }>
type Draft = { name: string; persona: Persona; blocks: EditorBlock[] }

let seq = 0
const key = () => `k${++seq}`
const withKeys = (s: InterviewScript): Draft => ({
  name: s.name,
  persona: s.persona,
  blocks: s.blocks.map(b => ({ ...b, _key: key(), questions: b.questions.map(q => ({ ...q, _key: key() })) }))
})
/* eslint-disable @typescript-eslint/no-unused-vars */
const plain = (d: Draft): Pick<InterviewScript, 'name' | 'persona' | 'blocks'> => ({
  name: d.name.trim(),
  persona: d.persona,
  blocks: d.blocks.map(({ _key, questions, ...b }) => ({ ...b, questions: questions.map(({ _key: _q, ...q }) => q) }))
})
/* eslint-enable @typescript-eslint/no-unused-vars */
const snapshot = (d: Draft) => JSON.stringify(plain(d))

type Removal = { block: number; question?: number }

const NOT_FOUND = 'Este roteiro não existe ou foi excluído.'

/** /admin/roteiros/:id: edits a draft (CS-1035); published/archived versions are read-only. */
export default function AdminRoteiroEditorPage({ id }: { id: number }) {
  const [script, setScript] = useState<InterviewScript | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saved, setSaved] = useState('')
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState<null | 'save' | 'publish'>(null)
  const [serverIssues, setServerIssues] = useState<ScriptIssue[]>([])
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<null | 'save' | 'publish' | 'copy' | 'delete'>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [removal, setRemoval] = useState<Removal | null>(null)
  const [voices, setVoices] = useState<VoiceProfile[] | null>(null)
  const [voicesError, setVoicesError] = useState('')
  /** Listening to the greeting/closing with the persona's voice and speed (CS-1038). */
  const player = useAudioPlayer()
  const [listenError, setListenError] = useState('')
  const summaryRef = useRef<HTMLDivElement>(null)
  /** Field to focus once the next render is on screen (new block/question). */
  const focusNext = useRef<string | null>(null)
  const [summaryTick, setSummaryTick] = useState(0)
  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(fieldId(focusNext.current))?.focus()
    focusNext.current = null
  })
  useEffect(() => {
    if (summaryTick) summaryRef.current?.focus()
  }, [summaryTick])

  const readOnly = !script || script.status !== 'draft'
  const dirty = !!draft && !readOnly && snapshot(draft) !== saved
  const guard = useUnsavedChangesGuard(dirty)

  const [loadKey, setLoadKey] = useState(0)
  useEffect(() => {
    setLoadError('')
    getScript(id)
      .then(s => {
        const d = withKeys(s)
        setScript(s)
        setDraft(d)
        setSaved(snapshot(d))
      })
      .catch(e => setLoadError(e instanceof AdminApiError && e.status === 404 ? NOT_FOUND : e.message))
  }, [id, loadKey])
  // Voice profiles for the "Voz da entrevistadora" select (CS-1069); the editor works without them.
  useEffect(() => {
    listVoiceProfiles()
      .then(v => setVoices(v.items))
      .catch(e => setVoicesError((e as Error).message))
  }, [])

  const issues = useMemo(() => {
    const client = draft && checking ? validateScript(plain(draft), checking === 'publish') : []
    return [...client, ...serverIssues.filter(s => !client.some(c => c.path === s.path))]
  }, [draft, checking, serverIssues])
  const errors = useMemo(() => issuesByPath(issues), [issues])

  /** Opens every question that has an error so its field can be seen and focused. */
  const openWithErrors = (list: ScriptIssue[], d: Draft) => {
    const keys = new Set(open)
    for (const i of list) {
      const m = /^blocks\[(\d+)\]\.questions\[(\d+)\]/.exec(i.path)
      const q = m ? d.blocks[Number(m[1])]?.questions[Number(m[2])] : undefined
      if (q) keys.add(q._key)
    }
    setOpen(keys)
  }
  /** Focuses the error summary after it renders (no rAF: it is frozen under a fake clock). */
  const showSummary = () => setSummaryTick(t => t + 1)

  const update = (fn: (d: Draft) => Draft) => {
    setDraft(d => (d ? fn(d) : d))
    setServerIssues([])
    setError('')
  }
  const updateBlocks = (fn: (blocks: EditorBlock[]) => EditorBlock[]) => update(d => ({ ...d, blocks: fn(d.blocks) }))

  const fail = (e: unknown, d: Draft) => {
    if (e instanceof AdminApiError && e.details.length > 0) {
      setServerIssues(e.details)
      openWithErrors(e.details, d)
      showSummary()
    }
    setError((e as Error).message)
  }

  const save = async (mode: 'save' | 'publish'): Promise<boolean> => {
    if (!draft || !script) return false
    setChecking(mode)
    const local = validateScript(plain(draft), mode === 'publish')
    if (local.length > 0) {
      openWithErrors(local, draft)
      setError('')
      showSummary()
      return false
    }
    if (!dirty) return true
    try {
      const s = await saveDraft(script.id, plain(draft))
      setScript(s)
      setSaved(snapshot(draft))
      setSavedAt(new Date())
      setServerIssues([])
      setError('')
      return true
    } catch (e) {
      fail(e, draft)
      return false
    }
  }

  const onSave = async () => {
    setBusy('save')
    await save('save')
    setBusy(null)
  }

  const onPublishClick = () => {
    if (!draft) return
    setChecking('publish')
    const local = validateScript(plain(draft), true)
    if (local.length > 0) {
      openWithErrors(local, draft)
      showSummary()
      return
    }
    setConfirmPublish(true)
  }

  const onPublish = async () => {
    setConfirmPublish(false)
    if (!script || !draft) return
    setBusy('publish')
    if (!(await save('publish'))) return setBusy(null)
    try {
      const s = await publishScript(script.id)
      guard.leave(`/admin/roteiros?publicado=${s.version}`)
    } catch (e) {
      fail(e, draft)
      setBusy(null)
    }
  }

  const onCopy = async () => {
    if (!script) return
    setBusy('copy')
    try {
      const d = await createDraft(`${script.name} (rascunho)`, script.id)
      window.location.href = `/admin/roteiros/${d.id}`
    } catch (e) {
      setError((e as Error).message)
      setBusy(null)
    }
  }

  const onDelete = async () => {
    setConfirmDelete(false)
    if (!script) return
    setBusy('delete')
    try {
      await deleteDraft(script.id)
      guard.leave('/admin/roteiros')
    } catch (e) {
      setError((e as Error).message)
      setBusy(null)
    }
  }

  const doRemove = () => {
    if (!removal) return
    const { block, question } = removal
    setRemoval(null)
    updateBlocks(blocks =>
      question === undefined ? blocks.filter((_, i) => i !== block) : blocks.map((b, i) => (i === block ? { ...b, questions: b.questions.filter((_, qi) => qi !== question) } : b))
    )
  }

  const addQuestion = (bi: number) => {
    if (!draft) return
    const q = { ...newQuestion(plain(draft).blocks), _key: key() }
    updateBlocks(blocks => blocks.map((b, i) => (i === bi ? { ...b, questions: [...b.questions, q] } : b)))
    setOpen(s => new Set(s).add(q._key))
    focusNext.current = `blocks[${bi}].questions[${draft.blocks[bi].questions.length}].text`
  }

  const addBlock = () => {
    if (!draft) return
    const b = { ...newBlock(plain(draft).blocks), _key: key(), questions: [] }
    updateBlocks(blocks => [...blocks, b])
    focusNext.current = `blocks[${draft.blocks.length}].title`
  }

  const focusIssue = (path: string) => {
    const el = document.getElementById(fieldId(path)) ?? document.getElementById('blocos')
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }

  if (loadError || !script || !draft) {
    return (
      <AdminPageTemplate current="/admin/roteiros">
        <BackLink onNavigate={guard.navigate} />
        {loadError ? (
          <div role="alert" className="mt-6">
            <Alerta tipo="erro" titulo="Não foi possível abrir o roteiro">
              {loadError}
            </Alerta>
            {loadError !== NOT_FOUND && (
              <Button size="md" variant="primary" className="mt-4" onClick={() => setLoadKey(k => k + 1)}>
                Tentar de novo
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-10 flex items-center gap-3 text-lg text-slate-600" role="status">
            <Spinner /> Carregando roteiro…
          </div>
        )}
      </AdminPageTemplate>
    )
  }

  const { total, active } = countQuestions(draft.blocks)
  const preview = spokenPreview(draft)
  const listenLine = (kind: string, text: string) => {
    const key = `${kind}:${draft.persona.voice}:${draft.persona.speech_rate}:${text}`
    if (player.playing === key) return player.stop()
    setListenError('')
    const profile = voices?.find(v => v.id === draft.persona.voice)
    player.play(key, () => previewVoice({ text, profile, speech_rate: draft.persona.speech_rate })).catch(e =>
      setListenError(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : 'Não foi possível tocar a fala.')
    )
  }
  const lineKey = (kind: string, text: string) => `${kind}:${draft.persona.voice}:${draft.persona.speech_rate}:${text}`
  const removalTarget = removal && draft.blocks[removal.block]

  return (
    <AdminPageTemplate current="/admin/roteiros" onNavigate={guard.navigate}>
      <BackLink onNavigate={guard.navigate} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">{readOnly ? script.name : draft.name.trim() || 'Roteiro sem nome'}</h1>
        <ScriptStatusBadge status={script.status} version={script.version} />
      </div>
      <p className="mt-1 text-base text-slate-600">
        {draft.blocks.length} {draft.blocks.length === 1 ? 'bloco' : 'blocos'} · {active} de {total} perguntas ativas
        {script.status === 'draft' ? ` · alterado em ${formatDateTime(script.updated_at)}` : ` · publicado em ${formatDateTime(script.published_at)}`}
      </p>

      {!readOnly && (
        <div role="region" aria-label="Ações do rascunho" className="sticky top-[113px] z-30 -mx-4 mt-4 border-y border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:top-16 md:mx-0 md:rounded-2xl md:border md:px-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
            <p className="flex-1 text-lg text-slate-700 md:text-base" aria-live="polite">
              {busy === 'save' ? 'Salvando…' : busy === 'publish' ? 'Publicando…' : dirty ? 'Há alterações não salvas.' : savedAt ? `Rascunho salvo às ${formatTime(savedAt)}.` : 'Nenhuma alteração.'}
            </p>
            <div className="grid grid-cols-3 gap-2 md:flex [&>button]:px-2 [&>button]:text-lg md:[&>button]:px-5 md:[&>button]:text-base">
              <Button size="md" variant="secondary" className="text-red-700" disabled={busy !== null} onClick={() => setConfirmDelete(true)}>
                Excluir rascunho
              </Button>
              <Button size="md" variant="secondary" disabled={busy !== null || !dirty} onClick={onSave}>
                Salvar rascunho
              </Button>
              <Button size="md" variant="primary" disabled={busy !== null} onClick={onPublishClick}>
                Publicar
              </Button>
            </div>
          </div>
        </div>
      )}

      {readOnly && (
        <Alerta tipo="info" titulo={script.status === 'published' ? 'Esta é a versão em uso' : 'Esta versão foi arquivada'} className="mt-6">
          <p>Versões publicadas não mudam, para que cada entrevista saiba exatamente o que foi perguntado. Para alterar, crie um rascunho a partir desta versão.</p>
          <Button variant="primary" size="md" className="mt-3" disabled={busy === 'copy'} onClick={onCopy}>
            Criar rascunho a partir desta versão
          </Button>
        </Alerta>
      )}

      {(issues.length > 0 || error) && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="mt-6 rounded-2xl border-2 border-red-600 bg-red-50 p-5 focus:outline-none focus:ring-4 focus:ring-red-300">
          <h2 className="text-xl font-bold text-red-900">
            {issues.length > 0 ? `Corrija ${issues.length === 1 ? '1 campo' : `${issues.length} campos`} antes de ${checking === 'publish' ? 'publicar' : 'salvar'}` : 'Não deu certo'}
          </h2>
          {error && <p className="mt-1 text-base text-red-900">{error}</p>}
          {issues.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1">
              {issues.map(i => (
                <li key={`${i.path}:${i.message}`}>
                  <button type="button" onClick={() => focusIssue(i.path)} className="text-left text-base text-red-900 underline decoration-red-400 hover:decoration-red-900 cursor-pointer">
                    <strong>{pathLabel(i.path) || 'Roteiro'}:</strong> {i.message}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <section aria-labelledby="sec-geral" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
            <h2 id="sec-geral" className="text-xl font-bold text-slate-900">Entrevistadora</h2>
            <fieldset disabled={readOnly} className="mt-4 flex min-w-0 flex-col gap-4">
              <legend className="sr-only">Nome do roteiro e entrevistadora</legend>
              <TextField path="name" label="Nome do roteiro" hint="Só aparece no painel." errors={errors} value={draft.name} onChange={v => update(d => ({ ...d, name: v }))} />
              <PersonaFields persona={draft.persona} errors={errors} voiceProfiles={voices} voiceProfilesError={voicesError} readOnly={readOnly} onChange={p => update(d => ({ ...d, persona: p }))} />
            </fieldset>
          </section>

          <section id="blocos" tabIndex={-1} aria-labelledby="sec-blocos" className="flex flex-col gap-4 focus:outline-none">
            <div>
              <h2 id="sec-blocos" className="text-xl font-bold text-slate-900">Blocos e perguntas</h2>
              <p className="text-base text-slate-600">A entrevista segue esta ordem. Blocos e perguntas desativados ficam guardados, mas não são feitos.</p>
              {errors.blocks && <p className="mt-1 text-lg font-semibold text-red-700">{errors.blocks}</p>}
            </div>
            {draft.blocks.map((b, bi) => (
              <BlockCard
                key={b._key}
                block={b}
                index={bi}
                count={draft.blocks.length}
                errors={errors}
                readOnly={readOnly}
                openQuestions={open}
                questionKey={q => (q as Keyed<ScriptQuestion>)._key}
                onToggleQuestion={k =>
                  setOpen(s => {
                    const n = new Set(s)
                    if (n.has(k)) n.delete(k)
                    else n.add(k)
                    return n
                  })
                }
                onChange={nb => updateBlocks(blocks => blocks.map((x, i) => (i === bi ? (nb as EditorBlock) : x)))}
                onMove={d => updateBlocks(blocks => move(blocks, bi, d))}
                onRemove={() => setRemoval({ block: bi })}
                onAddQuestion={() => addQuestion(bi)}
                onMoveQuestion={(qi, d) => updateBlocks(blocks => blocks.map((x, i) => (i === bi ? { ...x, questions: move(x.questions, qi, d) } : x)))}
                onRemoveQuestion={qi => setRemoval({ block: bi, question: qi })}
              />
            ))}
            {draft.blocks.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">Nenhum bloco ainda.</p>}
            {!readOnly && (
              <button
                type="button"
                onClick={addBlock}
                className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-dashed border-primary px-4 text-lg font-semibold text-primary-dark hover:bg-primary/5 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
              >
                + Adicionar bloco
              </button>
            )}
          </section>

          <section aria-labelledby="sec-teste" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
            <h2 id="sec-teste" className="text-xl font-bold text-slate-900">
              Testar uma pergunta
            </h2>
            <p className="text-base text-slate-600">
              Simule a resposta de um candidato e veja o que a IA faria: se a resposta basta, a pergunta extra e o que iria para o perfil. Usa o que está na tela, mesmo sem salvar. Nada é gravado.
            </p>
            <ScriptTestPanel scriptId={script.id} persona={draft.persona} blocks={plain(draft).blocks} voices={voices} />
          </section>
        </div>

        <aside aria-labelledby="sec-previa" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5 xl:sticky xl:top-36">
          <h2 id="sec-previa" className="text-xl font-bold text-slate-900">Como a entrevista vai soar</h2>
          <p className="text-lg text-slate-600">O que {draft.persona.agent_name.trim() || 'a entrevistadora'} fala, na ordem. Perguntas extras são criadas pela IA na hora.</p>
          {preview.length === 0 ? (
            <p className="mt-3 text-base text-slate-600">Nada para falar ainda.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-2">
              {preview.map((l, i) =>
                l.kind === 'block' ? (
                  <li key={i} className="pt-2 text-base font-bold uppercase tracking-wide text-slate-500">
                    {l.text}
                  </li>
                ) : (
                  <li key={i} className={`rounded-xl px-3 py-2 text-base ${l.kind === 'question' ? 'bg-blue-50 text-slate-900' : 'bg-amber-50 text-slate-900'}`}>
                    {(l.kind === 'greeting' || l.kind === 'closing') && (
                      <span className="mb-0.5 block text-base font-bold uppercase tracking-wide text-amber-900">{l.kind === 'greeting' ? 'Abertura' : 'Encerramento'}</span>
                    )}
                    “{l.text}”
                    {l.note && <span className="mt-0.5 block text-base font-semibold text-slate-600">{l.note}</span>}
                    {(l.kind === 'greeting' || l.kind === 'closing') && (
                      <button
                        type="button"
                        onClick={() => listenLine(l.kind, l.text)}
                        disabled={player.loading === lineKey(l.kind, l.text)}
                        className="mt-2 inline-flex min-h-[48px] items-center rounded-lg border border-amber-300 bg-white px-3 text-base font-semibold text-slate-800 hover:bg-amber-100 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer disabled:opacity-60"
                      >
                        {player.loading === lineKey(l.kind, l.text)
                          ? 'Gerando a fala…'
                          : player.playing === lineKey(l.kind, l.text)
                            ? 'Parar'
                            : l.kind === 'greeting'
                              ? 'Ouvir a abertura'
                              : 'Ouvir o encerramento'}
                      </button>
                    )}
                  </li>
                )
              )}
            </ol>
          )}
          {listenError && (
            <p role="alert" className="mt-3 text-lg font-semibold text-red-800">
              {listenError}
            </p>
          )}
          <p className="mt-3 text-lg text-slate-600">Usa a voz e a velocidade escolhidas acima. O tom orienta a IA quando ela cria perguntas extras.</p>
        </aside>
      </div>

      <ConfirmModal
        open={confirmPublish}
        title="Publicar este roteiro?"
        message={`Os próximos candidatos farão a entrevista com ${active} ${active === 1 ? 'pergunta' : 'perguntas'} deste roteiro. A versão em uso hoje será arquivada, e este roteiro não poderá mais ser editado depois de publicado.${dirty ? ' As alterações não salvas serão salvas antes.' : ''}`}
        confirmLabel="Publicar agora"
        cancelLabel="Ainda não"
        onConfirm={onPublish}
        onCancel={() => setConfirmPublish(false)}
      />
      <ConfirmModal
        open={confirmDelete}
        title="Excluir este rascunho?"
        message="O rascunho será apagado. O roteiro publicado não muda."
        confirmLabel="Excluir rascunho"
        tone="danger"
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmModal
        open={removal !== null}
        title={removal?.question === undefined ? 'Remover este bloco?' : 'Remover esta pergunta?'}
        message={
          removal?.question === undefined
            ? `O bloco "${removalTarget?.title || 'sem título'}" e as ${removalTarget?.questions.length ?? 0} perguntas dele saem do rascunho. Se quiser só pausar, desative o bloco.`
            : `A pergunta "${removalTarget?.questions[removal.question]?.text || 'sem texto'}" sai do rascunho. Se quiser só pausar, desative a pergunta.`
        }
        confirmLabel="Remover"
        tone="danger"
        onConfirm={doRemove}
        onCancel={() => setRemoval(null)}
      />
      <ConfirmModal {...guard.modal} message="Você tem alterações neste roteiro que ainda não foram salvas. Se sair agora, elas serão perdidas." />
    </AdminPageTemplate>
  )
}

function BackLink({ onNavigate }: { onNavigate: (href: string) => void }) {
  return (
    <a
      href="/admin/roteiros"
      onClick={e => {
        e.preventDefault()
        onNavigate('/admin/roteiros')
      }}
      className="inline-flex min-h-[48px] items-center gap-1 rounded-lg text-base font-semibold text-primary-dark hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30"
    >
      ← Voltar para os roteiros
    </a>
  )
}
