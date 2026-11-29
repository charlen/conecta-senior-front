/**
 * Guia de linguagem sem preconceito de idade (/guia-linguagem), public (Titan CS-0969).
 * Orientations are written here; the "em vez de / prefira" examples come from the curated,
 * versioned list of the backend (GET /guia-linguagem), the same one used by the job form
 * warning and by the AI résumé assistant.
 */
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { LegalLinks } from '../components/molecules/LegalLinks'
import { PageTemplate } from '../components/templates/PageTemplate'
import { languageGuideApi } from '../services/languageGuideApi'
import type { GuideAudience, GuideTerm, LanguageGuide } from '../types/languageGuide'

const ORIENTACOES: Record<GuideAudience, string[]> = {
  empresa: [
    'Descreva as tarefas da vaga e o que a pessoa precisa saber fazer, não a idade que você imagina para ela.',
    'Não coloque limite de idade. A lei proíbe fixar idade máxima na contratação, salvo quando a natureza do cargo exige (Estatuto da Pessoa Idosa, art. 27).',
    'Troque palavras como “jovem” e “nativo digital” pelas atividades e ferramentas reais do dia a dia.',
    'Diga que pessoas com experiência são bem-vindas. Isso aumenta o número de bons candidatos.'
  ],
  candidato: [
    'Comece pelas experiências mais recentes e pelas que combinam com a vaga. As mais antigas podem ficar resumidas, sem sair do currículo.',
    'Fale do que você faz e dos resultados que alcançou, e não do tempo de carreira.',
    'Você não precisa informar o ano de nascimento nem se desculpar pela idade.',
    'Mostre que continua aprendendo: cite cursos, sistemas e ferramentas que usa hoje.'
  ]
}

const SECOES: { publico: GuideAudience; id: string; titulo: string; intro: string }[] = [
  { publico: 'empresa', id: 'empresas', titulo: 'Para empresas', intro: 'Como escrever anúncios de vaga que atraem profissionais de todas as idades.' },
  { publico: 'candidato', id: 'candidatos', titulo: 'Para candidatos', intro: 'Como mostrar o seu valor no currículo sem reforçar estereótipos de idade.' }
]

const of = (terms: GuideTerm[], publico: GuideAudience) => terms.filter(t => t.publico === publico || t.publico === 'ambos')

function TermCard({ t }: { t: GuideTerm }) {
  return (
    <article aria-labelledby={`termo-${t.id}`} className="rounded-3xl border-2 border-slate-200 bg-white p-5 md:p-6">
      <h4 id={`termo-${t.id}`} className="text-xl font-bold text-slate-900">
        {t.termo}
        {t.nivel === 'atencao' && (
          <span className="ml-3 inline-block rounded-full border border-slate-400 bg-slate-100 px-3 py-0.5 align-middle text-base font-semibold text-slate-800">
            Depende do contexto
          </span>
        )}
      </h4>
      <p className="mt-2 text-xl leading-relaxed text-slate-800">{t.por_que}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-red-700 bg-red-50 p-4">
          <p className="text-lg font-bold uppercase tracking-wide text-red-900"><span aria-hidden="true">✕ </span>Em vez de</p>
          <p className="mt-1 text-xl leading-relaxed text-slate-900">“{t.em_vez_de}”</p>
        </div>
        <div className="rounded-2xl border-2 border-green-700 bg-green-50 p-4">
          <p className="text-lg font-bold uppercase tracking-wide text-green-900"><span aria-hidden="true">✓ </span>Prefira</p>
          <p className="mt-1 text-xl leading-relaxed text-slate-900">“{t.prefira}”</p>
        </div>
      </div>
    </article>
  )
}

export default function GuiaLinguagemPage() {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [guide, setGuide] = useState<LanguageGuide | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const previous = document.title
    document.title = 'Guia de linguagem sem preconceito de idade | Conecta Sênior'
    return () => {
      document.title = previous
    }
  }, [])

  useEffect(() => {
    setError(null)
    languageGuideApi
      .getGuide()
      .then(setGuide)
      .catch(err => setError((err as Error).message || 'erro'))
  }, [attempt])

  const goBack = () => {
    if (window.history.length > 1) window.history.back()
    else window.location.href = '/'
  }

  return (
    <PageTemplate>
      <article className="space-y-10 text-slate-800">
        <header className="space-y-4">
          <p className="text-lg font-semibold uppercase tracking-wider text-primary">Conecta Sênior</p>
          <h1 ref={titleRef} tabIndex={-1} className="text-4xl font-extrabold leading-tight text-slate-900 focus:outline-none md:text-5xl">
            Guia de linguagem sem preconceito de idade
          </h1>
          <p className="text-xl leading-relaxed text-slate-700 md:text-2xl">
            Palavras aproximam ou afastam pessoas. Este guia mostra como escrever vagas e currículos que valorizam o que cada pessoa sabe fazer, em qualquer idade.
          </p>
        </header>

        <nav aria-labelledby="guia-sumario" className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 md:p-8">
          <h2 id="guia-sumario" className="mb-3 text-2xl font-bold text-slate-900">Escolha a sua parte</h2>
          <ul className="flex flex-col gap-2 text-xl md:flex-row md:gap-8">
            {SECOES.map(s => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-flex min-h-[48px] items-center rounded py-2 text-primary underline underline-offset-4 hover:text-blue-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  {s.titulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {SECOES.map(s => (
          <section key={s.id} aria-labelledby={s.id} className="space-y-6">
            <div>
              <h2 id={s.id} tabIndex={-1} className="scroll-mt-8 text-3xl font-bold text-slate-900 focus:outline-none">{s.titulo}</h2>
              <p className="mt-2 text-xl leading-relaxed text-slate-700">{s.intro}</p>
            </div>
            <ul className="list-disc space-y-3 pl-7 text-xl leading-relaxed">
              {ORIENTACOES[s.publico].map(o => <li key={o}>{o}</li>)}
            </ul>
            {s.publico === 'candidato' && (
              <p className="text-xl leading-relaxed">
                A <a href="/melhorar-curriculo" className="font-semibold text-primary underline underline-offset-4">ajuda da IA no currículo</a> segue
                este guia e sugere colocar primeiro as suas experiências mais recentes e as que combinam com a vaga. Você decide cada mudança.
              </p>
            )}

            <h3 className="text-2xl font-bold text-slate-900">Exemplos: em vez de / prefira</h3>
            {!guide && !error && (
              <p className="flex items-center gap-4 text-xl text-slate-800" aria-busy="true"><Spinner /> Carregando exemplos…</p>
            )}
            {error && s.publico === 'empresa' && (
              <div role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-5">
                <p className="text-xl text-red-900">Não conseguimos carregar os exemplos agora. As orientações acima continuam valendo.</p>
                <Button variant="secondary" className="mt-4 w-full md:w-auto" onClick={() => setAttempt(a => a + 1)}>Tentar de novo</Button>
              </div>
            )}
            {error && s.publico !== 'empresa' && (
              <p className="text-xl text-slate-800">Os exemplos não carregaram. Use “Tentar de novo” na parte para empresas.</p>
            )}
            {guide && of(guide.termos, s.publico).length === 0 && (
              <p className="text-xl text-slate-800">Ainda não há exemplos para esta parte.</p>
            )}
            {guide && (
              <div className="space-y-4">
                {of(guide.termos, s.publico).map(t => <TermCard key={t.id} t={t} />)}
              </div>
            )}
          </section>
        ))}

        <footer className="flex flex-col gap-4 border-t border-slate-200 pt-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <button
              type="button"
              onClick={goBack}
              className="min-h-[56px] cursor-pointer rounded-xl border-2 border-slate-300 px-6 text-xl font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              ← Voltar
            </button>
            {guide?.versao && <p className="text-lg text-slate-600">Versão da lista de termos: {guide.versao}</p>}
          </div>
          <LegalLinks />
        </footer>
      </article>
    </PageTemplate>
  )
}
