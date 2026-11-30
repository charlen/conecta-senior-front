/**
 * Acessibilidade (WCAG 2.2 AA + necessidades 60+) das telas públicas e do candidato.
 *
 * Roda o axe-core (tags wcag2a, wcag2aa, wcag21aa, wcag22aa) em cada tela, nos estados
 * principais (carregado, vazio, erro, formulário com erro, diálogo aberto), em desktop e no
 * celular, com a mesma API simulada das outras specs. Também confere a navegação por teclado
 * nos fluxos-chave: ordem do Tab, foco visível, foco preso no diálogo e de volta ao gatilho.
 *
 * Sem prints: a spec só reprova quando o axe acha violação ou o teclado não funciona.
 * Exceções ficam em `EXCEPTIONS`, sempre com o motivo.
 */
import AxeBuilder from '@axe-core/playwright'
import { writeFileSync } from 'node:fs'
import type { Page, TestInfo } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { fillPassword } from './fixtures/forms'
import { JOB_IDS, VALID_CODE, candidate } from './fixtures/data'
import { fakeSpeaker, useInterview } from './fixtures/entrevistaData'
import { useAiResume } from './fixtures/iaCurriculoData'
import { useAprender } from './fixtures/aprenderData'
import { usePreparo } from './fixtures/preparoData'
import { seedReceived, useCandidateSearchLikeBackend } from './fixtures/empresaCandidatosData'
import { useProfileValidation } from './fixtures/candidatoData'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

// WCAG 2.2 AA + boas práticas do axe (um h1 por tela, conteúdo dentro de landmarks, ordem dos títulos),
// que fazem diferença para quem usa leitor de tela.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

/**
 * Público 60+ (RNF-02): alvos de toque com pelo menos 48x48 px (seção 4 e 8 do PLANO.md) (links dentro de um texto
 * ficam de fora, como no WCAG 2.5.8) e nenhum texto menor que 16 px.
 */
async function sizes(page: Page) {
  return page.evaluate(({ minTarget, minFont }) => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.opacity !== '0'
    }
    const describe = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.textContent || (el as HTMLInputElement).value || el.getAttribute('aria-label') || '').trim().slice(0, 50)}"`
    const small: string[] = []
    for (const el of Array.from(document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], summary'))) {
      if (!visible(el)) continue
      const cs = getComputedStyle(el)
      // Inline link inside a sentence: exempt (WCAG 2.5.8 "inline").
      if (el.tagName === 'A' && cs.display === 'inline') continue
      let r = el.getBoundingClientRect()
      const input = el as HTMLInputElement
      if (el.tagName === 'INPUT' && (input.type === 'checkbox' || input.type === 'radio')) {
        const label = input.closest('label') ?? (input.id ? document.querySelector(`label[for="${input.id}"]`) : null)
        if (label) r = label.getBoundingClientRect()
      }
      if (r.height < minTarget || r.width < minTarget) small.push(`${describe(el)} ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    const tiny: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const seen = new Set<Element>()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || seen.has(el) || !n.textContent?.trim()) continue
      seen.add(el)
      if (!visible(el) || el.closest('[aria-hidden="true"], .sr-only, script, style')) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      if (size < minFont) tiny.push(`${describe(el)} ${size}px`)
    }
    return { small, tiny }
  }, { minTarget: 48, minFont: 16 })
}

/** Regras desligadas de propósito (motivo ao lado). Vazio = nenhuma exceção. */
const EXCEPTIONS: string[] = []

async function axe(page: Page, info: TestInfo, label: string) {
  // The fixture freezes the clock; axe-core waits on timers, so time has to run while it checks.
  await page.clock.resume()
  // Colors caught half-way through a `transition-all` (e.g. a button leaving `disabled:opacity-50`)
  // gave false contrast failures: wait for transitions, as shots.ts does.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )
  const results = await new AxeBuilder({ page }).withTags(TAGS).disableRules(EXCEPTIONS).analyze()
  const found = results.violations.map(v => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map(n => ({ target: n.target.join(' '), summary: n.failureSummary?.split('\n').slice(0, 3).join(' | '), html: n.html.slice(0, 160) }))
  }))
  if (found.length) {
    await info.attach(`axe-${label}`, { body: JSON.stringify(found, null, 2), contentType: 'application/json' })
    writeFileSync(info.outputPath(`axe-${label}.json`), JSON.stringify(found, null, 2))
  }
  expect.soft(found, `violações do axe em "${label}"`).toEqual([])
  const { small, tiny } = await sizes(page)
  if (small.length || tiny.length) writeFileSync(info.outputPath(`sizes-${label}.json`), JSON.stringify({ small, tiny }, null, 2))
  expect.soft(small, `alvos de toque menores que 48 px em "${label}"`).toEqual([])
  expect.soft(tiny, `textos menores que 16 px em "${label}"`).toEqual([])
}

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name })
const jobCard = (page: Page, title: string) => page.locator('article').filter({ has: page.getByRole('heading', { level: 3, name: title, exact: true }) })
const dialog = (page: Page) => page.getByRole('alertdialog')

test.describe('A11y: telas públicas', () => {
  test('landing, ajuda, privacidade, termos e guia de linguagem', async ({ page }, info) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Começar minha jornada' })).toBeVisible()
    await axe(page, info, 'landing')

    for (const [path, title] of [
      ['/ajuda', /Ajuda|Perguntas/],
      ['/privacidade', /Privacidade/],
      ['/termos', /Termos/],
      ['/guia-linguagem', /linguagem/i],
      ['/empresas', /./]
    ] as const) {
      await page.goto(path)
      await expect(h1(page, title)).toBeVisible()
      await axe(page, info, path.slice(1))
    }
  })

  test('cadastro: tipo, e-mail com erro, senha com erro e código', async ({ page }, info) => {
    await page.goto('/cadastro')
    await expect(heading(page, 'Como você quer usar o Conecta Sênior?')).toBeVisible()
    await axe(page, info, 'cadastro-tipo')
    await page.getByRole('button', { name: /Quero encontrar um trabalho/ }).click()
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await page.getByLabel('E-mail').fill('maria.silva')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByLabel('E-mail')).toBeFocused()
    await axe(page, info, 'cadastro-email-erro')
    await page.getByLabel('E-mail').fill('carlos.nunes@example.com')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(heading(page, 'Crie uma senha')).toBeVisible()
    await fillPassword(page, 'Senha', 'girassol-1958')
    await fillPassword(page, 'Digite a senha de novo', 'girassol-1959')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(page.getByText('As duas senhas não estão iguais.', { exact: false })).toBeVisible()
    await axe(page, info, 'cadastro-senha-erro')
    await fillPassword(page, 'Digite a senha de novo', 'girassol-1958')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(heading(page, 'Digite o código que enviamos')).toBeVisible()
    await page.getByLabel('Código de 6 números').fill('111111')
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
    await expect(page.getByText(/Código incorreto/)).toBeVisible()
    await axe(page, info, 'cadastro-codigo-erro')
  })

  test('entrar: e-mail, código, senha com erro; verificar e confira seu e-mail', async ({ page }, info) => {
    await page.goto('/entrar')
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await axe(page, info, 'entrar-email')
    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await expect(page.getByText('Digite seu e-mail para continuar.')).toBeVisible()
    await axe(page, info, 'entrar-email-vazio')
    await page.getByLabel('E-mail').fill(candidate.email)
    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await expect(heading(page, 'Digite o código que enviamos')).toBeVisible()
    await axe(page, info, 'entrar-codigo')
    await page.getByRole('button', { name: 'Voltar' }).first().click()
    await page.getByRole('button', { name: 'Prefiro entrar com minha senha' }).click()
    await expect(heading(page, 'Entrar com senha')).toBeVisible()
    await page.getByLabel('E-mail').fill(candidate.email)
    await fillPassword(page, 'Senha', 'senha-errada')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page.getByText(/E-mail ou senha incorretos/)).toBeVisible()
    await axe(page, info, 'entrar-senha-erro')

    await page.goto('/confira-seu-email')
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'confira-seu-email')
    await page.getByRole('button', { name: 'Reenviar e-mail' }).click()
    await expect(page.locator('#email-error')).toBeVisible()
    await axe(page, info, 'confira-seu-email-erro')
    await page.goto(`/confira-seu-email?email=${encodeURIComponent(candidate.email)}`)
    await expect(page.getByRole('button', { name: /^Reenviar e-mail em/ })).toBeDisabled()
    await axe(page, info, 'confira-seu-email-espera')
    await page.goto('/verificar?token=abc')
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'verificar')
  })
})

test.describe('A11y: candidato', () => {
  test('começar: método, passos do formulário, revisão e confirmado', async ({ page, api }, info) => {
    await loginAs(page, 'newCandidate')
    useProfileValidation(api)
    await page.goto('/comecar/metodo')
    await expect(h1(page, 'Como você prefere preencher?')).toBeVisible()
    await axe(page, info, 'comecar-metodo')
    await page.getByRole('button', { name: /Preencher digitando/ }).click()
    await expect(heading(page, 'Passo 1 de 7')).toBeVisible()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.locator('#nome-error')).toBeVisible()
    await axe(page, info, 'comecar-passo-1-erro')
    await page.getByLabel('Nome completo (obrigatório)', { exact: true }).fill('João Batista Pereira')
    for (let n = 2; n <= 7; n++) {
      await page.getByRole('button', { name: 'Continuar' }).click()
      await expect(heading(page, `Passo ${n} de 7`)).toBeVisible()
      await axe(page, info, `comecar-passo-${n}`)
    }
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page).toHaveURL(/\/comecar\/revisao$/)
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'comecar-revisao')

    await page.goto('/comecar/curriculo')
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'comecar-curriculo')
    await page.goto('/comecar/voz')
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'comecar-voz')
    await page.goto('/comecar/confirmado')
    await expect(page.locator('h1')).toBeVisible()
    await axe(page, info, 'comecar-confirmado')
  })

  test('entrevista: consentimento, pergunta e responder digitando', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    useInterview(api)
    await page.goto('/comecar/entrevista')
    await expect(h1(page, 'Entrevista por voz')).toBeVisible()
    await expect(page.getByRole('checkbox').first()).toBeVisible()
    await axe(page, info, 'entrevista-consentimento')
  })

  test('entrevista: pergunta e responder digitando com erro', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await expect(page.getByRole('heading', { level: 2, name: 'Pergunta 1 de 3' })).toBeVisible()
    await axe(page, info, 'entrevista-pergunta')
    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await page.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(page.getByRole('alert')).toHaveText('Escreva sua resposta antes de enviar.')
    await axe(page, info, 'entrevista-digitando-erro')
  })

  test('vagas: lista, diálogo de candidatura, vazia e erro', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    const auxiliar = jobCard(page, 'Auxiliar administrativo')
    await expect(auxiliar).toBeVisible()
    await axe(page, info, 'vagas-lista')
    await auxiliar.getByRole('button', { name: 'Candidatar-me' }).click()
    await expect(dialog(page)).toBeVisible()
    await axe(page, info, 'vagas-dialogo')
    await dialog(page).getByRole('button', { name: 'Sim, quero me candidatar' }).click()
    await expect(auxiliar.getByText('Você se candidatou a esta vaga')).toBeVisible()
    await axe(page, info, 'vagas-candidatou')

    api.state.matchedJobs = []
    await page.reload()
    await expect(page.getByText(/nenhuma vaga/i).first()).toBeVisible()
    await axe(page, info, 'vagas-vazia')
    api.on('GET /match/me', () => ({ status: 500, body: { error: 'x' } }))
    await page.reload()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await axe(page, info, 'vagas-erro')
  })

  test('preparar candidatura', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    usePreparo(api, { consent: true, saved: true, letter: true })
    await page.goto(`/vagas/${JOB_IDS.auxiliar}/preparar`)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.getByText(/Carregando|Preparando/)).toHaveCount(0)
    await axe(page, info, 'preparar')
  })

  test('meu perfil e minhas candidaturas', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useInterview(api)
    await page.goto('/meu-perfil')
    await expect(page.getByRole('navigation', { name: 'Neste perfil' })).toBeVisible()
    await axe(page, info, 'meu-perfil')

    await page.goto('/minhas-candidaturas')
    await expect(h1(page, 'Minhas candidaturas')).toBeVisible()
    await axe(page, info, 'minhas-candidaturas')
  })

  test('melhorar currículo: consentimento, perfil hoje e sugestões', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAiResume(api)
    useAprender(api)
    await page.goto('/melhorar-curriculo')
    await expect(page.getByRole('heading', { level: 2, name: 'Antes de começar' })).toBeVisible()
    await axe(page, info, 'melhorar-consentimento')
  })

  test('melhorar currículo: sugestões uma de cada vez e todas', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    useAprender(api)
    await page.goto('/melhorar-curriculo')
    await expect(page.getByRole('heading', { level: 2, name: 'Seu perfil hoje' })).toBeVisible()
    await axe(page, info, 'melhorar-perfil-hoje')
    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    await axe(page, info, 'melhorar-sugestao')
    await page.getByRole('button', { name: 'Ver todas de uma vez' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toHaveCount(0)
    await axe(page, info, 'melhorar-todas')
  })

  test('interesses e aprender', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const store = useCandidateSearchLikeBackend(api)
    seedReceived(store)
    useAprender(api)
    await page.goto('/interesses')
    await expect(page.getByTestId('interest-card').first()).toBeVisible()
    await axe(page, info, 'interesses')
    await page.getByTestId('interest-card').first().getByRole('button', { name: 'Aceitar e liberar meu contato' }).click()
    await expect(dialog(page)).toBeVisible()
    await axe(page, info, 'interesses-dialogo')
    await page.keyboard.press('Escape')

    await page.goto('/aprender')
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.getByText(/Carregando/)).toHaveCount(0)
    await axe(page, info, 'aprender')
  })
})


type Stop = { name: string; focusVisible: boolean; inDialog: boolean }

/** Where the focus is now: accessible-ish name, whether an indicator is drawn, inside a dialog. */
async function focused(page: Page): Promise<Stop> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return { name: '(body)', focusVisible: false, inDialog: false }
    const labelled = el.getAttribute('aria-labelledby')
    const label = (el as HTMLInputElement).labels?.[0]?.textContent
    const name = (el.getAttribute('aria-label') || (labelled && document.getElementById(labelled)?.textContent) || label || el.textContent || '').replace(/\s+/g, ' ').trim()
    const cs = getComputedStyle(el)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 && !cs.outlineColor.endsWith(', 0)')
    const ring = cs.boxShadow !== 'none' && /rgb/.test(cs.boxShadow)
    return { name, focusVisible: outline || ring, inDialog: !!el.closest('[role="dialog"], [role="alertdialog"]') }
  })
}

async function tab(page: Page, times = 1, shift = false): Promise<Stop[]> {
  const stops: Stop[] = []
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab')
    stops.push(await focused(page))
  }
  return stops
}

/** Tabs forward until the focus lands on `name` (max `limit` presses); returns every stop on the way. */
async function tabTo(page: Page, name: string | RegExp, limit = 40): Promise<Stop[]> {
  const stops: Stop[] = []
  for (let i = 0; i < limit; i++) {
    const [stop] = await tab(page)
    stops.push(stop)
    if (typeof name === 'string' ? stop.name === name : name.test(stop.name)) return stops
  }
  throw new Error(`Tab não chegou em "${name}". Paradas: ${stops.map(s => s.name).join(' → ')}`)
}

const names = (stops: Stop[]) => stops.map(s => s.name)
const expectAllVisible = (stops: Stop[]) =>
  expect(stops.filter(s => !s.focusVisible).map(s => s.name), 'paradas do Tab sem foco visível').toEqual([])

test.describe('A11y: teclado (desktop)', () => {
  test.skip(({ isMobile }) => isMobile, 'o Safari do iPhone não navega por Tab entre links e botões')

  test('entrar com código só pelo teclado', async ({ page }) => {
    await page.goto('/entrar')
    // The question gets the focus on every step, so Tab starts right at the form
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeFocused()
    const toEmail = await tabTo(page, 'E-mail')
    expect(names(toEmail)).toEqual(['E-mail'])
    await page.keyboard.type(candidate.email)
    const actions = await tab(page, 2)
    expect(names(actions)).toEqual(['Receber código por e-mail', 'Prefiro entrar com minha senha'])
    expectAllVisible(actions)
    // Shift+Tab goes back in the same order
    expect(names(await tab(page, 1, true))).toEqual(['Receber código por e-mail'])
    await page.keyboard.press('Enter')
    await expect(heading(page, 'Digite o código que enviamos')).toBeFocused()
    expectAllVisible(await tabTo(page, 'Código de 6 números'))
    await page.keyboard.type(VALID_CODE)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/vagas$/)
  })

  test('candidatar-se: foco visível, diálogo prende o foco e volta ao botão', async ({ page }) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    await expect(jobCard(page, 'Auxiliar administrativo')).toBeVisible()
    const stops = await tabTo(page, /^Candidatar-me/, 80)
    expectAllVisible(stops)
    const trigger = (await focused(page)).name
    await page.keyboard.press('Enter')
    await expect(dialog(page)).toBeVisible()
    expect((await focused(page)).inDialog).toBe(true)
    const inside = [...await tab(page, 4), ...await tab(page, 4, true)]
    expect(inside.filter(s => !s.inDialog).map(s => s.name), 'o Tab saiu do diálogo').toEqual([])
    expectAllVisible(inside)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    expect((await focused(page)).name).toBe(trigger)

    await page.keyboard.press('Enter')
    await expect(dialog(page)).toBeVisible()
    await tabTo(page, 'Sim, quero me candidatar', 4)
    await page.keyboard.press('Enter')
    await expect(jobCard(page, 'Auxiliar administrativo').getByText('Você se candidatou a esta vaga')).toBeVisible()
    // The button is gone; the focus goes to the confirmation message instead of the top of the page
    await expect(page.getByRole('status').filter({ hasText: 'Pronto! Sua candidatura' }).locator('..')).toBeFocused()
  })

  test('entrevista: responder digitando só pelo teclado', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await expect(page.getByRole('heading', { level: 2, name: 'Pergunta 1 de 3' })).toBeVisible()
    const stops = await tabTo(page, 'Prefiro digitar')
    expectAllVisible(stops)
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Sua resposta')).toBeFocused()
    await page.keyboard.type('Fui contadora por 30 anos.')
    const send = await tabTo(page, 'Enviar resposta', 5)
    expectAllVisible(send)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: 'Pergunta 1 de 3: só mais um detalhe' })).toBeFocused()
  })

  test('minhas candidaturas: desistir pelo teclado; o foco vai para o aviso', async ({ page, api }) => {
    await loginAs(page, 'candidate')
    const contador = api.state.matchedJobs.find(j => j.id === JOB_IDS.contador)!
    contador.applied = true
    await page.goto('/minhas-candidaturas')
    await expect(h1(page, 'Minhas candidaturas')).toBeVisible()
    expectAllVisible(await tabTo(page, 'Desistir da candidatura', 60))
    await page.keyboard.press('Enter')
    await expect(dialog(page)).toBeVisible()
    // Destructive action: the focus starts on the safe option
    expect((await focused(page)).name).toBe('Não, manter')
    await page.keyboard.press('Escape')
    expect((await focused(page)).name).toBe('Desistir da candidatura')
    await page.keyboard.press('Enter')
    await tabTo(page, 'Sim, desistir', 3)
    await page.keyboard.press('Enter')
    await expect(page.getByText('Sua candidatura para "Contador(a) consultor(a)" foi cancelada.')).toBeVisible()
    await expect.poll(async () => (await focused(page)).name).toContain('foi cancelada')
  })

  test('aceitar sugestão da IA só pelo teclado', async ({ page, api }) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    useAprender(api)
    await page.goto('/melhorar-curriculo')
    await expect(page.getByRole('heading', { level: 2, name: 'Seu perfil hoje' })).toBeVisible()
    const stops = await tabTo(page, 'Gerar sugestões', 60)
    expectAllVisible(stops)
    await page.keyboard.press('Enter')
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    const toAccept = await tabTo(page, /^Aceitar/, 30)
    expectAllVisible(toAccept)
    await page.keyboard.press('Enter')
    await expect(page.getByText('Sugestão 2 de 7', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 4, name: 'Experiência: Contadora sênior' })).toBeFocused()
  })
})

test.describe('A11y: reflow em 320 px (WCAG 1.4.10, equivale a 400% de zoom)', () => {
  test.skip(({ isMobile }) => isMobile, 'uma vez basta: a largura é forçada')

  test('nenhuma tela pede rolagem horizontal', async ({ page, api }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const overflow = async (path: string) => {
      await page.goto(path)
      await expect(page.locator('h1').first()).toBeAttached()
      await expect(page.getByText(/Carregando/)).toHaveCount(0)
      return page.evaluate(() => {
        const width = document.documentElement.clientWidth
        const wide = Array.from(document.querySelectorAll('body *'))
          .filter(el => el.getBoundingClientRect().right > width + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('.sr-only'))
          .map(el => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')}`)
        return document.documentElement.scrollWidth > width ? wide.slice(0, 5) : []
      })
    }
    const problems: Record<string, string[]> = {}
    for (const path of ['/', '/entrar', '/cadastro', '/ajuda', '/privacidade', '/termos', '/guia-linguagem', '/empresas']) {
      const wide = await overflow(path)
      if (wide.length) problems[path] = wide
    }
    await loginAs(page, 'candidate')
    useInterview(api, { consent: true })
    useAiResume(api, { consent: true })
    useAprender(api)
    const store = useCandidateSearchLikeBackend(api)
    seedReceived(store)
    usePreparo(api, { consent: true, saved: true, letter: true })
    for (const path of ['/vagas', '/meu-perfil', '/minhas-candidaturas', '/interesses', '/aprender', '/melhorar-curriculo', `/vagas/${JOB_IDS.auxiliar}/preparar`, '/comecar/metodo', '/comecar/passo/3', '/comecar/entrevista']) {
      const wide = await overflow(path)
      if (wide.length) problems[path] = wide
    }
    expect(problems).toEqual({})
  })
})
