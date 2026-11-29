import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { CompatBadge } from '../components/molecules/CompatBadge'
import { ProfileField, inputClass } from '../components/molecules/ProfileField'
import { RecruiterPageTemplate } from '../components/templates/RecruiterPageTemplate'
import { candidateSearchApi, CandidateSearchError } from '../services/candidateSearchApi'
import type { SearchCandidate, SearchFilters, SearchResponse } from '../types/candidateSearch'
import { UFS } from '../types/candidate'
import { LAST_SEARCH_KEY, MIN_PERCENT_OPTIONS, companyInterestLabel } from '../utils/interest'
import { modalityLabel } from '../utils/jobLabels'

const EMPTY_FILTERS: SearchFilters = { city: '', state: '', modality: '', area: '' }
const MAX_SKILLS = 6

type Form = SearchFilters & { q: string; minPercent: number }

function formFromUrl(): Form {
  const p = new URLSearchParams(window.location.search)
  const min = Number(p.get('min') ?? 0)
  return {
    q: p.get('q') ?? '',
    city: p.get('cidade') ?? '',
    state: p.get('uf') ?? '',
    modality: p.get('modalidade') ?? '',
    area: p.get('area') ?? '',
    minPercent: MIN_PERCENT_OPTIONS.some(o => o.value === min) ? min : 0
  }
}

/** Keeps the search in the address (pt-BR names), so "Voltar" and reloading keep the results. */
function urlFor(f: Form): string {
  const p = new URLSearchParams()
  if (f.q.trim()) p.set('q', f.q.trim())
  if (f.city.trim()) p.set('cidade', f.city.trim())
  if (f.state) p.set('uf', f.state)
  if (f.modality) p.set('modalidade', f.modality)
  if (f.area.trim()) p.set('area', f.area.trim())
  if (f.minPercent) p.set('min', String(f.minPercent))
  const qs = p.toString()
  return `/empresa/buscar${qs ? `?${qs}` : ''}`
}

function rememberSearch(url: string) {
  try {
    sessionStorage.setItem(LAST_SEARCH_KEY, url)
  } catch {
    /* storage blocked: the profile falls back to /empresa/buscar */
  }
}

function countLabel(n: number): string {
  if (n === 1) return '1 pessoa encontrada, da mais compatível para a menos'
  return `${n} pessoas encontradas, da mais compatível para a menos`
}

function ResultCard({ c, position }: { c: SearchCandidate; position: number }) {
  const name = c.full_name || 'Candidato sem nome'
  const location = [c.city, c.state].filter(Boolean).join(' / ')
  const status = companyInterestLabel(c.interest_status, c.contact_released)
  const headingId = `resultado-${c.profile_id}`
  const extra = c.skills.length - MAX_SKILLS
  return (
    <article aria-labelledby={headingId} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-4" data-testid="search-result">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-slate-500">{position}º mais compatível</p>
          <h2 id={headingId} className="text-xl font-bold text-slate-900 break-words">{name}</h2>
          {c.headline && <p className="text-base text-slate-700">{c.headline}</p>}
          <p className="text-sm text-slate-600">
            {[location, c.modality ? `Prefere ${modalityLabel(c.modality).toLowerCase()}` : ''].filter(Boolean).join(' · ')}
          </p>
          {status && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-0.5 text-sm font-semibold text-primary-dark">
              {status}
            </p>
          )}
        </div>
        <CompatBadge percent={c.percent} />
      </div>
      {c.summary && <p className="text-base text-slate-700 leading-relaxed">{c.summary}</p>}
      {c.skills.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Habilidades">
          {c.skills.slice(0, MAX_SKILLS).map(s => (
            <li key={s} className="px-3 py-1 rounded-full bg-slate-100 text-sm text-slate-800">{s}</li>
          ))}
          {extra > 0 && <li className="px-3 py-1 text-sm text-slate-500">e mais {extra}</li>}
        </ul>
      )}
      <div className="border-t border-slate-100 pt-4">
        <a
          href={`/empresa/candidatos/${encodeURIComponent(c.profile_id)}`}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2563eb] px-5 py-2.5 text-base font-semibold text-white shadow-sm hover:brightness-95 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
          aria-label={`Ver perfil de ${name}`}
        >
          Ver perfil
        </a>
      </div>
    </article>
  )
}

export default function BuscarCandidatosPage() {
  const initial = useRef(formFromUrl())
  const [form, setForm] = useState<Form>(initial.current)
  const [qError, setQError] = useState('')
  const [data, setData] = useState<SearchResponse | null>(null)
  const [error, setError] = useState<{ message: string; status: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const resultsRef = useRef<HTMLHeadingElement>(null)

  const run = useCallback(async (f: Form) => {
    setLoading(true)
    setError(null)
    try {
      const res = await candidateSearchApi.search(f.q, f, f.minPercent)
      setData(res)
    } catch (err) {
      setData(null)
      const status = err instanceof CandidateSearchError ? err.status : 0
      setError({ message: err instanceof Error ? err.message : 'Não conseguimos buscar candidatos agora.', status })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initial.current.q.trim().length >= 3) {
      rememberSearch(window.location.pathname + window.location.search)
      void run(initial.current)
    }
  }, [run])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(prev => ({ ...prev, [key]: value }))

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (form.q.trim().length < 3) {
      setQError('Descreva quem você procura com pelo menos 3 letras.')
      document.getElementById('busca-texto')?.focus()
      return
    }
    setQError('')
    const url = urlFor(form)
    window.history.replaceState(null, '', url)
    rememberSearch(url)
    void run(form).then(() => resultsRef.current?.focus())
  }

  const clearFilters = () => {
    const next = { ...form, ...EMPTY_FILTERS, minPercent: 0 }
    setForm(next)
    const url = urlFor(next)
    window.history.replaceState(null, '', url)
    rememberSearch(url)
    void run(next)
  }

  const hasFilters = Boolean(form.city || form.state || form.modality || form.area || form.minPercent)

  return (
    <RecruiterPageTemplate current="/empresa/buscar">
      <div className="space-y-6">
        <header className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-2">
          <p className="text-sm font-semibold text-primary">Busca por compatibilidade</p>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Buscar candidatos</h1>
          <p className="text-base text-slate-600">
            Escreva com suas palavras quem você procura. Comparamos o texto com o perfil de cada pessoa e mostramos as mais compatíveis primeiro.
          </p>
          <p className="text-sm text-slate-500">
            Para proteger os candidatos, e-mail, telefone e foto só aparecem depois que a pessoa aceitar o seu interesse.
          </p>
        </header>

        <form onSubmit={submit} noValidate className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-5" aria-label="Buscar candidatos">
          <ProfileField id="busca-texto" label="Quem você procura?" required size="md" error={qError}
            hint="Ex.: pessoa com experiência em atendimento ao cliente e caixa, que goste de trabalhar com público.">
            {a => (
              <textarea {...a} rows={3} maxLength={500} value={form.q} onChange={e => set('q', e.target.value)}
                className={`${inputClass(qError, 'md')} min-h-[96px]`} />
            )}
          </ProfileField>

          <fieldset className="space-y-4">
            <legend className="text-base font-bold text-slate-800">Filtros <span className="text-sm font-normal text-slate-600">(opcionais)</span></legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ProfileField id="busca-cidade" label="Cidade" size="md" hideRequirement>
                {a => <input {...a} type="text" value={form.city} onChange={e => set('city', e.target.value)} className={inputClass(undefined, 'md')} />}
              </ProfileField>
              <ProfileField id="busca-uf" label="Estado" size="md" hideRequirement>
                {a => (
                  <select {...a} value={form.state} onChange={e => set('state', e.target.value)} className={inputClass(undefined, 'md')}>
                    <option value="">Todos</option>
                    {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                  </select>
                )}
              </ProfileField>
              <ProfileField id="busca-modalidade" label="Modalidade" size="md" hideRequirement>
                {a => (
                  <select {...a} value={form.modality} onChange={e => set('modality', e.target.value)} className={inputClass(undefined, 'md')}>
                    <option value="">Qualquer</option>
                    <option value="presencial">Presencial</option>
                    <option value="remoto">Remoto</option>
                    <option value="hibrido">Híbrido</option>
                  </select>
                )}
              </ProfileField>
              <ProfileField id="busca-area" label="Área ou profissão" size="md" hideRequirement>
                {a => <input {...a} type="text" placeholder="Ex.: contabilidade" value={form.area} onChange={e => set('area', e.target.value)} className={inputClass(undefined, 'md')} />}
              </ProfileField>
            </div>
            {form.modality && <p className="text-sm text-slate-600">Quem não informou preferência de modalidade também aparece.</p>}
          </fieldset>

          <div role="group" aria-labelledby="busca-min-label" className="space-y-2">
            <p id="busca-min-label" className="text-base font-bold text-slate-800">Compatibilidade mínima</p>
            <div className="flex flex-wrap gap-2">
              {MIN_PERCENT_OPTIONS.map(o => (
                <Button key={o.value} type="button" size="md" aria-pressed={form.minPercent === o.value}
                  variant={form.minPercent === o.value ? 'primary' : 'secondary'} onClick={() => set('minPercent', o.value)}>
                  {o.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {hasFilters && <Button type="button" size="md" variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}
            <Button type="submit" size="md" variant="primary" disabled={loading}>{loading ? 'Buscando…' : 'Buscar'}</Button>
          </div>
        </form>

        <section aria-labelledby="resultados-titulo" className="space-y-4">
          <h2 id="resultados-titulo" ref={resultsRef} tabIndex={-1} className="sr-only">Resultados</h2>

          {loading && (
            <div className="flex items-center justify-center gap-3 py-12 text-base text-slate-700" role="status">
              <Spinner /> Procurando as pessoas mais compatíveis…
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-base font-bold text-red-900">{error.status === 503 ? 'Busca indisponível no momento' : 'Algo deu errado'}</p>
                <p className="mt-0.5 text-sm text-red-800">{error.message}</p>
              </div>
              {error.status === 401 ? (
                <Button size="md" variant="primary" onClick={() => (window.location.href = '/entrar')}>Entrar novamente</Button>
              ) : error.status !== 403 && error.status !== 422 ? (
                <Button size="md" variant="primary" onClick={() => submit()}>Tentar novamente</Button>
              ) : null}
            </div>
          )}

          {!loading && !error && !data && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center space-y-2" data-testid="search-initial">
              <p className="text-lg font-bold text-slate-900">Comece descrevendo a pessoa que você procura</p>
              <p className="mx-auto max-w-lg text-base text-slate-600">
                Fale da experiência, das tarefas e do jeito de trabalhar. Quanto mais detalhes, melhor a comparação.
              </p>
            </div>
          )}

          {!loading && data && data.total === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center space-y-3" data-testid="search-empty">
              <p className="text-lg font-bold text-slate-900">Nenhuma pessoa encontrada com esses critérios</p>
              <p className="mx-auto max-w-lg text-base text-slate-600">
                Tente descrever de outro jeito, diminuir a compatibilidade mínima ou tirar algum filtro.
              </p>
              {hasFilters && <Button size="md" variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}
            </div>
          )}

          {!loading && data && data.total > 0 && (
            <>
              <p className="text-base font-semibold text-slate-800" data-testid="search-count">{countLabel(data.total)}</p>
              <p className="text-sm text-slate-500">
                A compatibilidade compara o seu texto com o perfil de cada pessoa. Use como ponto de partida para a conversa.
              </p>
              {data.candidates.map((c, i) => <ResultCard key={c.profile_id} c={c} position={i + 1} />)}
            </>
          )}
        </section>
      </div>
    </RecruiterPageTemplate>
  )
}
