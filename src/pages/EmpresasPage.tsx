import { useEffect } from 'react'
import { PageTemplate } from '../components/templates/PageTemplate'
import { LegalLinks } from '../components/molecules/LegalLinks'
import { CONTACT_EMAIL } from '../content/ajuda'

const primaryCta =
  'inline-flex min-h-[56px] w-full sm:w-auto items-center justify-center rounded-2xl bg-[#2563eb] px-8 py-4 text-xl font-semibold text-white shadow-sm hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary'
const secondaryCta =
  'inline-flex min-h-[56px] w-full sm:w-auto items-center justify-center rounded-2xl border-2 border-slate-300 bg-white px-8 py-4 text-xl font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary'

const steps = [
  {
    title: 'Cadastre a empresa',
    text: 'Use o e-mail da empresa e confirme com o código que enviamos. Depois informe o nome, o CNPJ e um contato.'
  },
  {
    title: 'Publique suas vagas',
    text: 'Descreva a vaga com suas palavras. O sistema entende o texto e já procura as pessoas com experiência parecida.'
  },
  {
    title: 'Encontre e converse',
    text: 'Veja quem se candidatou e quem o sistema sugere, do mais compatível para o menos, e demonstre interesse.'
  }
]

const benefits = [
  'Profissionais com 60 anos ou mais, com experiência de verdade e vontade de trabalhar.',
  'Compatibilidade calculada pelo conteúdo do currículo e da vaga, não por palavras-chave.',
  'O contato da pessoa é liberado quando ela se candidata ou aceita o seu interesse.',
  'Guia de linguagem para escrever vagas sem afastar quem tem mais idade.'
]

/** /empresas (CS-1081): public page for recruiters, explaining the product and calling to sign up. */
export default function EmpresasPage() {
  useEffect(() => {
    const previous = document.title
    document.title = 'Para empresas | Conecta Sênior'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <PageTemplate>
      <article className="space-y-12 text-slate-800">
        <header className="space-y-5">
          <p className="text-lg font-semibold uppercase tracking-wider text-primary">Conecta Sênior para empresas</p>
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 leading-tight">
            Contrate a experiência de quem já fez muito
          </h1>
          <p className="text-xl md:text-2xl leading-relaxed text-slate-700">
            Publique suas vagas e encontre profissionais 60+ compatíveis com o que você precisa.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a href="/empresas/cadastro" className={primaryCta}>Cadastrar minha empresa</a>
            <a href="/entrar" className={secondaryCta}>Já tenho conta: entrar</a>
          </div>
        </header>

        <section aria-labelledby="como-funciona" className="space-y-5">
          <h2 id="como-funciona" className="text-2xl md:text-3xl font-bold text-slate-900">Como funciona</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border-2 border-slate-200 bg-white p-6 space-y-2">
                <p aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-2xl font-extrabold text-primary">{i + 1}</p>
                <h3 className="text-xl font-bold text-slate-900">{s.title}</h3>
                <p className="text-lg leading-relaxed text-slate-700">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="por-que" className="space-y-4">
          <h2 id="por-que" className="text-2xl md:text-3xl font-bold text-slate-900">Por que contratar pelo Conecta Sênior</h2>
          <ul className="space-y-3 text-xl leading-relaxed">
            {benefits.map(b => (
              <li key={b} className="flex gap-3">
                <span aria-hidden="true" className="mt-1 text-primary font-bold">✓</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
          <p className="text-lg">
            <a href="/guia-linguagem" className="inline-flex items-center min-h-[48px] rounded font-semibold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Ver o guia de linguagem sem viés de idade
            </a>
          </p>
        </section>

        <section aria-labelledby="comecar" className="rounded-3xl border-2 border-primary/30 bg-blue-50 p-6 md:p-8 space-y-4">
          <h2 id="comecar" className="text-2xl md:text-3xl font-bold text-slate-900">Pronto para começar?</h2>
          <p className="text-xl leading-relaxed text-slate-800">
            O cadastro leva poucos minutos. Dúvidas? Escreva para <strong className="break-words">{CONTACT_EMAIL}</strong>.
          </p>
          <a href="/empresas/cadastro" className={primaryCta}>Cadastrar minha empresa</a>
        </section>

        <footer className="pt-6 border-t border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <a href="/" className={secondaryCta}>← Página inicial</a>
          <LegalLinks />
        </footer>
      </article>
    </PageTemplate>
  )
}
