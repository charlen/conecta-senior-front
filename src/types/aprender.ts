// "Aprender algo novo" (Titan #977): cursos curtos e gratuitos para as lacunas.
// Espelha GET /profiles/me/aprender. Os nomes dos campos são as chaves JSON da API.

export type Curso = {
  id: string
  /** Id da instituição (evg, fbradesco, sebrae...) */
  fonte: string
  /** Nome da instituição, para mostrar */
  fonte_nome: string
  titulo: string
  /** Página oficial do curso (conferida no catálogo do backend) */
  url: string
  duracao_horas: number
  /** iniciante | intermediário | avançado ('' quando a fonte não informa) */
  nivel: string
  certificado: boolean
  descricao: string
}

export type FonteCursos = {
  id: string
  nome: string
  url: string
  descricao: string
}

export type LacunaCursos = {
  habilidade: string
  vagas: { id: string; titulo: string }[]
  /** Como a habilidade já aparece no perfil (ex.: nome antigo) */
  aparece_como?: string
  cursos: Curso[]
}

export type Aprender = {
  lacunas: LacunaCursos[]
  para_comecar: Curso[]
  fontes: FonteCursos[]
  catalogo_versao: string
  /** Data (AAAA-MM-DD) em que os cursos foram conferidos */
  verificado_em: string
}
