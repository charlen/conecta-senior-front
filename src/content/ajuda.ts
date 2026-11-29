import { LEGAL_CONTACT_EMAIL } from './legal'

/**
 * Página /ajuda (CS-1075): perguntas frequentes em linguagem simples e contato.
 * O e-mail vem de VITE_CONTACT_EMAIL; sem ele, usamos o e-mail já publicado na
 * Política de Privacidade. Não há telefone de atendimento: não mostre um.
 */
export const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL || '').trim() || LEGAL_CONTACT_EMAIL

export type FaqItem = {
  question: string
  /** Um parágrafo por item */
  answer: string[]
  /** Link opcional ao fim da resposta */
  link?: { href: string; label: string }
}

export type FaqGroup = {
  id: string
  title: string
  items: FaqItem[]
}

export const faqGroups: FaqGroup[] = [
  {
    id: 'para-quem-procura-trabalho',
    title: 'Para quem procura trabalho',
    items: [
      {
        question: 'Como faço meu cadastro?',
        answer: [
          'Na página inicial, toque em "Começar minha jornada" e informe seu e-mail. Enviamos um código para o seu e-mail; é só digitar o código para confirmar.',
          'Depois você monta seu perfil profissional do jeito mais confortável: enviando seu currículo em PDF, respondendo às perguntas digitando ou respondendo falando.'
        ],
        link: { href: '/cadastro', label: 'Criar minha conta' }
      },
      {
        question: 'Como a inteligência artificial me ajuda?',
        answer: [
          'A inteligência artificial (IA) lê o seu currículo, organiza a sua experiência, transforma a sua fala em texto e mostra quais vagas combinam mais com você.',
          'Ela também pode sugerir melhorias no texto do seu currículo. Você confere cada sugestão e decide se aceita, muda ou recusa. Nada é alterado sem a sua aprovação.'
        ]
      },
      {
        question: 'A inteligência artificial pode inventar coisas sobre mim?',
        answer: [
          'Não. A IA só usa o que você escreveu, enviou ou falou. Ela não acrescenta empregos, cursos, datas ou habilidades que você não informou.',
          'Mesmo assim, tudo passa pela sua revisão antes de ir para o perfil. Se algo estiver errado, é só corrigir.'
        ]
      },
      {
        question: 'Como funciona a entrevista por voz?',
        answer: [
          'Uma entrevistadora virtual faz perguntas sobre a sua experiência, uma de cada vez. Você ouve a pergunta e responde falando, como numa conversa. Pode pular perguntas e parar quando quiser.',
          'No fim, mostramos o que entendemos da conversa. Você confere e escolhe o que vai para o seu perfil. Não perguntamos a sua idade.'
        ]
      },
      {
        question: 'Como me candidato a uma vaga?',
        answer: [
          'Em "Vagas sugeridas", as vagas aparecem da mais para a menos compatível com o seu perfil. Toque em "Candidatar-me" na vaga que interessar e confirme.',
          'A empresa passa a ver seu perfil, com nome, telefone e e-mail, para entrar em contato. Para isso, seu perfil precisa estar completo.'
        ],
        link: { href: '/vagas', label: 'Ver vagas sugeridas' }
      },
      {
        question: 'Onde vejo as vagas em que me candidatei? Posso desistir?',
        answer: [
          'Em "Minhas candidaturas" estão todas as vagas em que você se candidatou, com a data e a situação da vaga: aberta, pausada ou encerrada.',
          'Para desistir, toque em "Desistir da candidatura" e confirme. A empresa deixa de ver você como candidato para aquela vaga.'
        ],
        link: { href: '/minhas-candidaturas', label: 'Ver minhas candidaturas' }
      },
      {
        question: 'Mudei meu perfil. As vagas sugeridas mudam também?',
        answer: [
          'Sim. Ao salvar o perfil, recalculamos quais vagas combinam com você. Na maioria das vezes isso acontece na hora; se demorar, em poucos minutos as vagas sugeridas já estão atualizadas.'
        ],
        link: { href: '/meu-perfil', label: 'Ir para meu perfil' }
      }
    ]
  },
  {
    id: 'para-empresas',
    title: 'Para empresas',
    items: [
      {
        question: 'Como a empresa se cadastra?',
        answer: [
          'Na tela de cadastro, escolha a opção de empresa e informe o e-mail. Depois de confirmar o código enviado por e-mail, preencha os dados da empresa (nome, CNPJ e site).'
        ],
        link: { href: '/cadastro', label: 'Cadastrar minha empresa' }
      },
      {
        question: 'Como publico uma vaga?',
        answer: [
          'Em "Minhas vagas", toque em "Nova vaga" e descreva a função, o local, a modalidade e as habilidades desejadas. Você pode pausar ou encerrar a vaga quando quiser.'
        ]
      },
      {
        question: 'Como encontro candidatos?',
        answer: [
          'Em cada vaga, mostramos as pessoas que se candidataram e também os perfis mais compatíveis com a descrição da vaga. A compatibilidade é calculada pela IA a partir da experiência de cada pessoa, sem considerar a idade.'
        ]
      }
    ]
  },
  {
    id: 'privacidade-e-dados',
    title: 'Privacidade e seus dados',
    items: [
      {
        question: 'Quem vê os meus dados?',
        answer: [
          'As empresas cadastradas veem o seu perfil profissional quando ele é compatível com uma vaga ou quando você se candidata. Não vendemos seus dados e não enviamos propaganda.',
          'Gravações de voz servem só para gerar o texto e não ficam guardadas depois disso.'
        ],
        link: { href: '/privacidade', label: 'Ler a Política de Privacidade' }
      },
      {
        question: 'Como apago meus dados?',
        answer: [
          `Você pode corrigir quase tudo em "Meu perfil". Para apagar a sua conta e os seus dados, escreva para ${CONTACT_EMAIL} usando o e-mail da sua conta. Apagamos em até 30 dias, exceto o que a lei nos obriga a manter.`
        ]
      }
    ]
  }
]
