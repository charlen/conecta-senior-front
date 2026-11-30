import { useCallback, useEffect, useState } from 'react'
import { PageTemplate } from '../components/templates/PageTemplate'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { aprenderApi, dataBR, duracaoTexto } from '../services/aprenderApi'
import type { Aprender, Curso } from '../types/aprender'

export const APRENDER_PATH = '/aprender'

const linkClass =
  'inline-flex min-h-[48px] items-center rounded-xl border-2 border-[#2563eb] px-4 text-lg font-semibold text-[#1d4ed8] underline-offset-4 hover:underline focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30'

function nivelTexto(nivel: string): string {
  const n = nivel.trim().toLowerCase()
  if (!n) return ''
  return n.charAt(0).toUpperCase() + n.slice(1)
}

/** Um curso: título, instituição, duração e o link para a página oficial (abre em outra aba). */
function CursoCard({ curso, level = 4 }: { curso: Curso; level?: 3 | 4 }) {
  const Title = `h${level}` as const
  const detalhes = ['Gratuito', duracaoTexto(curso.duracao_horas), nivelTexto(curso.nivel), curso.certificado ? 'Com certificado' : ''].filter(Boolean)
  return (
    <li className="rounded-2xl border-2 border-slate-200 p-5">
      <article aria-labelledby={`curso-${curso.id}`}>
        <Title id={`curso-${curso.id}`} className="text-xl font-bold text-slate-900">{curso.titulo}</Title>
        <p className="mt-1 text-lg text-slate-700">{curso.fonte_nome}</p>
        <p className="mt-2 text-lg font-semibold text-green-800">{detalhes.join(' · ')}</p>
        {curso.descricao && <p className="mt-2 text-xl leading-relaxed text-slate-800">{curso.descricao}</p>}
        <a
          href={curso.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${linkClass} mt-4`}
          aria-label={`Ver o curso ${curso.titulo}, ${curso.fonte_nome} (abre em outra aba)`}
        >
          Ver o curso <span aria-hidden="true">&nbsp;↗</span>
        </a>
      </article>
    </li>
  )
}

/** "Aprender algo novo" (Titan #977): cursos curtos e gratuitos para o que as vagas pedem. */
export default function AprenderPage() {
  const [data, setData] = useState<Aprender | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    aprenderApi
      .get()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Não conseguimos buscar os cursos agora.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const verificado = data ? dataBR(data.verificado_em) : ''

  return (
    <PageTemplate>
      <div className="space-y-10">
        <header className="space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900">Aprender algo novo</h1>
          <p className="text-xl md:text-2xl text-slate-700 leading-relaxed">
            Sua experiência já conta muito. Aqui estão cursos curtos, gratuitos e pela internet, de instituições
            conhecidas, para as habilidades que as vagas estão pedindo. Faça no seu ritmo e, ao terminar, coloque no
            seu currículo.
          </p>
        </header>

        {loading && (
          <p className="flex items-center gap-4 text-xl text-slate-800">
            <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
            <span role="status">Procurando cursos para você…</span>
          </p>
        )}

        {!loading && error && (
          <div role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-6">
            <p className="text-xl font-semibold text-slate-900">{error}</p>
            <Button variant="primary" className="mt-4" onClick={load}>Tentar de novo</Button>
          </div>
        )}

        {!loading && data && (
          <>
            <section aria-labelledby="para-voce" className="space-y-6">
              <h2 id="para-voce" className="text-3xl font-bold text-slate-900">O que as vagas para você pedem</h2>
              {data.lacunas.length === 0 ? (
                <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6">
                  <p className="text-xl leading-relaxed text-slate-800">
                    Ainda não encontramos habilidades que faltam no seu perfil para as vagas parecidas com você. Isso
                    pode mudar quando você se candidatar a vagas ou atualizar o perfil. Enquanto isso, veja abaixo
                    alguns cursos para começar.
                  </p>
                </div>
              ) : (
                <ul className="space-y-8">
                  {data.lacunas.map((l, i) => (
                    <li key={l.habilidade}>
                      <section aria-labelledby={`lacuna-${i}`} className="space-y-4 rounded-3xl border-2 border-slate-200 p-6">
                        <h3 id={`lacuna-${i}`} className="text-2xl font-bold text-slate-900">{l.habilidade}</h3>
                        {l.vagas.length > 0 && (
                          <p className="text-xl leading-relaxed text-slate-800">
                            Pedida em: {l.vagas.map(v => v.titulo || 'vaga sem título').join(', ')}.
                          </p>
                        )}
                        {l.aparece_como && (
                          <p className="rounded-2xl border-2 border-green-700 bg-green-50 p-4 text-xl leading-relaxed text-slate-900">
                            Você já mostra isso no currículo como “{l.aparece_como}”. Que tal usar o nome que as vagas
                            usam?{' '}
                            <a href="/melhorar-curriculo" className="font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30">
                              Atualizar com a ajuda da IA
                            </a>
                          </p>
                        )}
                        {l.cursos.length > 0 ? (
                          <ul className="grid gap-4 md:grid-cols-2" aria-label={`Cursos de ${l.habilidade}`}>
                            {l.cursos.map(c => <CursoCard key={c.id} curso={c} />)}
                          </ul>
                        ) : (
                          <p className="text-xl leading-relaxed text-slate-800">
                            Ainda não temos um curso gratuito sobre isso na nossa lista. Vale procurar nos sites indicados
                            no fim da página.
                          </p>
                        )}
                      </section>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {data.para_comecar.length > 0 && (
              <section aria-labelledby="para-comecar" className="space-y-4 border-t-2 border-slate-100 pt-8">
                <h2 id="para-comecar" className="text-3xl font-bold text-slate-900">Para começar</h2>
                <p className="text-xl leading-relaxed text-slate-800">Cursos rápidos que ajudam em qualquer busca de trabalho.</p>
                <ul className="grid gap-4 md:grid-cols-2" aria-label="Cursos para começar">
                  {data.para_comecar.map(c => <CursoCard key={c.id} curso={c} level={3} />)}
                </ul>
              </section>
            )}

            {data.fontes.length > 0 && (
              <section aria-labelledby="mais-cursos" className="space-y-4 border-t-2 border-slate-100 pt-8">
                <h2 id="mais-cursos" className="text-3xl font-bold text-slate-900">Onde encontrar mais cursos gratuitos</h2>
                <ul className="space-y-4">
                  {data.fontes.map(f => (
                    <li key={f.id} className="rounded-2xl border-2 border-slate-200 p-5">
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xl font-bold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
                        aria-label={`${f.nome} (abre em outra aba)`}
                      >
                        {f.nome} <span aria-hidden="true">↗</span>
                      </a>
                      {f.descricao && <p className="mt-2 text-xl leading-relaxed text-slate-800">{f.descricao}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-lg leading-relaxed text-slate-700">
              Os links levam ao site de cada instituição, onde você faz a inscrição.
              {verificado ? ` Conferimos os cursos em ${verificado}; datas e turmas podem mudar.` : ''}
            </p>
          </>
        )}

        <div className="flex flex-col gap-4 border-t-2 border-slate-100 pt-8 md:flex-row md:justify-between">
          <Button variant="secondary" onClick={() => (window.location.href = '/meu-perfil')}>Voltar para o meu perfil</Button>
          <Button variant="secondary" onClick={() => (window.location.href = '/vagas')}>Ver vagas</Button>
        </div>
      </div>
    </PageTemplate>
  )
}
