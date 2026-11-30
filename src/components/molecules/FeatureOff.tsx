import type { ReactNode } from 'react'
import { PageTemplate } from '../templates/PageTemplate'
import { Spinner } from '../atoms/Spinner'
import { useFeatures } from '../../hooks/useFeatures'
import type { FeatureName } from '../../services/featuresApi'

const TEXT: Record<FeatureName, { title: string; body: string }> = {
  assistente_ia: {
    title: 'A ajuda da IA está desligada no momento',
    body: 'Seu perfil, as vagas e a compatibilidade continuam funcionando normalmente. Tente de novo mais tarde.'
  },
  entrevista: {
    title: 'A entrevista por voz está desligada no momento',
    body: 'Você pode atualizar o seu perfil digitando ou enviando o currículo em PDF.'
  }
}

const linkClass =
  'inline-flex min-h-[56px] items-center justify-center rounded-2xl border-2 border-[#2563eb] px-6 text-xl font-semibold text-[#1d4ed8] hover:bg-blue-50 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30'

/** Aviso curto no lugar de uma tela desligada (CS-1019), com caminhos que continuam funcionando. */
export function FeatureOffNotice({ feature }: { feature: FeatureName }) {
  const t = TEXT[feature]
  return (
    <PageTemplate>
      <section aria-labelledby="funcionalidade-desligada" className="space-y-6" data-testid={`desligado-${feature}`}>
        <h1 id="funcionalidade-desligada" className="text-3xl md:text-4xl font-extrabold text-slate-900">
          {t.title}
        </h1>
        <p className="text-xl md:text-2xl leading-relaxed text-slate-700">{t.body}</p>
        <div className="flex flex-col gap-4 md:flex-row">
          <a href="/vagas" className={linkClass}>Ver as vagas</a>
          {feature === 'entrevista' ? (
            <a href="/comecar/passo/1" className={linkClass}>Preencher digitando</a>
          ) : (
            <a href="/meu-perfil" className={linkClass}>Ir para o meu perfil</a>
          )}
        </div>
      </section>
    </PageTemplate>
  )
}

/**
 * Mostra a tela só se a funcionalidade estiver ligada. Espera a resposta de /features antes de
 * montar a tela (para ela não chamar a API desligada), com um "Carregando" curto.
 */
export function FeatureGate({ feature, children }: { feature: FeatureName; children: ReactNode }) {
  const f = useFeatures()
  if (!f.loaded) {
    return (
      <PageTemplate>
        <p role="status" className="flex items-center gap-3 text-xl text-slate-700">
          <Spinner role="presentation" aria-hidden="true" /> Carregando…
        </p>
      </PageTemplate>
    )
  }
  if (!f[feature]) return <FeatureOffNotice feature={feature} />
  return <>{children}</>
}
