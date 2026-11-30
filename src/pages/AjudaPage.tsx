import { useEffect, useRef } from 'react'
import { PageTemplate } from '../components/templates/PageTemplate'
import { LegalLinks } from '../components/molecules/LegalLinks'
import { BackToTop } from '../components/molecules/BackToTop'
import { CONTACT_EMAIL, faqGroups } from '../content/ajuda'

const linkClass =
  'inline-flex items-center min-h-[48px] rounded text-xl font-semibold text-primary underline underline-offset-4 hover:text-blue-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary'

/** /ajuda (CS-1075): perguntas frequentes e contato. Pública, com ou sem login. */
export default function AjudaPage() {
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const previous = document.title
    document.title = 'Ajuda | Conecta Sênior'
    return () => {
      document.title = previous
    }
  }, [])

  const goBack = () => {
    if (window.history.length > 1) window.history.back()
    else window.location.href = '/'
  }

  return (
    <PageTemplate>
      <article className="space-y-10 text-slate-800">
        <header className="space-y-4">
          <p className="text-lg font-semibold uppercase tracking-wider text-primary">Conecta Sênior</p>
          <h1 ref={titleRef} tabIndex={-1} className="text-4xl md:text-5xl font-extrabold text-slate-900 leading-tight focus:outline-none">
            Ajuda
          </h1>
          <p className="text-xl md:text-2xl leading-relaxed text-slate-700">
            Respostas para as dúvidas mais comuns. Toque em uma pergunta para ver a resposta.
          </p>
        </header>

        <nav aria-labelledby="ajuda-temas" className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-6 md:p-8">
          <h2 id="ajuda-temas" className="text-2xl font-bold text-slate-900 mb-3">Temas</h2>
          <ul className="text-xl space-y-1">
            {faqGroups.map(g => (
              <li key={g.id}>
                <a href={`#${g.id}`} className={linkClass}>{g.title}</a>
              </li>
            ))}
            <li>
              <a href="#fale-conosco" className={linkClass}>Fale conosco</a>
            </li>
          </ul>
        </nav>

        {faqGroups.map(group => (
          <section key={group.id} aria-labelledby={group.id} className="space-y-4">
            <h2 id={group.id} tabIndex={-1} className="scroll-mt-8 text-2xl md:text-3xl font-bold text-slate-900 focus:outline-none">
              {group.title}
            </h2>
            <div className="space-y-3">
              {group.items.map(item => (
                <details key={item.question} className="group rounded-2xl border-2 border-slate-200 bg-white open:border-primary/40">
                  <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-xl font-semibold text-slate-900 hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <span aria-hidden="true" className="shrink-0 text-3xl leading-none text-primary transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="space-y-3 px-5 pb-5 text-xl leading-relaxed text-slate-700">
                    {item.answer.map(p => (
                      <p key={p}>{p}</p>
                    ))}
                    {item.link && (
                      <a href={item.link.href} className={linkClass}>{item.link.label}</a>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}

        <section id="fale-conosco" aria-labelledby="fale-conosco-titulo" className="scroll-mt-8 rounded-3xl border-2 border-primary/30 bg-blue-50 p-6 md:p-8 space-y-4">
          <h2 id="fale-conosco-titulo" className="text-2xl md:text-3xl font-bold text-slate-900">Fale conosco</h2>
          <p className="text-xl leading-relaxed text-slate-800">
            Não encontrou o que procurava? Escreva para a nossa equipe. Respondemos por e-mail.
          </p>
          <p className="text-xl text-slate-800">
            E-mail: <strong className="break-all">{CONTACT_EMAIL}</strong>
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Ajuda Conecta Sênior')}`}
            className="inline-flex min-h-[56px] w-full md:w-auto items-center justify-center rounded-2xl bg-[#2563eb] px-8 py-4 text-xl font-semibold text-white shadow-sm hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Escrever um e-mail
          </a>
        </section>

        <footer className="pt-6 border-t border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <button
            type="button"
            onClick={goBack}
            className="min-h-[56px] px-6 rounded-xl border-2 border-slate-300 text-xl font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
          >
            ← Voltar
          </button>
          <LegalLinks />
        </footer>
      </article>
      <BackToTop focusRef={titleRef} />
    </PageTemplate>
  )
}
