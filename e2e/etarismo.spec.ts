/**
 * Group "Etarismo" (Titan CS-0968, CS-0969):
 * - "Destacar minha experiência para esta vaga" on /vagas → /melhorar-curriculo?vaga=ID, the
 *   "Ordem das experiências" suggestion (antes/depois, "subiu"), reordering with Subir/Descer;
 * - public /guia-linguagem (empresas e candidatos, "em vez de / prefira" from the backend list);
 * - non-blocking language warning in the job form, with "Trocar por".
 * Prints h01–h07 (see fixtures/shots.ts). Data/handlers: fixtures/etarismoData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { JOB_IDS, candidate, matchedJobs } from './fixtures/data'
import { LANGUAGE_GUIDE, useLanguageLint } from './fixtures/etarismoData'
import { useAiResume } from './fixtures/iaCurriculoData'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const DECISION = 'POST /profiles/me/ai/sugestoes/:id/decisao'
const endsWith = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')
const suggestionsSection = (page: Page) => page.getByRole('region', { name: 'Sugestões para o seu currículo' })

const EXP = {
  analista: { role: 'Analista contábil', company: 'Escritório Souza & Filhos', start: '1988', end: '2005', current: false, description: 'Escrituração de pequenas empresas e declarações de Imposto de Renda.' },
  instrutora: { role: 'Instrutora de informática', company: 'Escola Aprender', start: '2015', end: '2019', current: false, description: 'Aulas de planilhas para adultos.' },
  contadora: { role: 'Contadora sênior', company: 'Indústria Metalúrgica Paulista', start: '2005', end: '', current: true, description: 'Responsável pelo fechamento mensal, obrigações fiscais e treinamento de analistas.' }
}
const LINE = {
  analista: 'Analista contábil — Escritório Souza & Filhos (1988 a 2005)',
  instrutora: 'Instrutora de informática — Escola Aprender (2015 a 2019)',
  contadora: 'Contadora sênior — Indústria Metalúrgica Paulista (2005 a atual)'
}

test.describe('Destacar experiência recente e relevante (CS-0968)', () => {
  test('da vaga para a sugestão de ordem: antes/depois, mudar a ordem e salvar', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    const job = matchedJobs.find(j => j.id === JOB_IDS.contador)!
    api.state.profiles[candidate.id].experiences = [EXP.analista, EXP.instrutora, EXP.contadora]
    api.on('GET /jobs/:id', req => (req.params.id === job.id ? { body: { job: { ...job }, owned: false } } : undefined))
    const order = {
      id: 'sug-ordem',
      tipo: 'etarismo',
      campo: 'experiences_order',
      original: [LINE.analista, LINE.instrutora, LINE.contadora].join('\n'),
      sugerido: [LINE.contadora, LINE.instrutora, LINE.analista].join('\n'),
      explicacao: `Quem lê o currículo presta mais atenção no começo. Colocamos primeiro as experiências dos últimos 15 anos e, entre elas, as que mais combinam com a vaga “${job.title}” (como Contadora sênior). Nenhuma experiência sai do seu currículo: só muda a ordem. Você pode aceitar, mudar a ordem do seu jeito ou recusar.`,
      bloqueada: false
    }
    api.on('POST /profiles/me/ai/sugestoes', req =>
      (req.body as { vaga_id?: string })?.vaga_id === job.id
        ? { status: 201, body: { sessao_id: 'sessao-vaga', modelo: 'regras-etarismo', criado_em: new Date().toISOString(), sugestoes: [order] } }
        : undefined)
    api.on(DECISION, req => {
      if (req.params.id !== order.id) return undefined
      const { texto } = req.body as { texto: string }
      const profile = api.state.profiles[candidate.id]
      const byLine = new Map(profile.experiences.map((e, i) => [[LINE.analista, LINE.instrutora, LINE.contadora][i], e]))
      profile.experiences = texto.split('\n').map(l => byLine.get(l)!)
      return { body: { perfil: profile, versao_id: 'ver-ordem', embedding_atualizado: true } }
    })

    await page.goto('/vagas')
    const card = page.getByRole('article', { name: job.title })
    const link = card.getByRole('link', { name: `Destacar minha experiência para esta vaga: ${job.title}` })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', `/melhorar-curriculo?vaga=${job.id}`)
    await shot(page, info, 'h01-vaga-destacar-experiencia', 'Vagas: link “Destacar minha experiência para esta vaga” no cartão da vaga', {
      element: card,
      change: 'Novo link no cartão da vaga leva à ajuda da IA focada nesta vaga, para destacar as experiências mais recentes e as que combinam com ela. Acessibilidade: só desloca alguns pixels porque o resumo no cartão do perfil ficou maior; esta área não mudou.'
    })

    await link.click()
    await expect(page).toHaveURL(new RegExp(`/melhorar-curriculo\\?vaga=${job.id}$`))
    await expect(page.getByText(`Sugestões para a vaga “${job.title}”.`)).toBeVisible()
    await page.getByRole('button', { name: 'Gerar sugestões para esta vaga' }).click()
    expect(api.lastBody('POST /profiles/me/ai/sugestoes')).toEqual({ vaga_id: job.id })

    const item = suggestionsSection(page).getByRole('article').filter({ has: page.getByRole('heading', { level: 4, name: 'Ordem das experiências' }) })
    await expect(item).toBeVisible()
    await expect(page.getByText('Sugestão 1 de 1', { exact: true })).toBeVisible()
    const lists = item.getByRole('list')
    await expect(lists.nth(0).getByRole('listitem')).toHaveText([LINE.analista, LINE.instrutora, LINE.contadora].map(endsWith))
    await expect(lists.nth(1).getByRole('listitem')).toHaveText([endsWith(`${LINE.contadora}subiu`), endsWith(LINE.instrutora), endsWith(LINE.analista)])
    await expect(item.getByText('Nenhuma experiência sai do seu currículo')).toBeVisible()
    await shot(page, info, 'h02-ia-ordem-experiencias', 'IA no currículo: sugestão de ordem das experiências para a vaga (antes e depois, “subiu”)', {
      element: suggestionsSection(page),
      change: 'Nova sugestão “Ordem das experiências”: as mais recentes e as que combinam com a vaga vão para o começo, sem tirar nenhuma.'
    })

    await item.getByRole('button', { name: 'Mudar a ordem' }).click()
    await expect(item.getByText('Mude a ordem como preferir')).toBeVisible()
    await expect(item.getByRole('button', { name: `Subir: ${LINE.contadora}` })).toBeDisabled()
    await item.getByRole('button', { name: `Subir: ${LINE.analista}` }).click()
    const editor = lists.nth(2).getByRole('listitem')
    await expect(editor).toHaveCount(3)
    for (const [i, l] of [LINE.contadora, LINE.analista, LINE.instrutora].entries()) await expect(editor.nth(i)).toContainText(`${i + 1}. ${l}`)
    await expect(item.getByRole('button', { name: `Subir: ${LINE.analista}` })).toBeFocused()
    await expect(item.getByRole('status').filter({ hasText: 'agora é a 2ª de 3' })).toHaveText(`${LINE.analista} agora é a 2ª de 3.`)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await shot(page, info, 'h03-ia-ordem-mudar', 'IA no currículo: mudar a ordem das experiências com Subir e Descer', {
      element: suggestionsSection(page),
      change: 'Em “Mudar a ordem” a pessoa reorganiza a lista com botões Subir e Descer, sem digitar e sem poder apagar nada.'
    })

    await item.getByRole('button', { name: 'Salvar esta ordem' }).click()
    await expect(page.getByRole('region', { name: 'Pronto! Você revisou todas as sugestões' })).toContainText('1 editada')
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'editar', texto: [LINE.contadora, LINE.analista, LINE.instrutora].join('\n') })
    expect(api.state.profiles[candidate.id].experiences.map(e => e.role)).toEqual(['Contadora sênior', 'Analista contábil', 'Instrutora de informática'])
  })

  test('vaga encerrada: 404 avisa e o próximo pedido é para o currículo todo', async ({ page, api }) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    api.on('GET /jobs/:id', req => (req.params.id === 'vaga-encerrada' ? { status: 404, body: { error: 'job not found' } } : undefined))
    api.on('POST /profiles/me/ai/sugestoes', req =>
      (req.body as { vaga_id?: string })?.vaga_id ? { status: 404, body: { error: 'job_not_found', message: 'Não encontramos esta vaga.' } } : undefined)
    await page.goto('/melhorar-curriculo?vaga=vaga-encerrada')
    await expect(page.getByText('Sugestões para a vaga que você escolheu.')).toBeVisible()
    await page.getByRole('button', { name: 'Gerar sugestões para esta vaga' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Não encontramos esta vaga.' })).toBeVisible()
    await expect(page.getByText('Sugestões para a vaga que você escolheu.')).toHaveCount(0)
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    expect(api.lastBody('POST /profiles/me/ai/sugestoes')).toEqual({})
  })
})

test.describe('Guia de linguagem sem preconceito de idade (CS-0969)', () => {
  test('página pública com orientações e exemplos “em vez de / prefira” da lista do backend', async ({ page, api }, info) => {
    await page.goto('/guia-linguagem')
    await expect(page.getByRole('heading', { level: 1, name: 'Guia de linguagem sem preconceito de idade' })).toBeVisible()
    const empresas = page.getByRole('region', { name: 'Para empresas' })
    const candidatos = page.getByRole('region', { name: 'Para candidatos' })
    const forCompanies = LANGUAGE_GUIDE.termos.filter(t => t.publico !== 'candidato')
    const forCandidates = LANGUAGE_GUIDE.termos.filter(t => t.publico !== 'empresa')
    await expect(empresas.getByRole('article')).toHaveCount(forCompanies.length)
    await expect(candidatos.getByRole('article')).toHaveCount(forCandidates.length)
    const jovem = empresas.getByRole('article', { name: 'jovem', exact: true })
    await expect(jovem.getByText('“Procuramos profissional jovem e dinâmico.”')).toBeVisible()
    await expect(jovem.getByText('“Procuramos profissional com iniciativa e vontade de aprender.”')).toBeVisible()
    await expect(empresas.getByText('Estatuto da Pessoa Idosa, art. 27')).toBeVisible()
    await expect(page.getByText(`Versão da lista de termos: ${LANGUAGE_GUIDE.versao}`)).toBeVisible()
    expect(api.calls).toEqual(['GET /guia-linguagem'])
    await shot(page, info, 'h04-guia-linguagem-topo', 'Guia de linguagem sem preconceito de idade: início da página pública', {
      fullPage: false,
      change: 'Nova página pública com orientações para empresas e candidatos escreverem sem preconceito de idade.'
    })
    await shot(page, info, 'h05-guia-linguagem-empresas', 'Guia de linguagem: parte para empresas, com exemplos “em vez de / prefira”', {
      element: empresas,
      change: 'Exemplos “em vez de / prefira” vêm da lista curada e versionada do backend, a mesma usada no aviso da vaga.'
    })
    await shot(page, info, 'h06-guia-linguagem-candidatos', 'Guia de linguagem: parte para candidatos', {
      element: candidatos,
      change: 'Parte para candidatos: como mostrar o próprio valor sem reforçar estereótipos de idade.'
    })

    // Logged in, the page is still reachable (not sent to the role's home)
    await loginAs(page, 'candidate')
    await page.goto('/guia-linguagem#candidatos')
    await expect(page).toHaveURL(/\/guia-linguagem#candidatos$/)
    await expect(candidatos.getByRole('link', { name: 'ajuda da IA no currículo' })).toHaveAttribute('href', '/melhorar-curriculo')
  })

  test('erro ao carregar os exemplos: aviso e tentar de novo', async ({ page, api }) => {
    let fail = true
    api.on('GET /guia-linguagem', () => (fail ? { status: 503, body: { error: 'down' } } : undefined))
    await page.goto('/guia-linguagem')
    await expect(page.getByRole('alert')).toContainText('Não conseguimos carregar os exemplos agora.')
    await expect(page.getByText('Descreva as tarefas da vaga e o que a pessoa precisa saber fazer', { exact: false })).toBeVisible()
    fail = false
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByRole('region', { name: 'Para empresas' }).getByRole('article').first()).toBeVisible()
  })
})

test.describe('Aviso de linguagem na vaga (CS-0969)', () => {
  test('termos etaristas no título e na descrição: aviso não bloqueante e troca sugerida', async ({ page, api }, info) => {
    await loginAs(page, 'company')
    useLanguageLint(api)
    await page.goto('/vagas/nova')
    await expect(page.getByRole('heading', { level: 2, name: 'A vaga', exact: true })).toBeVisible()
    await page.locator('#job-title').fill('Vendedor jovem')
    await page.locator('#job-description').fill('Buscamos recém-formado, nativo digital, de até 35 anos, para equipe jovem e animada.')
    // the check waits for the person to stop typing
    expect(api.calls).not.toContain('POST /jobs/lint-linguagem')
    await page.clock.runFor(800)
    const notice = page.getByTestId('aviso-linguagem')
    await expect(notice.getByRole('heading', { name: 'Atenção à linguagem: 5 trechos podem afastar profissionais experientes' })).toBeVisible()
    expect(api.lastBody('POST /jobs/lint-linguagem')).toEqual({
      campos: { title: 'Vendedor jovem', description: 'Buscamos recém-formado, nativo digital, de até 35 anos, para equipe jovem e animada.' },
      publico: 'empresa'
    })
    await expect(notice.getByRole('listitem')).toHaveCount(5)
    await expect(notice.getByRole('listitem').first()).toContainText('“jovem” em Título')
    await expect(notice.getByText('É só um aviso: você pode salvar a vaga assim mesmo.', { exact: false })).toBeVisible()
    await expect(notice.getByRole('link', { name: /Ver o guia de linguagem/ })).toHaveAttribute('href', '/guia-linguagem')
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await shot(page, info, 'h07-vaga-aviso-linguagem', 'Nova vaga: aviso de linguagem com termos que afastam profissionais experientes', {
      change: 'Novo aviso não bloqueante no passo “A vaga”: aponta termos como “jovem” e “até 35 anos”, explica o porquê e sugere troca.'
    })

    await notice.getByRole('button', { name: 'Trocar por “pessoa com familiaridade com ferramentas digitais”' }).click()
    await expect(page.locator('#job-description')).toHaveValue('Buscamos recém-formado, pessoa com familiaridade com ferramentas digitais, de até 35 anos, para equipe jovem e animada.')
    await expect(notice.getByRole('listitem')).toHaveCount(4)
    await page.clock.runFor(800)
    await expect(notice.getByRole('heading', { name: /4 trechos/ })).toBeVisible()

    // Not blocking: the form moves on with the warning still there
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Requisitos e habilidades', exact: true })).toBeVisible()
  })

  test('texto sem termos ou verificação fora do ar: nada aparece', async ({ page, api }) => {
    await loginAs(page, 'company')
    api.on('POST /jobs/lint-linguagem', () => ({ status: 503, body: { error: 'down' } }))
    await page.goto('/vagas/nova')
    await page.locator('#job-title').fill('Vendedor jovem')
    await page.clock.runFor(800)
    await expect.poll(() => api.calls.filter(c => c === 'POST /jobs/lint-linguagem').length).toBe(1)
    await expect(page.getByTestId('aviso-linguagem')).toHaveCount(0)
  })
})
