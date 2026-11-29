// Guia de linguagem sem viés de idade (Titan CS-0969).
// Mirrors GET /guia-linguagem and POST /jobs/lint-linguagem (keys in Portuguese = JSON keys).

export type GuideAudience = 'empresa' | 'candidato'

export type GuideTerm = {
  id: string
  /** How the term is shown ("até 35 anos / entre 25 e 40 anos") */
  termo: string
  publico: GuideAudience | 'ambos'
  /** "evitar": reinforces a stereotype or is forbidden; "atencao": depends on the context */
  nivel: 'evitar' | 'atencao'
  por_que: string
  em_vez_de: string
  prefira: string
  alternativas: string[]
  /** Drop-in replacement for the found text, when there is one */
  troca?: string
}

export type LanguageGuide = { versao: string; termos: GuideTerm[] }

export type LintFinding = {
  /** Field the text came from ("title", "description") */
  campo: string
  termo_id: string
  termo: string
  nivel: 'evitar' | 'atencao'
  /** Exact text found, as written */
  trecho: string
  por_que: string
  alternativas: string[]
  troca?: string
}

export type LintResult = { versao: string; achados: LintFinding[] }
