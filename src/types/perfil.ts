export type Experiencia = {
  cargo: string
  empresa: string
  inicio: string
  fim?: string
  /** "Trabalho aqui atualmente": only then the experience is marked as current */
  atual?: boolean
  descricao?: string
}

export type Formacao = {
  curso: string
  instituicao: string
  anoConclusao?: string
}

export type Perfil = {
  dadosBasicos: {
    nomeCompleto: string
    anoNascimento?: number
    cidade: string
    estado: string
    telefone: string
  }
  experiencias: Experiencia[]
  formacao: Formacao[]
  habilidades: string[]
  /** Área ou profissão (canonical headline); falls back to the first experience role */
  profissao?: string
  preferencias: {
    /** Job type enum (clt | pj | temporario | voluntario); older drafts may hold free text */
    tipoVaga?: string
    localidade?: string
    /** Modality enum (presencial | remoto | hibrido) */
    modalidade?: string
    disponibilidade?: string
  }
  sobreMim?: string
}

export type MetodoPreenchimento = 'pdf' | 'manual' | 'voz' | null

export type RascunhoPerfil = {
  metodo?: MetodoPreenchimento
  perfil: Perfil
  progresso: string
}
