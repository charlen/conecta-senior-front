import { useCallback, useEffect, useId, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { getAiConfig, getAiHistory, resetAiConfig, setAiConfig, type AiConfig, type AiConfigItem, type AiHistoryItem } from '../../services/adminApi'
import { formatDateTime } from '../../utils/adminFormat'
import { VoiceQuickTest } from './VoiceQuickTest'

const SOURCE: Record<string, { label: string; className: string }> = {
  banco: { label: 'Alterado no painel', className: 'bg-blue-100 text-blue-900 border-blue-300' },
  ambiente: { label: 'Do ambiente', className: 'bg-slate-100 text-slate-800 border-slate-300' },
  padrao: { label: 'Padrão do sistema', className: 'bg-slate-50 text-slate-700 border-slate-300' }
}

const HISTORY_ACTION: Record<string, string> = {
  alterar: 'alterou',
  voltar_ambiente: 'voltou ao valor do ambiente',
  forcar_ollama: 'fixou a IA da casa',
  forcar_externo: 'mandou tudo para o externo',
  resetar: 'voltou ao automático'
}

/** Friendly names for 'opcao' values (the value itself stays visible). */
const OPTION_LABEL: Record<string, string> = {
  pt: 'Português',
  en: 'Inglês',
  es: 'Espanhol',
  auto: 'Automático',
  clone: 'Só perfis de voz',
  instruct: 'Sempre a voz descrita'
}
const optionText = (o: string) => (OPTION_LABEL[o] ? `${OPTION_LABEL[o]} (${o})` : o)

const ptNum = (v: string) => v.replace('.', ',')
const show = (it: Pick<AiConfigItem, 'tipo'>, v: string) => (v === '' ? '(vazio)' : it.tipo === 'decimal' ? ptNum(v) : v)
const withUnit = (it: AiConfigItem, v: string) => (v === '' ? '(vazio)' : `${show(it, v)}${it.unidade ? ` ${it.unidade}` : ''}`)

/** Same rules as the backend, so the person sees the problem before sending. */
export function validateConfigValue(it: AiConfigItem, raw: string): string {
  const v = raw.trim()
  if (!v) return 'Preencha um valor. Para usar o valor do ambiente, use "Voltar ao valor do ambiente".'
  if (it.tipo === 'url' && !/^https?:\/\/[^\s/]+/i.test(v)) return 'Use um endereço completo começando com http:// ou https://.'
  if (it.tipo === 'texto' && (/\s/.test(v) || v.length > 100)) return 'Use só o nome do modelo, sem espaços (até 100 letras).'
  if (it.tipo === 'opcao' && it.opcoes.length > 0 && !it.opcoes.includes(v.toLowerCase())) return `Escolha uma das opções: ${it.opcoes.join(', ')}.`
  if (it.tipo === 'frase' && (/[\r\n]/.test(v) || v.length > 200)) return 'Use uma linha só, com até 200 letras.'
  if (it.tipo === 'inteiro' || it.tipo === 'decimal') {
    const n = Number(v.replace(',', '.'))
    if (!Number.isFinite(n)) return 'Digite um número.'
    if (it.tipo === 'inteiro' && !Number.isInteger(n)) return 'Digite um número inteiro, sem vírgula.'
    if ((it.minimo !== undefined && n < it.minimo) || (it.maximo !== undefined && n > it.maximo))
      return `Use um valor entre ${ptNum(String(it.minimo))} e ${ptNum(String(it.maximo))}.`
  }
  return ''
}

function ConfigRow({ it, onSaved, onAskReset }: { it: AiConfigItem; onSaved: (it: AiConfigItem) => void; onAskReset: (it: AiConfigItem) => void }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [askConfirm, setAskConfirm] = useState(false)
  const inputId = useId()
  const errId = useId()
  const src = SOURCE[it.origem]

  const save = async (confirmed = false) => {
    const problem = validateConfigValue(it, value)
    if (problem) {
      setError(problem)
      return
    }
    // Service addresses (CS-1054): a wrong one stops the interview voice, so ask first.
    if (it.confirmar && !confirmed && value.trim() !== it.valor) {
      setAskConfirm(true)
      return
    }
    setAskConfirm(false)
    setSaving(true)
    setError('')
    try {
      onSaved(await setAiConfig(it.chave, value.trim()))
      setEditing(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="py-4" aria-label={it.rotulo}>
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="text-lg font-bold text-slate-900">{it.rotulo}</p>
          <p className="break-all font-mono text-lg text-slate-600">{it.chave}</p>
          {it.ajuda && <p className="mt-1 text-base text-slate-600">{it.ajuda}</p>}
        </div>
        <div className="flex flex-col items-start gap-1 md:items-end md:text-right">
          {it.segredo ? (
            <p className="text-lg font-semibold text-slate-900">{it.configurado ? 'Configurada (oculta)' : 'Não configurada'}</p>
          ) : it.tipo === 'opcao' && it.valor ? (
            <p className="whitespace-nowrap text-lg font-semibold text-slate-900">{optionText(it.valor)}</p>
          ) : (
            <p className="break-all font-mono text-lg font-semibold text-slate-900">{withUnit(it, it.valor)}</p>
          )}
          <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-lg font-bold ${src.className}`}>{it.segredo ? 'Só no ambiente' : src.label}</span>
          {it.origem === 'banco' && (
            <p className="text-lg text-slate-600">
              No ambiente: <span className="font-mono">{withUnit(it, it.valor_ambiente)}</span>
              {it.alterado_em && <> · alterado em {formatDateTime(it.alterado_em)}</>}
            </p>
          )}
        </div>
      </div>

      {it.segredo ? (
        <p className="mt-2 text-base text-slate-600">Por segurança, a chave nunca aparece aqui. Para trocá-la, peça para mudar a variável de ambiente do servidor.</p>
      ) : editing ? (
        <form
          className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          onSubmit={e => {
            e.preventDefault()
            void save()
          }}
          noValidate
        >
          <label htmlFor={inputId} className="block text-base font-semibold text-slate-800">
            Novo valor{it.unidade ? ` (${it.unidade})` : ''}
            {it.minimo !== undefined && it.maximo !== undefined && (
              <span className="font-normal text-slate-600">
                {' '}
                · de {ptNum(String(it.minimo))} a {ptNum(String(it.maximo))}
              </span>
            )}
          </label>
          {it.tipo === 'opcao' && it.opcoes.length > 0 ? (
            <select
              id={inputId}
              value={value}
              onChange={e => setValue(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white p-3 text-lg focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/30"
            >
              {!it.opcoes.includes(value) && <option value={value}>{value || '(escolha)'}</option>}
              {it.opcoes.map(o => (
                <option key={o} value={o}>
                  {optionText(o)}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={inputId}
              value={value}
              onChange={e => setValue(e.target.value)}
              inputMode={it.tipo === 'inteiro' ? 'numeric' : it.tipo === 'decimal' ? 'decimal' : it.tipo === 'url' ? 'url' : 'text'}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white p-3 font-mono text-lg focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/30"
            />
          )}
          {error && (
            <p id={errId} role="alert" className="mt-2 text-base font-semibold text-red-800">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-3">
            <Button size="md" variant="primary" type="submit" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
            <Button
              size="md"
              variant="secondary"
              type="button"
              disabled={saving}
              onClick={() => {
                setEditing(false)
                setError('')
              }}
            >
              Cancelar
            </Button>
          </div>
          <p className="mt-2 text-lg text-slate-600">Vale na hora. O valor salvo aqui passa na frente do valor do ambiente.</p>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-3">
          <Button
            size="md"
            variant="secondary"
            aria-label={`Alterar ${it.rotulo}`}
            onClick={() => {
              setValue(it.tipo === 'decimal' ? ptNum(it.valor) : it.valor)
              setError('')
              setEditing(true)
            }}
          >
            Alterar
          </Button>
          {it.origem === 'banco' && (
            <Button size="md" variant="secondary" aria-label={`Voltar ao valor do ambiente: ${it.rotulo}`} onClick={() => onAskReset(it)}>
              Voltar ao valor do ambiente
            </Button>
          )}
        </div>
      )}
      {it.confirmar && (
        <ConfirmModal
          open={askConfirm}
          title="Trocar o endereço do serviço?"
          message={`${it.rotulo}: passa de ${it.valor || '(vazio)'} para ${value.trim()}. Se estiver errado, a voz da entrevista para de funcionar até alguém corrigir. A mudança fica no histórico.`}
          confirmLabel="Trocar endereço"
          tone="danger"
          onConfirm={() => void save(true)}
          onCancel={() => setAskConfirm(false)}
        />
      )}
    </li>
  )
}

/** Editable AI settings with source, validation, history and "voltar ao valor do ambiente" (CS-1008). */
export function AiConfigPanel({ historyKey = 0, onChanged }: { historyKey?: number; onChanged?: (it: AiConfigItem) => void }) {
  const [config, setConfig] = useState<AiConfig | null>(null)
  const [history, setHistory] = useState<AiHistoryItem[] | null>(null)
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [resetItem, setResetItem] = useState<AiConfigItem | null>(null)
  const [notice, setNotice] = useState<{ tipo: 'ok' | 'erro'; text: string; grupo: AiConfigItem['grupo'] } | null>(null)

  const loadConfig = useCallback(() => {
    setError('')
    getAiConfig()
      .then(setConfig)
      .catch(e => setError(e.message))
  }, [])
  const loadHistory = useCallback(() => {
    setHistoryError('')
    getAiHistory()
      .then(setHistory)
      .catch(e => setHistoryError(e.message))
  }, [])

  useEffect(loadConfig, [loadConfig])
  useEffect(loadHistory, [loadHistory, historyKey])

  const replace = (it: AiConfigItem) => setConfig(c => (c ? { ...c, itens: c.itens.map(x => (x.chave === it.chave ? it : x)) } : c))
  const labelOf = (key: string) => config?.itens.find(i => i.chave === key)
  const saved = (it: AiConfigItem) => {
    replace(it)
    setNotice({ tipo: 'ok', text: `${it.rotulo} agora é ${withUnit(it, it.valor)}.`, grupo: it.grupo })
    loadHistory()
    onChanged?.(it)
  }

  const doReset = async () => {
    const it = resetItem
    setResetItem(null)
    if (!it) return
    try {
      const updated = await resetAiConfig(it.chave)
      replace(updated)
      onChanged?.(updated)
      setNotice({ tipo: 'ok', text: `${updated.rotulo} voltou ao valor do ambiente: ${withUnit(updated, updated.valor)}.`, grupo: updated.grupo })
      loadHistory()
    } catch (e) {
      setNotice({ tipo: 'erro', text: (e as Error).message, grupo: it.grupo })
    }
  }

  const noticeFor = (grupo: AiConfigItem['grupo']) =>
    notice && notice.grupo === grupo ? (
      <p role={notice.tipo === 'erro' ? 'alert' : 'status'} className={`mt-3 rounded-xl border p-3 text-base font-semibold ${notice.tipo === 'erro' ? 'border-red-300 bg-red-50 text-red-900' : 'border-green-300 bg-green-50 text-green-900'}`}>
        {notice.text}
      </p>
    ) : null

  return (
    <>
      {config && config.itens.some(i => i.grupo === 'funcionalidades') && (
        <section aria-labelledby="ia-config-funcionalidades" className="mt-6 rounded-2xl border-2 border-amber-500 bg-white p-5">
          <h2 id="ia-config-funcionalidades" className="text-xl font-bold text-slate-900">
            Funcionalidades: ligar e desligar
          </h2>
          <p className="text-base text-slate-600">
            Plano de reversão: se a IA ou a voz derem problema, escolha &quot;desligado&quot;. Os botões somem do site e o resto (perfil, vagas, compatibilidade)
            continua funcionando. Vale na hora para quem abrir ou recarregar a página.
          </p>
          {noticeFor('funcionalidades')}
          <ul className="mt-2 divide-y divide-slate-100" aria-label="Ligar e desligar funcionalidades">
            {config.itens
              .filter(i => i.grupo === 'funcionalidades')
              .map(it => (
                <ConfigRow key={it.chave} it={it} onSaved={saved} onAskReset={setResetItem} />
              ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ia-config" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 id="ia-config" className="text-xl font-bold text-slate-900">Configurações da IA</h2>
        <p className="text-base text-slate-600">
          O valor do ambiente é a base. Um valor alterado aqui passa na frente e fica salvo no banco; "Voltar ao valor do ambiente" desfaz.
          {config && config.cache_segundos > 0 && <> Outras instâncias da API leem a mudança em até {Math.round(config.cache_segundos / 60)} minutos.</>}
        </p>
        {noticeFor('ia')}
        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
            <p className="text-base font-semibold text-red-900">Não foi possível carregar as configurações</p>
            <p className="text-base text-red-900">{error}</p>
            <Button size="md" variant="secondary" className="mt-2" onClick={loadConfig}>
              Tentar de novo
            </Button>
          </div>
        )}
        {!config && !error && (
          <p className="mt-4 flex items-center gap-3 text-base text-slate-600" role="status">
            <Spinner /> Carregando as configurações…
          </p>
        )}
        {config && config.itens.length === 0 && <p className="mt-4 text-base text-slate-600">Nenhuma configuração disponível.</p>}
        {config && config.itens.some(i => i.grupo === 'ia') && (
          <ul className="mt-2 divide-y divide-slate-100" aria-label="Configurações do modelo de IA">
            {config.itens
              .filter(i => i.grupo === 'ia')
              .map(it => (
                <ConfigRow key={it.chave} it={it} onSaved={saved} onAskReset={setResetItem} />
              ))}
          </ul>
        )}
      </section>

      {config && config.itens.some(i => i.grupo === 'entrevista') && (
        <section aria-labelledby="ia-config-entrevista" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="ia-config-entrevista" className="text-xl font-bold text-slate-900">
            Entrevista: limites e privacidade
          </h2>
          <p className="text-base text-slate-600">
            Quanto cada pessoa pode gravar e por quanto tempo guardamos o que foi dito. Use números inteiros; onde indicado, 0 significa sem limite.
          </p>
          {noticeFor('entrevista')}
          <ul className="mt-2 divide-y divide-slate-100" aria-label="Limites e privacidade da entrevista">
            {config.itens
              .filter(i => i.grupo === 'entrevista')
              .map(it => (
                <ConfigRow key={it.chave} it={it} onSaved={saved} onAskReset={setResetItem} />
              ))}
          </ul>
        </section>
      )}

      {config && config.itens.some(i => i.grupo === 'custo_alertas') && (
        <section aria-labelledby="ia-config-custo" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="ia-config-custo" className="text-xl font-bold text-slate-900">
            Custo e alertas
          </h2>
          <p className="text-base text-slate-600">
            O preço do provedor externo serve só para estimar o custo em "Uso da IA" (use o valor da tabela de preços do provedor; 0 = não configurado). O aviso por e-mail vai
            para os administradores quando a IA passa para o reserva e quando volta.
          </p>
          {noticeFor('custo_alertas')}
          <ul className="mt-2 divide-y divide-slate-100" aria-label="Custo e alertas">
            {config.itens
              .filter(i => i.grupo === 'custo_alertas')
              .map(it => (
                <ConfigRow key={it.chave} it={it} onSaved={saved} onAskReset={setResetItem} />
              ))}
          </ul>
        </section>
      )}

      {config && config.itens.some(i => i.grupo === 'voz') && (
        <section aria-labelledby="ia-config-voz" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="ia-config-voz" className="text-xl font-bold text-slate-900">
            Voz: transcrição e fala
          </h2>
          <p className="text-base text-slate-600">
            Os serviços que ouvem as respostas (transcrição) e leem as perguntas (fala). Trocar aqui vale sem reiniciar o servidor. Os limites de gravação ficam em
            &quot;Entrevista: limites e privacidade&quot;.
          </p>
          {noticeFor('voz')}
          <ul className="mt-2 divide-y divide-slate-100" aria-label="Configurações da voz">
            {config.itens
              .filter(i => i.grupo === 'voz')
              .map(it => (
                <ConfigRow key={it.chave} it={it} onSaved={saved} onAskReset={setResetItem} />
              ))}
          </ul>
          <VoiceQuickTest />
        </section>
      )}

      <section aria-labelledby="ia-historico" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 id="ia-historico" className="text-xl font-bold text-slate-900">Histórico de alterações</h2>
        <p className="text-base text-slate-600">Quem mudou o quê e quando, incluindo as ações manuais.</p>
        {historyError && (
          <p role="alert" className="mt-3 text-base font-semibold text-red-800">
            {historyError}
          </p>
        )}
        {!history && !historyError && (
          <p className="mt-3 flex items-center gap-3 text-base text-slate-600" role="status">
            <Spinner /> Carregando o histórico…
          </p>
        )}
        {history && history.length === 0 && <p className="mt-3 text-base text-slate-600">Nenhuma alteração feita pelo painel até agora.</p>}
        {history && history.length > 0 && (
          <ol className="mt-3 divide-y divide-slate-100" aria-label="Alterações">
            {history.map(h => {
              const it = labelOf(h.chave)
              const fmt = (v: string) => (it ? withUnit(it, v) : v || '(vazio)')
              return (
                <li key={h.id} className="py-2 text-base">
                  <span className="font-semibold">{formatDateTime(h.em)}</span> · <strong>{h.quem || 'alguém'}</strong> {HISTORY_ACTION[h.acao] ?? h.acao}
                  {h.chave && <> {it ? it.rotulo : h.chave}</>}
                  <span className="block text-slate-700">
                    {h.chave ? (
                      <>
                        de <span className="font-mono">{fmt(h.antes)}</span> para <span className="font-mono">{fmt(h.depois)}</span>
                      </>
                    ) : (
                      <>
                        situação: {h.antes} → {h.depois}
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <ConfirmModal
        open={resetItem !== null}
        title="Voltar ao valor do ambiente?"
        message={resetItem ? `${resetItem.rotulo} deixa de usar ${withUnit(resetItem, resetItem.valor)} e volta para ${withUnit(resetItem, resetItem.valor_ambiente)}. A mudança fica no histórico.` : ''}
        confirmLabel="Voltar ao valor do ambiente"
        onConfirm={() => void doReset()}
        onCancel={() => setResetItem(null)}
      />
    </>
  )
}
