import { Button } from '../atoms/Button'
import { useFeatures } from '../../hooks/useFeatures'

export const AI_RESUME_PATH = '/melhorar-curriculo'

type Props = {
  /** "compact" fits the narrow sidebar of /vagas */
  layout?: 'wide' | 'compact'
  className?: string
}

/** Entry point to "Melhorar meu currículo com IA" (Titan CS-0955). Hidden when the AI is switched off (CS-1019). */
export function AiResumeCta({ layout = 'wide', className = '' }: Props) {
  const { assistente_ia } = useFeatures()
  if (!assistente_ia) return null
  const wide = layout === 'wide'
  return (
    <section
      aria-labelledby="ia-curriculo-cta"
      className={`rounded-3xl border-2 border-[#2563eb] bg-blue-50 p-6 md:p-8 ${wide ? 'md:flex md:items-center md:gap-8' : ''} ${className}`}
    >
      <div className="flex-1">
        <h2 id="ia-curriculo-cta" className="text-2xl font-bold text-slate-900">
          Melhore seu currículo com ajuda da IA
        </h2>
        <p className="mt-2 text-xl leading-relaxed text-slate-800">
          Veja o que falta no seu currículo e receba sugestões de texto. Você decide cada mudança.
        </p>
      </div>
      <Button
        variant="primary"
        className={`mt-5 w-full ${wide ? 'md:mt-0 md:w-auto md:shrink-0' : ''}`}
        onClick={() => (window.location.href = AI_RESUME_PATH)}
      >
        Melhorar meu currículo
      </Button>
    </section>
  )
}
