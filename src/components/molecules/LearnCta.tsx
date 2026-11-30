import { Button } from '../atoms/Button'
import { useFeatures } from '../../hooks/useFeatures'

/** Entrada para "Aprender algo novo" (Titan #977): cursos gratuitos para o que as vagas pedem. */
export function LearnCta({ className = '' }: { className?: string }) {
  const { assistente_ia } = useFeatures() // CS-1019: some com a IA desligada
  if (!assistente_ia) return null
  return (
    <section aria-labelledby="aprender-cta" className={`rounded-3xl border-2 border-green-700 bg-green-50 p-6 md:flex md:items-center md:gap-8 md:p-8 ${className}`}>
      <div className="flex-1">
        <h2 id="aprender-cta" className="text-2xl font-bold text-slate-900">Aprenda algo novo, de graça</h2>
        <p className="mt-2 text-xl leading-relaxed text-slate-800">
          Cursos curtos e gratuitos para as habilidades que as vagas estão pedindo.
        </p>
      </div>
      <Button variant="secondary" className="mt-5 w-full border-2 border-green-700 md:mt-0 md:w-auto md:shrink-0" onClick={() => (window.location.href = '/aprender')}>
        Ver cursos gratuitos
      </Button>
    </section>
  )
}
