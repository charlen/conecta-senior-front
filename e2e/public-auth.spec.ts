/**
 * Group "público e autenticação": landing, legal pages, sign up (/cadastro), sign in
 * (/entrar), back buttons and role routing. Prints 01–29 (see fixtures/shots.ts).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { fillPassword } from './fixtures/forms'
import { PASSWORD, VALID_CODE, candidate, companyUser, pendingUser } from './fixtures/data'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const stepLabel = (page: Page, current: number, total: number) => page.getByText(`Passo ${current} de ${total}`, { exact: true })
const backButton = (page: Page, name = 'Voltar') => page.getByRole('navigation', { name: 'Navegação da etapa' }).getByRole('button', { name })
const fieldError = (page: Page, id: string) => page.locator(`#${id}-error`)

/** CS-1023: one code field, as wide as the submit button, numeric keyboard and OS autofill. */
async function expectFullWidthCodeField(page: Page, submit: string) {
  const field = page.getByLabel('Código de 6 números')
  await expect(page.locator('form input')).toHaveCount(1)
  await expect(field).toHaveAttribute('inputmode', 'numeric')
  await expect(field).toHaveAttribute('autocomplete', 'one-time-code')
  await expect(field).toHaveAccessibleDescription(/Está no e-mail que enviamos/)
  const [f, b] = await Promise.all([field.boundingBox(), page.getByRole('button', { name: submit, exact: true }).boundingBox()])
  expect(Math.round(f!.width)).toBe(Math.round(b!.width))
  expect(Math.round(f!.x)).toBe(Math.round(b!.x))
}

test.describe('Páginas públicas', () => {
  test('landing com chamada para começar', async ({ page }, info) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Conecta Sênior', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Começar minha jornada' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
    await expect(page.locator('img[src="/assets/hero.jpg"]')).toHaveJSProperty('complete', true)
    await expect(page.getByText('Feito com carinho para a geração 60+')).toBeVisible()
    await shot(page, info, '01-landing', 'Página inicial (boas-vindas)', { change: 'Ganhou o link “Sou empresa e quero contratar”, para a nova página /empresas, abaixo do botão principal. Acessibilidade: o selo “Plataforma Inclusiva” ganhou fundo escuro e letra de 16 px, para ser lido sobre a foto.' })
  })

  test('política de privacidade e termos de uso', async ({ page }, info) => {
    await page.goto('/privacidade')
    await expect(heading(page, 'Política de Privacidade')).toBeVisible()
    const sumario = page.getByRole('navigation', { name: 'Sumário' })
    await expect(sumario.getByRole('link')).toHaveCount(12)
    // Each heading has its own id, the target of its Sumário link.
    await expect(page.getByRole('heading', { level: 2, name: '9. Seus direitos' })).toHaveAttribute('id', 'seus-direitos')
    await expect(page.getByRole('button', { name: 'Voltar ao topo' })).toHaveCount(0)
    // Voice interview retention comes from GET /interview/limits (CS-1063)
    await expect(page.getByText('fica guardado por até 12 meses depois da sua última resposta', { exact: false })).toBeVisible()
    await shot(page, info, '02-privacidade', 'Política de Privacidade: Sumário com link para cada parte', {
      change: 'Rodapé ganhou o link "Ajuda", para a nova página de perguntas frequentes. Por quanto tempo guardamos e Seus direitos agora explicam que a gravação de voz não é guardada, o prazo do texto da entrevista por voz e como apagar as respostas em Meu perfil.'
    })

    // Sumário link → heading; "Voltar ao topo" appears and works from the keyboard.
    await sumario.getByRole('link', { name: 'Seus direitos' }).click()
    await expect(page).toHaveURL(/\/privacidade#seus-direitos$/)
    await expect(page.getByRole('heading', { level: 2, name: '9. Seus direitos' })).toBeInViewport()
    const backToTop = page.getByRole('button', { name: 'Voltar ao topo' })
    await expect(backToTop).toBeVisible()
    await backToTop.focus()
    await page.keyboard.press('Enter')
    await expect(heading(page, 'Política de Privacidade')).toBeFocused()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await expect(backToTop).toHaveCount(0)

    await page.goto('/termos')
    await expect(heading(page, 'Termos de Uso')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sumário' }).getByRole('link')).toHaveCount(10)
    await page.getByRole('navigation', { name: 'Sumário' }).getByRole('link', { name: 'Sobre as indicações de vagas' }).click()
    await expect(page).toHaveURL(/\/termos#sobre-as-indicacoes-de-vagas$/)
    await expect(page.getByRole('heading', { level: 2, name: '6. Sobre as indicações de vagas' })).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Voltar ao topo' })).toBeVisible()
    await shot(page, info, '03-termos', 'Termos de Uso: depois de usar o Sumário, botão "Voltar ao topo" fica no canto da tela', { fullPage: false, keepScroll: true })
  })
})

test.describe('Cadastro (/cadastro)', () => {
  test('candidato novo: tipo, e-mail, senha, código e sucesso', async ({ page, api }, info) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Começar minha jornada' }).click()
    await expect(page).toHaveURL(/\/cadastro$/)

    await expect(heading(page, 'Como você quer usar o Conecta Sênior?')).toBeVisible()
    await expect(stepLabel(page, 1, 4)).toBeVisible()
    await shot(page, info, '04-cadastro-tipo', 'Cadastro, passo 1 de 4: como você quer usar o Conecta Sênior')

    await page.getByRole('button', { name: /Quero encontrar um trabalho/ }).click()
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await expect(stepLabel(page, 2, 4)).toBeVisible()
    await shot(page, info, '05-cadastro-email', 'Cadastro, passo 2 de 4: qual é o seu e-mail')

    await page.getByLabel('E-mail').fill('maria.silva')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(fieldError(page, 'email')).toHaveText(/precisa ter @ e um ponto/)
    await expect(page.getByLabel('E-mail')).toBeFocused()
    await shot(page, info, '06-cadastro-email-invalido', 'Cadastro: erro no campo de e-mail (formato inválido)')

    await page.getByLabel('E-mail').fill('carlos.nunes@example.com')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(heading(page, 'Crie uma senha')).toBeVisible()
    await expect(stepLabel(page, 3, 4)).toBeVisible()
    await expect(page.getByText('carlos.nunes@example.com')).toBeVisible()
    await shot(page, info, '07-cadastro-senha', 'Cadastro, passo 3 de 4: crie uma senha')

    await fillPassword(page, 'Senha', 'girassol-1958')
    await fillPassword(page, 'Digite a senha de novo', 'girassol-1959')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(fieldError(page, 'confirmPassword')).toHaveText('As duas senhas não estão iguais. Digite a mesma senha de novo.')
    await shot(page, info, '08-cadastro-senhas-diferentes', 'Cadastro: erro de senhas diferentes')

    await fillPassword(page, 'Digite a senha de novo', 'girassol-1958')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(heading(page, 'Digite o código que enviamos')).toBeVisible()
    await expect(stepLabel(page, 4, 4)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reenviar código em 1:00' })).toBeDisabled()
    expect(api.lastBody('POST /users/register')).toEqual({ email: 'carlos.nunes@example.com', password: 'girassol-1958', role: 'candidate' })
    await shot(page, info, '09-cadastro-codigo', 'Cadastro, passo 4 de 4: código enviado por e-mail')

    await page.getByLabel('Código de 6 números').fill('111111')
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
    await expect(fieldError(page, 'code')).toHaveText(/Código incorreto/)
    await shot(page, info, '10-cadastro-codigo-incorreto', 'Cadastro: código incorreto')

    await page.getByLabel('Código de 6 números').fill(VALID_CODE)
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
    // New candidate (empty profile): /vagas sends them to fill in the profile.
    await expect(page).toHaveURL(/\/comecar\/metodo$/)
    await expect(page.getByRole('heading', { name: 'Como você prefere preencher?' })).toBeVisible()
    expect(api.calls).toContain('POST /users/verify-code')
    await shot(page, info, '11-cadastro-sucesso-candidato', 'Cadastro concluído: candidato novo vai preencher o perfil')
  })

  test('empresa nova: e-mail da empresa e sucesso no painel da empresa', async ({ page, api }, info) => {
    await page.goto('/cadastro')
    await page.getByRole('button', { name: /Quero contratar/ }).click()
    await expect(heading(page, 'Qual é o e-mail da empresa?')).toBeVisible()
    await shot(page, info, '12-cadastro-empresa-email', 'Cadastro de empresa: e-mail da empresa')

    await page.getByLabel('E-mail').fill('contato@mercadinhoesperanca.example.com')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await fillPassword(page, 'Senha', 'esperanca-2026')
    await fillPassword(page, 'Digite a senha de novo', 'esperanca-2026')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await page.getByLabel('Código de 6 números').fill(VALID_CODE)
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click()

    await expect(page).toHaveURL(/\/empresa\/painel$/)
    await expect(page.getByRole('link', { name: 'Cadastrar dados da empresa' })).toBeVisible()
    expect(api.lastBody('POST /users/register')).toMatchObject({ role: 'company' })
    await shot(page, info, '13-cadastro-sucesso-empresa', 'Cadastro concluído: empresa nova cai no Painel da empresa', {
      change: 'Mudou: depois do cadastro a empresa vai para o novo Painel da empresa (antes Minhas vagas), que pede os dados da empresa e traz atalhos para publicar vaga e buscar candidatos.'
    })
  })

  test('e-mail que já tem cadastro recebe código para entrar', async ({ page }, info) => {
    await page.goto('/cadastro')
    await page.getByRole('button', { name: /Quero encontrar um trabalho/ }).click()
    await page.getByLabel('E-mail').fill(candidate.email)
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(heading(page, 'Digite o código que enviamos')).toBeVisible()
    await expect(page.getByText('Este e-mail já tem cadastro. Enviamos um código para você entrar.')).toBeVisible()
    // Without the password step the journey has 3 steps.
    await expect(stepLabel(page, 3, 3)).toBeVisible()
    await shot(page, info, '14-cadastro-email-ja-cadastrado', 'Cadastro: e-mail já cadastrado recebe código para entrar')
  })

  test('cadastro pendente recebe novo código para terminar', async ({ page }, info) => {
    await page.goto('/cadastro')
    await page.getByRole('button', { name: /Quero encontrar um trabalho/ }).click()
    await page.getByLabel('E-mail').fill(pendingUser.email)
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByText('Você já tinha começado o cadastro com este e-mail. Enviamos um novo código para terminar.')).toBeVisible()
    await expectFullWidthCodeField(page, 'Confirmar e entrar')
    await shot(page, info, '15-cadastro-pendente', 'Cadastro: cadastro já iniciado recebe novo código')
  })

  test('botão Voltar refaz o caminho sem perder o que foi digitado', async ({ page }, info) => {
    await page.goto('/cadastro')
    await page.getByRole('button', { name: /Quero encontrar um trabalho/ }).click()
    await page.getByLabel('E-mail').fill('carlos.nunes@example.com')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(heading(page, 'Crie uma senha')).toBeVisible()

    await backButton(page).click()
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await expect(page.getByLabel('E-mail')).toHaveValue('carlos.nunes@example.com')
    await shot(page, info, '16-cadastro-voltar', 'Cadastro: Voltar mantém o e-mail digitado')

    await backButton(page).click()
    await expect(heading(page, 'Como você quer usar o Conecta Sênior?')).toBeVisible()
    await expect(page.getByRole('button', { name: /Quero encontrar um trabalho/ })).toHaveAttribute('aria-pressed', 'true')

    await backButton(page, 'Voltar para o início').click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('button', { name: 'Começar minha jornada' })).toBeVisible()
  })
})

test.describe('Confira seu e-mail (/confira-seu-email)', () => {
  const resendButton = (page: Page) => page.getByRole('button', { name: /^Reenviar e-mail/ })

  test('reenviar com espera de 60 s, aviso anunciado e foco no aviso', async ({ page, api }, info) => {
    await page.goto(`/confira-seu-email?email=${encodeURIComponent(candidate.email)}`)
    await expect(heading(page, 'Confira seu e-mail')).toBeVisible()
    await expect(page.getByText(candidate.email)).toBeVisible()
    // A message was just sent: wait before asking again, with the countdown on the button
    await expect(resendButton(page)).toHaveText('Reenviar e-mail em 1:00')
    await expect(resendButton(page)).toBeDisabled()
    await shot(page, info, '16b-confira-email', 'Confira seu e-mail: código enviado, com espera visível para reenviar', {
      change: 'Tela nova: mostra para qual e-mail foi o código, onde procurar e o botão “Reenviar e-mail” com contagem de 60 segundos; link “Já tenho o código: entrar”.'
    })

    await page.clock.runFor(60_000)
    await expect(resendButton(page)).toHaveText('Reenviar e-mail')
    await resendButton(page).click()
    const notice = page.getByRole('status').filter({ hasText: 'Pronto! Enviamos de novo' })
    await expect(notice).toHaveText(`Pronto! Enviamos de novo para ${candidate.email}. Use sempre o código do e-mail mais recente.`)
    await expect(notice).toBeFocused()
    expect(api.lastBody('POST /users/resend-confirmation')).toEqual({ email: candidate.email })
    // Waits again before the next resend
    await expect(resendButton(page)).toHaveText('Reenviar e-mail em 1:00')
    await expect(resendButton(page)).toBeDisabled()
    await shot(page, info, '16c-confira-email-reenviado', 'Confira seu e-mail: reenviado, aviso de sucesso e nova espera', {
      change: 'Tela nova: o aviso de sucesso é lido pelo leitor de tela e recebe o foco; o botão volta a esperar 60 segundos.'
    })
  })

  test('sem o e-mail no endereço: pede o e-mail, valida e mostra o erro do servidor', async ({ page, api }, info) => {
    api.on('POST /users/resend-confirmation', () => ({ status: 404, body: { error: 'user not found' } }))
    await page.goto('/confira-seu-email')
    await expect(resendButton(page)).toBeEnabled()
    await resendButton(page).click()
    await expect(fieldError(page, 'email')).toHaveText('Digite seu e-mail para receber a mensagem de novo.')
    await expect(page.getByLabel('E-mail')).toBeFocused()
    expect(api.calls).not.toContain('POST /users/resend-confirmation')

    await page.getByLabel('E-mail').fill('ninguem@example.com')
    await resendButton(page).click()
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('Não encontramos uma conta com este e-mail. Confira se digitou certo.')
    await expect(alert).toBeFocused()
    // On error there is no wait: the person can fix the e-mail and try again
    await expect(resendButton(page)).toBeEnabled()
    await shot(page, info, '16d-confira-email-erro', 'Confira seu e-mail: sem cadastro para o e-mail digitado', {
      change: 'Tela nova: sem o e-mail no endereço, a pessoa digita o e-mail; o erro do servidor aparece em linguagem simples e recebe o foco.'
    })
  })
})

test.describe('Entrar (/entrar)', () => {
  test('com código por e-mail: vazio, e-mail não encontrado, código e área do candidato', async ({ page, api }, info) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Entrar' }).first().click()
    await expect(page).toHaveURL(/\/entrar$/)
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await expect(stepLabel(page, 1, 2)).toBeVisible()
    await shot(page, info, '17-entrar-email', 'Entrar, passo 1 de 2: qual é o seu e-mail')

    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await expect(fieldError(page, 'email')).toHaveText('Digite seu e-mail para continuar.')
    await shot(page, info, '18-entrar-email-vazio', 'Entrar: erro de e-mail em branco')

    await page.getByLabel('E-mail').fill('ninguem@example.com')
    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await expect(fieldError(page, 'email')).toHaveText(/Não encontramos uma conta com este e-mail/)
    await shot(page, info, '19-entrar-email-nao-encontrado', 'Entrar: e-mail sem cadastro')

    await page.getByLabel('E-mail').fill(candidate.email)
    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()
    await expect(heading(page, 'Digite o código que enviamos')).toBeVisible()
    await expect(stepLabel(page, 2, 2)).toBeVisible()
    await expectFullWidthCodeField(page, 'Entrar')
    await shot(page, info, '20-entrar-codigo', 'Entrar, passo 2 de 2: código enviado por e-mail')

    await backButton(page).click()
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await expect(page.getByLabel('E-mail')).toHaveValue(candidate.email)
    await page.getByRole('button', { name: 'Receber código por e-mail' }).click()

    // Pasting the code as it comes in some e-mails ("123 456" / "123-456") keeps only the digits.
    await page.getByLabel('Código de 6 números').fill(`${VALID_CODE.slice(0, 3)} - ${VALID_CODE.slice(3)}`)
    await expect(page.getByLabel('Código de 6 números')).toHaveValue(VALID_CODE)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/vagas$/)
    await expect(page.getByText('Contador(a) consultor(a)')).toBeVisible()
    await expect(page.getByText('Vagas ordenadas da mais compatível para a menos compatível com o seu perfil.')).toBeVisible()
    expect(api.calls).toEqual(expect.arrayContaining(['GET /profiles/me', 'GET /match/me']))
    await shot(page, info, '21-entrar-sucesso-candidato', 'Entrar: candidato vai para as vagas compatíveis', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })
  })

  test('com senha: erro de credencial e empresa vai para o painel', async ({ page }, info) => {
    await page.goto('/entrar')
    await page.getByRole('button', { name: 'Prefiro entrar com minha senha' }).click()
    await expect(heading(page, 'Entrar com senha')).toBeVisible()
    await shot(page, info, '22-entrar-senha', 'Entrar com senha')

    await page.getByLabel('E-mail').fill(companyUser.email)
    await fillPassword(page, 'Senha', 'senha-errada')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(fieldError(page, 'password')).toHaveText(/E-mail ou senha incorretos/)
    await shot(page, info, '23-entrar-senha-incorreta', 'Entrar: e-mail ou senha incorretos')

    await fillPassword(page, 'Senha', PASSWORD)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/empresa\/painel$/)
    await expect(page.getByTestId('panel-title')).toHaveText('Olá, Padaria Bom Dia')
    await expect(page.getByTestId('panel-open-jobs')).toContainText('Atendente de balcão')
    await shot(page, info, '24-entrar-sucesso-empresa', 'Entrar: empresa vai para o Painel da empresa', {
      change: 'Mudou: ao entrar, a empresa vai para o Painel da empresa (antes Minhas vagas), com resumo das vagas, candidaturas e candidatos sugeridos.'
    })
  })

  test('Voltar do modo senha retorna ao código por e-mail', async ({ page }) => {
    await page.goto('/entrar')
    await page.getByRole('button', { name: 'Prefiro entrar com minha senha' }).click()
    await backButton(page).click()
    await expect(heading(page, 'Qual é o seu e-mail?')).toBeVisible()
    await backButton(page, 'Voltar para o início').click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Rotas por papel e sem sessão', () => {
  test('sem sessão, área do candidato', async ({ page }, info) => {
    await page.goto('/vagas')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fvagas$/)
    await expect(page.getByRole('button', { name: 'Prefiro entrar com minha senha' })).toBeVisible()
    await shot(page, info, '25-sem-sessao-vagas', 'Sem sessão: /vagas leva para Entrar')
  })

  test('sem sessão, área da empresa', async ({ page }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fminhas-vagas$/)
    await expect(page.getByRole('button', { name: 'Prefiro entrar com minha senha' })).toBeVisible()
    await shot(page, info, '26-sem-sessao-minhas-vagas', 'Sem sessão: /minhas-vagas leva para Entrar')
  })

  test('com sessão, telas de entrada levam para a área do papel', async ({ page }, info) => {
    await loginAs(page, 'company')
    await page.goto('/vagas')
    await expect(page).toHaveURL(/\/empresa\/painel$/)
    await expect(page.getByTestId('panel-title')).toHaveText('Olá, Padaria Bom Dia')
    await shot(page, info, '27-empresa-em-area-do-candidato', 'Empresa logada abrindo /vagas vai para o Painel da empresa', {
      change: 'Mudou: a área inicial da empresa agora é o Painel da empresa.'
    })

    await page.goto('/entrar')
    await expect(page).toHaveURL(/\/empresa\/painel$/)
  })

  test('candidato logado abrindo área da empresa vai para /vagas', async ({ page }) => {
    await loginAs(page, 'candidate')
    await page.goto('/minhas-vagas')
    await expect(page).toHaveURL(/\/vagas$/)
    await page.goto('/cadastro')
    await expect(page).toHaveURL(/\/vagas$/)
    await expect(page.getByText('Contador(a) consultor(a)')).toBeVisible()
  })
})

test.describe('Guarda de sessão', () => {
  test('sem sessão vai para /entrar e volta para a tela pedida depois do login', async ({ page }, info) => {
    await page.goto('/meu-perfil')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fmeu-perfil$/)
    // The print right after the redirect sometimes caught the page before it finished: wait for its footer.
    await expect(page.getByRole('link', { name: 'Criar conta' })).toBeVisible()
    await shot(page, info, '28-sem-sessao-redireciona', 'Sem sessão: tela protegida leva para Entrar')

    await page.getByRole('button', { name: 'Prefiro entrar com minha senha' }).click()
    await page.getByLabel('E-mail').fill(candidate.email)
    await fillPassword(page, 'Senha', PASSWORD)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/meu-perfil$/)
  })

  test('token recusado (401) leva para /entrar com aviso de sessão terminada', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.on('GET /match/me', () => ({ status: 401, body: { error: 'invalid token' } }))
    await page.goto('/vagas')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fvagas&sessao=expirada$/)
    await expect(page.getByText('Sua sessão terminou. Entre de novo para continuar de onde parou.')).toBeVisible()
    await shot(page, info, '29-sessao-expirada', 'Sessão terminada: aviso em Entrar')
  })
})
