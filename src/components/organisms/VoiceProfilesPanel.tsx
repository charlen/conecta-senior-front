/**
 * "Voz da entrevistadora" in /admin/ia (CS-1069; contract CS-1067): which voice the interview
 * uses now, the registered reference voices (listen, use, edit, delete), a "Testar voz"
 * box (/admin/voice/preview) and the form to register a new voice from an audio file.
 */
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { SpeechRateInput } from '../molecules/SpeechRateInput'
import { NewVoiceProfileForm } from './NewVoiceProfileForm'
import { useAudioPlayer } from '../../hooks/useAudioPlayer'
import {
  activateVoiceProfile,
  deactivateVoiceProfiles,
  deleteVoiceProfile,
  getVoiceProfileAudio,
  listVoiceProfiles,
  previewVoice,
  updateVoiceProfile,
  type VoiceProfile,
  type VoiceProfiles
} from '../../services/adminApi'
import { formatDateTime } from '../../utils/adminFormat'

const DEFAULT_TEST = 'Olá! Eu sou a Lia. Vamos conversar com calma sobre a sua experiência?'
const SOURCE_TEXT = {
  env_ref: 'O servidor usa o arquivo de referência configurado na instalação. A voz é a mesma em todas as frases.',
  instruct: 'Nenhuma voz de referência: o serviço cria uma voz feminina genérica, que pode mudar de uma frase para outra. Cadastre e ative uma voz abaixo.'
}

const inputClass = 'min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-primary/30'

function seconds(ms: number): string {
  return ms > 0 ? `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : ''
}

export function VoiceProfilesPanel() {
  const [data, setData] = useState<VoiceProfiles | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<{ id: string; name: string; ref_text: string } | null>(null)
  const [removing, setRemoving] = useState<VoiceProfile | null>(null)
  const [testText, setTestText] = useState(DEFAULT_TEST)
  const [testProfile, setTestProfile] = useState('')
  const [testRate, setTestRate] = useState(1)
  const player = useAudioPlayer()

  const load = useCallback(async () => {
    try {
      const d = await listVoiceProfiles()
      setData(d)
      setLoadError('')
      setTestProfile(id => (id && !d.items.some(p => p.id === id) ? '' : id))
    } catch (e) {
      setLoadError((e as Error).message)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  /** Runs a change, shows its result and reloads the list (the server decides who is active). */
  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      await fn()
      await load()
      setNotice(done)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(null)
    }
  }

  const listen = (p: VoiceProfile) => {
    const key = `ref:${p.id}:${p.updated_at}`
    if (player.playing === key) return player.stop()
    setError('')
    player.play(key, () => getVoiceProfileAudio(p.id)).catch(e => setError(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : 'Não foi possível tocar o áudio.'))
  }

  const test = () => {
    const text = testText.trim()
    if (!text) return setError('Escreva uma frase para testar.')
    const profile = data?.items.find(p => p.id === testProfile)
    const key = `test:${testProfile}:${profile?.updated_at ?? ''}:${testRate}:${text}`
    if (player.playing === key) return player.stop()
    setError('')
    player.play(key, () => previewVoice({ text, profile, speech_rate: testRate })).catch(e => setError(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : 'Não foi possível tocar o teste.'))
  }

  const saveEdit = async () => {
    if (!editing) return
    if (!editing.name.trim() || !editing.ref_text.trim()) return setError('Preencha o nome e o texto falado no áudio.')
    const { id, name, ref_text } = editing
    if (await run(`edit:${id}`, () => updateVoiceProfile(id, { name: name.trim(), ref_text: ref_text.trim() }), `Voz "${name.trim()}" atualizada.`)) {
      player.forget(`ref:${id}:`)
      setEditing(null)
    }
  }

  const doRemove = async () => {
    const p = removing
    setRemoving(null)
    if (!p) return
    player.stop()
    player.forget(`ref:${p.id}:`)
    await run(`del:${p.id}`, () => deleteVoiceProfile(p.id), p.active ? `Voz "${p.name}" excluída. A entrevista voltou para a voz padrão do servidor.` : `Voz "${p.name}" excluída.`)
  }

  const active = data?.items.find(p => p.active)
  const usingDb = data?.active_source === 'db' && !!active

  return (
    <section aria-labelledby="voz-titulo" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 id="voz-titulo" className="text-xl font-bold text-slate-900">
        Voz da entrevistadora
      </h2>
      <p className="text-base text-slate-600">A voz que fala as perguntas na entrevista. Cada voz é feita a partir de um áudio curto de referência, para soar igual em todas as frases.</p>

      {loadError && !data && (
        <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="text-base font-semibold text-red-900">Não foi possível carregar as vozes</p>
          <p className="text-base text-red-900">{loadError}</p>
          <Button size="md" variant="secondary" className="mt-2" onClick={() => void load()}>
            Tentar de novo
          </Button>
        </div>
      )}
      {!data && !loadError && (
        <p className="mt-4 flex items-center gap-3 text-base text-slate-600">
          <Spinner /> Carregando vozes…
        </p>
      )}

      <div aria-live="polite" className="empty:hidden">
        {notice && <p className="mt-4 rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-base font-semibold text-green-900">{notice}</p>}
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-base font-semibold text-red-900">
          {error}
        </p>
      )}

      {data && (
        <>
          <div aria-label="Voz em uso agora" role="group" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Em uso agora</p>
            {usingDb && active ? (
              <>
                <p className="mt-1 text-lg font-bold text-slate-900">{active.name}</p>
                <p className="text-base text-slate-700">Voz cadastrada aqui no painel. Os roteiros com "Voz ativa do sistema" usam esta voz.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="md" variant="secondary" disabled={busy !== null} onClick={() => void run('deactivate', deactivateVoiceProfiles, 'A entrevista voltou para a voz padrão do servidor.')}>
                    Voltar para a voz padrão do servidor
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-1 text-lg font-bold text-slate-900">Voz padrão do servidor</p>
                <p className="text-base text-slate-700">{data.active_source === 'env_ref' ? SOURCE_TEXT.env_ref : SOURCE_TEXT.instruct}</p>
              </>
            )}
          </div>

          <h3 className="mt-6 text-lg font-bold text-slate-900">Vozes cadastradas</h3>
          {data.items.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-4 text-base text-slate-700">Nenhuma voz cadastrada ainda.</p>
          ) : (
            <ul aria-label="Vozes cadastradas" className="mt-2 flex flex-col gap-3">
              {data.items.map(p => {
                const refKey = `ref:${p.id}:${p.updated_at}`
                const isEditing = editing?.id === p.id
                return (
                  <li key={p.id}>
                    <article aria-label={p.name} className={`rounded-xl border p-4 ${p.active ? 'border-green-400 bg-green-50/40' : 'border-slate-200'}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-bold text-slate-900">{p.name}</h4>
                        {p.active && <span className="rounded-full border border-green-300 bg-green-100 px-2.5 py-0.5 text-sm font-bold text-green-900">Em uso</span>}
                      </div>
                      <p className="text-sm text-slate-600">
                        {[seconds(p.duration_ms), p.created_at && `cadastrada em ${formatDateTime(p.created_at)}`, p.created_by && `por ${p.created_by}`].filter(Boolean).join(' · ')}
                      </p>
                      {isEditing && editing ? (
                        <div className="mt-3 flex flex-col gap-3">
                          <div className="flex flex-col gap-1">
                            <label htmlFor={`voz-${p.id}-nome`} className="text-base font-semibold text-slate-800">
                              Nome da voz
                            </label>
                            <input id={`voz-${p.id}-nome`} type="text" maxLength={80} className={`${inputClass} md:max-w-md`} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label htmlFor={`voz-${p.id}-texto`} className="text-base font-semibold text-slate-800">
                              Texto falado no áudio
                            </label>
                            <p id={`voz-${p.id}-texto-dica`} className="text-sm text-slate-600">
                              Exatamente o que foi dito no áudio de referência.
                            </p>
                            <textarea id={`voz-${p.id}-texto`} aria-describedby={`voz-${p.id}-texto-dica`} rows={3} className={inputClass} value={editing.ref_text} onChange={e => setEditing({ ...editing, ref_text: e.target.value })} />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button size="md" variant="primary" disabled={busy !== null} onClick={() => void saveEdit()}>
                              {busy === `edit:${p.id}` ? 'Salvando…' : 'Salvar alterações'}
                            </Button>
                            <Button size="md" variant="secondary" disabled={busy !== null} onClick={() => setEditing(null)}>
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <blockquote className="mt-2 border-l-4 border-slate-300 pl-3 text-base text-slate-800">“{p.ref_text}”</blockquote>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="md" variant="secondary" disabled={player.loading === refKey} aria-label={`${player.loading === refKey ? 'Carregando' : player.playing === refKey ? 'Parar' : 'Ouvir referência'} de ${p.name}`} onClick={() => listen(p)}>
                              {player.loading === refKey ? 'Carregando…' : player.playing === refKey ? 'Parar' : 'Ouvir referência'}
                            </Button>
                            {!p.active && (
                              <Button size="md" variant="primary" disabled={busy !== null} onClick={() => void run(`act:${p.id}`, () => activateVoiceProfile(p.id), `Pronto: a entrevista agora usa a voz "${p.name}".`)}>
                                {busy === `act:${p.id}` ? 'Ativando…' : 'Usar esta voz'}
                              </Button>
                            )}
                            <Button size="md" variant="secondary" disabled={busy !== null} aria-label={`Editar ${p.name}`} onClick={() => setEditing({ id: p.id, name: p.name, ref_text: p.ref_text })}>
                              Editar
                            </Button>
                            <Button size="md" variant="secondary" className="text-red-700" disabled={busy !== null} aria-label={`Excluir ${p.name}`} onClick={() => setRemoving(p)}>
                              Excluir
                            </Button>
                          </div>
                        </>
                      )}
                    </article>
                  </li>
                )
              })}
            </ul>
          )}

          {creating ? (
            <NewVoiceProfileForm
              onCancel={() => setCreating(false)}
              onSaved={p => {
                setCreating(false)
                setError('')
                setNotice(p.active ? `Voz "${p.name}" salva e em uso na entrevista.` : `Voz "${p.name}" salva. Teste e clique em "Usar esta voz" quando quiser.`)
                void load()
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setCreating(true)
                setNotice('')
              }}
              className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-primary px-4 text-lg font-semibold text-primary-dark hover:bg-primary/5 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
            >
              + Cadastrar nova voz
            </button>
          )}

          <form
            aria-labelledby="voz-teste-titulo"
            onSubmit={e => {
              e.preventDefault()
              test()
            }}
            className="mt-6 flex flex-col gap-4 rounded-xl border border-slate-200 p-4"
          >
            <h3 id="voz-teste-titulo" className="text-lg font-bold text-slate-900">
              Testar voz
            </h3>
            <div className="flex flex-col gap-1">
              <label htmlFor="voz-teste-frase" className="text-base font-semibold text-slate-800">
                Frase para testar
              </label>
              <textarea id="voz-teste-frase" rows={2} className={inputClass} value={testText} onChange={e => setTestText(e.target.value)} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="voz-teste-perfil" className="text-base font-semibold text-slate-800">
                  Voz
                </label>
                <select id="voz-teste-perfil" className={inputClass} value={testProfile} onChange={e => setTestProfile(e.target.value)}>
                  <option value="">{usingDb && active ? `Voz em uso agora (${active.name})` : 'Voz em uso agora (padrão do servidor)'}</option>
                  {data.items.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="voz-teste-velocidade" className="text-base font-semibold text-slate-800">
                  Velocidade da fala
                </label>
                <SpeechRateInput id="voz-teste-velocidade" value={testRate} onChange={setTestRate} />
              </div>
            </div>
            {(() => {
              const profile = data.items.find(p => p.id === testProfile)
              const key = `test:${testProfile}:${profile?.updated_at ?? ''}:${testRate}:${testText.trim()}`
              return (
                <div>
                  <Button type="submit" size="md" variant="primary" disabled={player.loading === key}>
                    {player.loading === key ? 'Gerando a fala…' : player.playing === key ? 'Parar' : 'Ouvir o teste'}
                  </Button>
                </div>
              )
            })()}
          </form>
        </>
      )}

      <ConfirmModal
        open={removing !== null}
        title="Excluir esta voz?"
        message={
          removing?.active
            ? `A voz "${removing.name}" está em uso. Depois de excluir, a entrevista volta para a voz padrão do servidor, e os roteiros que escolheram esta voz também.`
            : `A voz "${removing?.name ?? ''}" e o áudio de referência dela serão apagados. Roteiros que escolheram esta voz passam a usar a voz ativa do sistema.`
        }
        confirmLabel="Excluir voz"
        tone="danger"
        onConfirm={() => void doRemove()}
        onCancel={() => setRemoving(null)}
      />
    </section>
  )
}
