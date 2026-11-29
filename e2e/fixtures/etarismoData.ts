/**
 * Data and handlers of the "Etarismo" group (e2e/etarismo.spec.ts, Titan CS-0968 / CS-0969).
 *
 * LANGUAGE_GUIDE is a copy of conecta-senior-backend internal/domain/linguagem/termos.json
 * (guia-linguagem-v1) without the regexes, as served by GET /guia-linguagem. When the backend
 * list changes, copy it again (only the fields below).
 *
 * The default mock (mockApi.ts) answers POST /jobs/lint-linguagem with no findings, so other
 * groups' job form prints don't change; `useLanguageLint(api)` turns on a small linter with
 * the terms used in the specs.
 */
import type { GuideTerm, LanguageGuide, LintFinding } from '../../src/types/languageGuide'
import type { MockApi } from './mockApi'

export const LANGUAGE_GUIDE: LanguageGuide = {
  "versao": "guia-linguagem-v1",
  "termos": [
    {
      "id": "limite-idade",
      "termo": "até 35 anos / entre 25 e 40 anos",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Limite de idade afasta pessoas experientes e, na maioria das vagas, é proibido por lei. Diga o que a pessoa precisa saber fazer.",
      "em_vez_de": "Vendedor(a) de até 35 anos.",
      "prefira": "Vendedor(a) com experiência em atendimento ao cliente.",
      "alternativas": [
        "retirar a idade",
        "descrever as atividades e o que a pessoa precisa saber"
      ]
    },
    {
      "id": "faixa-etaria",
      "termo": "faixa etária / idade máxima",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Pedir uma idade é julgar a pessoa antes de conhecer o trabalho dela. A lei proíbe fixar limite máximo de idade na contratação, salvo quando a natureza do cargo exige.",
      "em_vez_de": "Faixa etária: 20 a 30 anos.",
      "prefira": "Requisitos: experiência com rotinas administrativas e uso de planilhas.",
      "alternativas": [
        "retirar a faixa etária",
        "listar os requisitos do cargo"
      ]
    },
    {
      "id": "jovem-ambiente",
      "termo": "equipe jovem / ambiente jovem",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Diz para quem tem mais idade que não é bem-vindo. Descreva como é trabalhar aí.",
      "em_vez_de": "Venha fazer parte da nossa equipe jovem.",
      "prefira": "Venha fazer parte de uma equipe colaborativa e diversa.",
      "alternativas": [
        "equipe colaborativa",
        "ambiente diverso",
        "equipe que gosta de aprender junta"
      ],
      "troca": "equipe colaborativa"
    },
    {
      "id": "jovem",
      "termo": "jovem",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Fala da idade da pessoa, não do trabalho. Pessoas de qualquer idade podem ter disposição e vontade de aprender.",
      "em_vez_de": "Procuramos profissional jovem e dinâmico.",
      "prefira": "Procuramos profissional com iniciativa e vontade de aprender.",
      "alternativas": [
        "com iniciativa",
        "com vontade de aprender",
        "com disposição para o dia a dia da vaga"
      ]
    },
    {
      "id": "recem-formado",
      "termo": "recém-formado",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Quem se formou agora pode ter qualquer idade, mas o termo costuma ser lido como “só para jovens”. Diga o que a vaga exige de formação e experiência.",
      "em_vez_de": "Vaga para recém-formados em Administração.",
      "prefira": "Vaga para pessoas com formação em Administração. Não exigimos experiência anterior.",
      "alternativas": [
        "com formação em (área)",
        "não exigimos experiência anterior"
      ]
    },
    {
      "id": "nativo-digital",
      "termo": "nativo digital",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "“Nativo digital” é uma forma de dizer “jovem”. Diga quais ferramentas a pessoa vai usar.",
      "em_vez_de": "Buscamos nativo digital.",
      "prefira": "Buscamos pessoa com familiaridade com ferramentas digitais, como e-mail, planilhas e WhatsApp.",
      "alternativas": [
        "com familiaridade com ferramentas digitais",
        "que use e-mail, planilhas e redes sociais no trabalho"
      ],
      "troca": "pessoa com familiaridade com ferramentas digitais"
    },
    {
      "id": "geracao",
      "termo": "geração Z / millennial",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Escolher uma geração é escolher uma faixa de idade. Descreva o jeito de trabalhar que você procura.",
      "em_vez_de": "Perfil geração Z, conectado.",
      "prefira": "Perfil que se comunica bem por canais digitais.",
      "alternativas": [
        "que se comunica bem por canais digitais",
        "que gosta de testar novas ferramentas"
      ]
    },
    {
      "id": "sangue-novo",
      "termo": "sangue novo",
      "publico": "empresa",
      "nivel": "evitar",
      "por_que": "Sugere que pessoas com mais tempo de carreira não trazem ideias novas. Diga o que você quer que a pessoa traga.",
      "em_vez_de": "Queremos sangue novo no time.",
      "prefira": "Queremos novas ideias e outras formas de olhar para o trabalho.",
      "alternativas": [
        "novas ideias",
        "outros pontos de vista"
      ],
      "troca": "novas ideias"
    },
    {
      "id": "inicio-carreira",
      "termo": "início de carreira",
      "publico": "empresa",
      "nivel": "atencao",
      "por_que": "Pode ser lido como “só para jovens”. Se a vaga é para quem está começando na área, diga isso: pessoas de qualquer idade mudam de área.",
      "em_vez_de": "Vaga para quem está em início de carreira.",
      "prefira": "Vaga para quem está começando na área, em qualquer fase da vida.",
      "alternativas": [
        "para quem está começando na área",
        "não exigimos experiência anterior"
      ],
      "troca": "começando na área"
    },
    {
      "id": "energia",
      "termo": "cheio de energia",
      "publico": "empresa",
      "nivel": "atencao",
      "por_que": "Costuma ser usado como sinônimo de juventude. Diga qual é o ritmo real da vaga.",
      "em_vez_de": "Profissional cheio de energia.",
      "prefira": "Profissional que gosta de rotina movimentada, com atendimento a muitos clientes por dia.",
      "alternativas": [
        "que gosta de rotina movimentada",
        "com disposição para (atividade)"
      ]
    },
    {
      "id": "superqualificado",
      "termo": "superqualificado",
      "publico": "empresa",
      "nivel": "atencao",
      "por_que": "Muitas vezes é usado para recusar pessoas mais velhas. Experiência a mais não é defeito: diga o que a vaga oferece e espera.",
      "em_vez_de": "Não aceitamos candidatos superqualificados.",
      "prefira": "A vaga é de nível júnior, com salário de R$ X. Pessoas com mais experiência são bem-vindas.",
      "alternativas": [
        "descrever o nível e o salário da vaga"
      ]
    },
    {
      "id": "terceira-idade",
      "termo": "terceira idade / melhor idade",
      "publico": "ambos",
      "nivel": "evitar",
      "por_que": "Coloca a idade no centro, e não o que a pessoa sabe fazer.",
      "em_vez_de": "Vaga para a terceira idade.",
      "prefira": "Vaga aberta a profissionais com experiência.",
      "alternativas": [
        "profissionais com experiência",
        "pessoas 60+ (quando for um programa de inclusão)"
      ],
      "troca": "profissionais com experiência"
    },
    {
      "id": "idoso",
      "termo": "idoso",
      "publico": "ambos",
      "nivel": "atencao",
      "por_que": "Em currículo e em vaga, fale da experiência e das habilidades, não da idade. (Em vagas de cuidado, “pessoa idosa” descreve o público atendido e pode ficar.)",
      "em_vez_de": "Sou idoso, mas ainda trabalho bem.",
      "prefira": "Organizo a rotina do setor e treino colegas novos.",
      "alternativas": [
        "falar do que você faz bem",
        "pessoa idosa (quando for o público atendido)"
      ]
    },
    {
      "id": "aposentado",
      "termo": "aposentado",
      "publico": "candidato",
      "nivel": "atencao",
      "por_que": "Não é preciso contar no currículo. Se quiser, fale do que você faz hoje e do que quer fazer.",
      "em_vez_de": "Aposentado, procuro uma ocupação.",
      "prefira": "Profissional de vendas com experiência em atendimento, disponível para meio período.",
      "alternativas": [
        "disponível para meio período",
        "em busca de nova oportunidade"
      ]
    },
    {
      "id": "senhor-experiente",
      "termo": "experiente senhor(a)",
      "publico": "candidato",
      "nivel": "evitar",
      "por_que": "Chama atenção para a idade. Mostre a experiência pelo que você fez.",
      "em_vez_de": "Senhora experiente em vendas.",
      "prefira": "Vendedora com experiência em atendimento e fidelização de clientes.",
      "alternativas": [
        "profissional com experiência em (área)"
      ]
    },
    {
      "id": "anos-de-experiencia",
      "termo": "mais de 30 anos de experiência",
      "publico": "candidato",
      "nivel": "atencao",
      "por_que": "O número de anos faz o leitor calcular a sua idade. Mostre o que você sabe fazer e os resultados.",
      "em_vez_de": "Mais de 35 anos de experiência em compras.",
      "prefira": "Ampla experiência em compras, com negociação de contratos com fornecedores.",
      "alternativas": [
        "ampla experiência em (área)",
        "sólida experiência em (área)"
      ],
      "troca": "ampla experiência"
    },
    {
      "id": "apesar-idade",
      "termo": "apesar da idade",
      "publico": "candidato",
      "nivel": "evitar",
      "por_que": "Pedir desculpas pela idade enfraquece o seu currículo. Fale com segurança do que você faz bem.",
      "em_vez_de": "Apesar da idade, aprendo rápido.",
      "prefira": "Aprendo rápido: em 2023 aprendi a usar o sistema de vendas da loja em uma semana.",
      "alternativas": [
        "dar um exemplo do que você aprendeu"
      ]
    },
    {
      "id": "velha-guarda",
      "termo": "da velha guarda / à moda antiga",
      "publico": "ambos",
      "nivel": "atencao",
      "por_que": "Reforça a ideia de que a pessoa está presa ao passado. Fale dos valores ou do método de forma direta.",
      "em_vez_de": "Profissional da velha guarda.",
      "prefira": "Profissional cuidadoso, que confere cada detalhe do trabalho.",
      "alternativas": [
        "cuidadoso com os detalhes",
        "comprometido com prazos"
      ]
    }
  ]
}

const term = (id: string): GuideTerm => LANGUAGE_GUIDE.termos.find(t => t.id === id)!

/** Simple stand-in for linguagem.Lint (case-insensitive, first occurrence per term). */
const PATTERNS: [string, RegExp][] = [
  ['jovem-ambiente', /(?:equipe|time|ambiente)\s+jovem/i],
  ['jovem', /jovem/i],
  ['recem-formado', /rec[eé]m-formad[oa]s?/i],
  ['nativo-digital', /nativ[oa]s?\s+digita(?:l|is)/i],
  ['limite-idade', /at[eé]\s+\d{2}\s+anos/i]
]

export function lintText(campo: string, text: string): LintFinding[] {
  const taken: [number, number][] = []
  const out: { at: number; finding: LintFinding }[] = []
  for (const [id, re] of PATTERNS) {
    const m = re.exec(text)
    if (!m) continue
    const a = m.index
    const b = a + m[0].length
    if (taken.some(([x, y]) => a < y && x < b)) continue
    taken.push([a, b])
    const t = term(id)
    out.push({ at: a, finding: { campo, termo_id: id, termo: t.termo, nivel: t.nivel, trecho: m[0], por_que: t.por_que, alternativas: t.alternativas, ...(t.troca ? { troca: t.troca } : {}) } })
  }
  return out.sort((x, y) => x.at - y.at).map(x => x.finding)
}

export function useLanguageLint(api: MockApi) {
  api.on('POST /jobs/lint-linguagem', req => {
    if (!req.user) return { status: 401, body: { error: 'missing token' } }
    const campos = ((req.body ?? {}) as { campos?: Record<string, string> }).campos ?? {}
    const achados = ['title', 'description'].filter(k => campos[k]).flatMap(k => lintText(k, campos[k]))
    return { body: { versao: LANGUAGE_GUIDE.versao, achados } }
  })
}
