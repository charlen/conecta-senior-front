# AGENTS.md - conecta-senior-front

Este repositório segue os princípios do Titan Ecosystem.

Ver `PRINCIPLES.md` para modo de trabalho, qualidade e governança.

## Convenções
- TypeScript strict
- Atomic Design: atoms/molecules/organisms/templates/pages
- Mensagens UI em português, código em inglês
- TailwindCSS 4 com `@import "tailwindcss"` + `@config "../tailwind.config.js"` em `src/index.css` (sem o `@config` as cores do tema não existem); escala de fontes padrão do Tailwind
- Cor primária registrada no tema: `primary: '#2563eb'`
- Acessibilidade 60+: tamanhos mínimos text-xl, botões min-h-[56px], contraste alto, espaçamento generoso
- Tokens legados em `src/styles/tokens.css` mantidos para referência

## Estrutura atual
```
src/
  components/
    atoms/        Logo (wordmark `public/logo_conecta.svg`; use sempre ele para a marca), icons.tsx (SVGs: IconDocument, IconMic...; `Icon name=`), Avatar, Button, Input, Textarea, Label, Container, Heading, Pill, Text
    molecules/    ButtonRow, Card, ChipButton, ChipGroup, FormField, StepHeader, BarraProgresso, StepProgress, UserMenu, LegalLinks, ProfileField, SummaryCard, Alerta, CartaoOpcao, ConfirmModal, JobCard, CodeField, ResendCode, EmailField, ShowPasswordToggle, Dropdown, JobStatusBadge, SkillsInput, AiResumeCta, ScoreGauge, DiffText
    molecules/    ButtonRow, Card, ChipButton, ChipGroup, FormField, StepHeader, BarraProgresso, LegalLinks, ProfileField, SummaryCard (+ SectionStatusChip), ProfileIndex, BackToTop, Alerta, CartaoOpcao, ConfirmModal, JobCard, CodeField, ResendCode, EmailField, ShowPasswordToggle, Dropdown, JobStatusBadge, SkillsInput, AiResumeCta, ScoreGauge, DiffText
    organisms/    RegistrationForm, InterviewStep, WelcomeSection, ProfileReviewFlow, ProfileSectionFields, PhotoEditor, PasswordChangeForm, CandidateMatchCard, JobForm, CompanyForm, AiConsentPanel, ProfileDiagnosis, SuggestionCard, VersionHistory
    molecules/    ButtonRow, Card, ChipButton, ChipGroup, FormField, StepHeader, BarraProgresso, LegalLinks, ProfileField, SummaryCard, Alerta, CartaoOpcao, ConfirmModal, JobCard, CodeField, ResendCode, EmailField, ShowPasswordToggle, Dropdown, JobStatusBadge, SkillsInput, AiResumeCta, ScoreGauge, DiffText
    organisms/    RegistrationForm, InterviewStep, WelcomeSection, ProfileReviewFlow, ProfileSectionFields, PhotoEditor, PasswordChangeForm, CandidateMatchCard, JobForm, CompanyForm, AiConsentPanel, ProfileDiagnosis, SuggestionCard, SuggestionReview, VersionHistory
    templates/    PageTemplate, StepTemplate, HeroStepTemplate, HeroPageTemplate, LegalPageTemplate, AuthStepTemplate, RecruiterPageTemplate, OnboardingTemplate
  content/       legal.ts (textos da Política de Privacidade e Termos de Uso)
  contexts/      FlowContext, AuthContext
  hooks/         useFlow, useRascunhoPerfil, useCandidateProfile, useFieldError, useCountdown, useUnsavedChangesGuard
  mocks/         data.ts
  pages/         WelcomePage, RegistrationPage, InterviewPage, ResumePage, PreferencesPage, JobsPage, MatchingPage, DashboardPage, WizardPage, CurriculoPage, VozPage, RevisaoPage, ConfirmadoPage, HomePage, PerfilPage, PrivacidadePage, TermosPage, CadastroPage, EntrarPage, CandidatosVagaPage, MinhasVagasPage, IncluirVagaPage, EditarVagaPage, MinhaEmpresaPage, MelhorarCurriculoPage
  services/      mockApi.ts, authApi.ts, profileApi.ts, jobsApi.ts, companyJobsApi.ts, aiResumeApi.ts, voiceApi.ts
  types/         candidate.ts, job.ts, jobCandidates.ts, companyJob.ts, legal.ts, perfil.ts, profile.ts, resume.ts, aiResume.ts
  utils/         contact.ts, profileMapping.ts, profileValidation.ts, wizardValidation.ts, image.ts, jobLabels.ts, money.ts, jobValidation.ts, roles.ts, jwt.ts, session.ts, textDiff.ts, aiResumeLabels.ts, code.ts
  utils/         contact.ts, profileMapping.ts, profileValidation.ts, wizardValidation.ts, image.ts, jobLabels.ts, money.ts, jobValidation.ts, jobSteps.ts, roles.ts, jwt.ts, session.ts, textDiff.ts, aiResumeLabels.ts
  utils/         contact.ts, profileMapping.ts, profileValidation.ts, wizardValidation.ts, image.ts, jobLabels.ts, money.ts, jobValidation.ts, roles.ts, jwt.ts, session.ts, textDiff.ts, aiResumeLabels.ts, suggestionReview.ts
  utils/         contact.ts, profileMapping.ts, profileValidation.ts, wizardValidation.ts, image.ts, jobLabels.ts, money.ts, jobValidation.ts, roles.ts, jwt.ts, session.ts, textDiff.ts, aiResumeLabels.ts, profileSections.ts, slug.ts
  styles/        tokens.css
  index.css      Tailwind entry
  App.tsx
  main.tsx
e2e/
  fixtures/      test.ts, data.ts, mockApi.ts, auth.ts, shots.ts, forms.ts, candidatoData.ts, recrutadorData.ts, iaCurriculoData.ts (Playwright)
  *.spec.ts      um arquivo por grupo de casos de uso (public-auth.spec.ts, candidato.spec.ts, ...)
  build-gallery.mjs, docker-run.sh, publish-remote.sh
  cypress/       Cypress legado contra produção (não usar nos prints)
playwright.config.ts
```

## Scripts
- `npm run dev`   → Vite dev server
- `npm run build` → produção
- `npm run lint`  → ESLint
- `npm run e2e:shots` → Playwright (Docker) + prints para a galeria (ver abaixo)

## Testes E2E e evidências
Playwright 1.65.1 com API simulada no próprio Playwright (`page.route` em `http://api.test`): não toca backend nem produção (qualquer outro host é abortado e reprova o teste). O Cypress antigo (`e2e/cypress`, contra produção) segue à parte.

**Rodar**
- `npm run e2e:shots`: limpa `e2e/shots/`, roda tudo no container `mcr.microsoft.com/playwright:v1.65.1-noble` (`e2e/docker-run.sh`, com `node_modules` próprio em `.e2e-node_modules/` porque o do macOS tem binários darwin; `npm ci` só quando o lockfile muda) e gera `e2e/shots/index.html` para conferir localmente.
- `npm run e2e:docker -- --project=mobile e2e/public-auth.spec.ts`: só um arquivo/dispositivo.
- `npm run e2e`: Playwright local (precisa de `npx playwright install`); prints podem diferir do Docker (fontes do sistema).
- `npm run e2e:typecheck`: TypeScript das specs e fixtures (o `npm run lint` só cobre `src`).
- `npm run e2e:publish -- "<rótulo>" "<notas>"`: gera os prints e publica no titan-gallery do celta (`e2e/publish-remote.sh`: rsync via `cloudflared access ssh` para um diretório temporário e `~/workdir/titan-gallery/scripts/publish.sh conecta-senior-front ...` com `PROJECT_NAME="Conecta Sênior"`; host por `GALLERY_SSH`, padrão `zdev@celta-ssh.zoryuz.com`; branch e commit vão nas notas).

**Ambiente fixo**: build de produção (`vite build` em `dist-e2e/` + `vite preview` na porta 5179), `VITE_API_URL=http://api.test`, projetos `desktop` (Chrome 1440x900) e `mobile` (iPhone 13, WebKit), `pt-BR`, fuso `America/Sao_Paulo`, relógio congelado em `FIXED_NOW` (2026-12-01 09:00; timers só andam com `page.clock.runFor`), `reducedMotion`, animações desligadas e fontes/imagens carregadas antes do print.

**Arquivos**
- `e2e/fixtures/test.ts`: `test`/`expect` compartilhados (relógio + API simulada automáticos; falha se o front chamar endpoint não simulado).
- `e2e/fixtures/data.ts`: usuários (candidato completo, candidato vazio, empresa, cadastro pendente), perfis, empresa, vagas com % e candidaturas, candidatos por vaga.
- `e2e/fixtures/mockApi.ts`: rotas no contrato do backend com estado em memória; `api.on('MÉTODO /rota/:id', handler)` sobrescreve, `api.hold(...)` segura uma resposta, `api.calls`/`api.lastBody(...)` para asserções.
- `e2e/fixtures/auth.ts`: `loginAs(page, 'candidate' | 'newCandidate' | 'company')` e `tokenFor(user)` (JWT falso com `role`).
- `e2e/fixtures/forms.ts`: `fillPassword(page, 'Senha', valor)`; use sempre em campos de senha (o WebKit do iPhone mostra o último caractere digitado e o print variava).
- `e2e/fixtures/recrutadorData.ts`: dados e handlers do grupo recrutador (`useBackendRules`: validação completa de `PUT /companies/me`, `POST /jobs` e `PUT /jobs/:id` como em `internal/domain/company|job`; `useCandidatesLikeBackend`: 404 para id não UUID, vaga de outra empresa com `owned:false`/403 e lista vazia com `vector_ready:false`), registrados na spec com `api.on`.
- `e2e/fixtures/shots.ts`: `shot(page, testInfo, 'NN-slug', 'Título em pt-BR')` grava `e2e/shots/<dispositivo>/NN-slug.png` + `.png.title`. `{ fullPage: false, keepScroll: true }` imprime a tela onde o teste parou (ex.: botão que só aparece depois de rolar). Páginas muito longas: `{ element: locator }` imprime só a região (o print de página inteira do iPhone falha acima de 32767 px; o cabeçalho `sticky` fica estático no print).
- `e2e/fixtures/iaCurriculoData.ts`: `useAiResume(api, { consent })` registra o contrato da IA no currículo (consentimento, diagnóstico, sugestões, decisão com 409, versões e restauração) com estado em memória; sobrescreva depois com `api.on` (ex.: 503).
- `e2e/fixtures/adminData.ts`: `adminUser` (role `admin`) e `useAdminPanel(api)` com o contrato do painel (`/admin/interview/scripts` CRUD + publicar com 422 `details`, `/admin/ai/status`); prints `a01`–`a10` em `e2e/admin.spec.ts` (`shot(..., { change })` grava também o `.png.change`).
- `e2e/fixtures/candidatoData.ts`: dados e handlers só do grupo candidato, registrados por teste (`useProfileValidation` = 422 `fields` do `PUT /profiles/me`, `useResumeUpload`, `usePhotoStorage` = presign → PUT na URL assinada → confirm/DELETE, `usePasswordChange` = 401 de senha atual/código), PDF e PNG gerados em código (`resumePdf()`, `photoPng()`).

- `e2e/a11y-empresa-admin.spec.ts`: acessibilidade das telas da empresa e do admin (CS-1079): `audit(page, info, rótulo)` roda o axe (`@axe-core/playwright`, WCAG 2.0/2.1/2.2 A e AA) e reprova alvos menores que 44px; fluxos só com teclado (`tabTo`, `expectFocusTrapped`) rodam só no desktop. Não grava prints.
- `e2e/reversao.spec.ts`: plano de reversão (CS-1019), prints `r01`–`r05`: IA do currículo e entrevista desligadas por `GET /features` (desligue por teste com `api.on('GET /features', ...)`; o padrão do `mockApi` é tudo ligado) e a seção "Funcionalidades: ligar e desligar" do painel. Confere que nada chama as rotas desligadas e que o console fica sem erro.
- `e2e/a11y-candidato.spec.ts`: acessibilidade das telas públicas e do candidato (CS-1078): `axe(page, info, rótulo)` roda o axe (WCAG 2.0/2.1/2.2 A e AA + boas práticas) e reprova alvos menores que 48px e textos menores que 16px; fluxos só com teclado (`tabTo`, `focused`) e reflow em 320px rodam só no desktop. Não grava prints. O relógio congelado é liberado (`page.clock.resume()`) antes do axe, que usa timers.

**Adicionar um caso**: crie/edite `e2e/<grupo>.spec.ts`, importe `test`/`expect` de `./fixtures/test`, ajuste dados por `api.state`/`api.on` antes do `page.goto`, espere o estado final com `expect` (nunca `waitForTimeout`) e chame `shot`. Um print por estado relevante.

**Grupo candidato** (`e2e/candidato.spec.ts`, prints 30–59): onboarding manual (`/vagas` → `/comecar/metodo` → passos 1–7 com validação gentil → revisão já completa → confirmado, com corpo do `PUT /profiles/me`), currículo em PDF, tela de voz, Meu perfil (resumo, 422, salvar, sair sem salvar), foto, troca de senha (senha atual e código, 401 sem sair da sessão), vagas (lista, vazio, erro, sem compatibilidade), candidatura/desistência e sair.

**Armadilhas conhecidas**: o `shot` de `fixtures/shots.ts` espera as transições CSS terminarem antes do print (anéis de foco com `transition-all` saíam pela metade); o relógio está parado, então `setTimeout` do front (ex.: foco no primeiro campo inválido) só roda com `page.clock.runFor(...)`; o `ProfileField` tem nome acessível com o marcador (`'Senha atual (obrigatório)'` no `fillPassword`; campos com `hideRequirement` ficam só com o rótulo); antes de rodar só uma parte com `e2e:docker`, apague `e2e/shots` (o `shot` recusa nome repetido e a falha vira retry); o WebKit não expõe ao Playwright o corpo de `fetch` com `Blob`; specs longas no mobile pedem `test.describe.configure({ timeout: 90_000 })`.

**Grupo recrutador** (`e2e/recrutador.spec.ts`, prints 60–89): Minhas vagas (lista com status, filtro, carregando, vazio, erro), Dados da empresa (validação do cliente, site completado com `https://`, salvar), Nova vaga em etapas (validação por etapa, `?etapa=N`, voltar do navegador, `Dropdown`, `SkillsInput`, faixa salarial, revisão com prévia, publicar, empresa sem cadastro no passo 1 de 5), Editar vaga (abre na revisão, "Alterar", congelar/fechar, `ConfirmModal` de sair sem salvar, outra empresa, inexistente), Candidatos da vaga (ordem, filtros, `vector_ready=false`, vazio, 403, 404) e Sair. Um `afterEach` afirma que a empresa nunca chama `/profiles/me`, `/match/me`, currículo nem candidatura. Em Minhas vagas as asserções vão só na tabela (desktop) ou na lista (mobile), a visível; o `shot` da spec tira o mouse de cima do último botão e espera as transições CSS (`transition-all` em botões/combos) terminarem antes do print, senão o anel de foco saía pela metade e o PNG variava; as etapas do `JobForm` são conferidas com `expectStep` ("Passo X de N", `aria-current`, `?etapa=N` e foco no h2). Timeouts da spec: 120 s por teste e 15 s por `expect` (o WebKit fica lento com dois grupos rodando no colima de 4 CPUs).

**Grupo IA no currículo** (`e2e/ia-curriculo.spec.ts`, prints 90–99 + 94b, 95b, 96b): entrada em `/vagas` e `/meu-perfil`, autorização antes do primeiro uso (nenhuma chamada à IA antes), seu perfil hoje, gerar (carregando), aceitar/editar/recusar, `precisa_info`, bloqueada, 409 nos dois modos de revisão (uma de cada vez: aviso, foco, Anterior/Próxima, resumo; ver todas: lista e modo lembrado), 503 com tentar de novo, 403 `consent_required`, versões com confirmação, desligar a IA e empresa sem acesso.

**Prints alterados**: depois da rodada final do `e2e:shots` (que apaga `e2e/shots/`), escreva `e2e/shots/<dispositivo>/<shot>.png.change` (pt-BR, 1–2 frases: o que mudou e por quê, com o id da tarefa) ao lado de cada print cuja imagem mudou; para achar quais, compare com uma rodada de antes da mudança.

**Nomes dos prints**: `NN-slug` (dois dígitos, slug ASCII minúsculo com hífens), únicos entre todas as specs; o número é a ordem na jornada. Faixas: `01–29` `public-auth.spec.ts`, `30–59` candidato (onboarding, perfil, vagas), `60–89` recrutador (empresa, vagas, candidatos), `90–99` IA no currículo (faixa cheia: um grupo novo precisa combinar números livres, ex.: 69, 70, 72, 73, 76, 77, 80). Título com acentos, como o revisor deve ler na galeria.
**Nomes dos prints**: `NN-slug` (dois dígitos, slug ASCII minúsculo com hífens), únicos entre todas as specs; o número é a ordem na jornada. Com 01–99 todos ocupados, uma tela nova entra depois de uma existente com uma letra (`94b-slug` fica logo após `94-slug` na galeria) sem renomear as aprovadas. Faixas: `01–29` `public-auth.spec.ts`, `30–59` candidato (onboarding, perfil, vagas), `60–89` recrutador (empresa, vagas, candidatos), `90–99` IA no currículo (faixa cheia: um grupo novo precisa combinar números livres, ex.: 69, 70, 72, 73, 76, 77, 80). Título com acentos, como o revisor deve ler na galeria.

## Fluxo de trabalho
- Fluxo guiado por `FlowContext` e `useFlow`
- Onboarding manual via `WizardPage` (`/comecar/passo/1..7`), um assunto por tela: 1 nome completo, 2 telefone/cidade/UF (`Dropdown`), 3 experiências (início/fim e "Trabalho aqui atualmente"), 4 estudos, 5 habilidades, 6 preferências (modalidade e tipo de contratação via `Dropdown`), 7 área/profissão (sugerida pelo último cargo) e sobre você. Campos via `ProfileField`/`useFieldError`; "Continuar" só bloqueia o que é essencial ou inválido (`utils/wizardValidation`: nome, telefone fora da regra do backend, experiência começada sem cargo); o resto a revisão lista como pendência. Rascunho em `localStorage` (`types/perfil.ts`) convertido por `fromWizardDraft` (`utils/profileMapping`): experiência só é atual com "Trabalho aqui atualmente", cartões em branco são ignorados, `tipoVaga` vira `preferences.job_type`
- Páginas seguem `StepTemplate` ou `HeroStepTemplate` com barra de progresso e layout fluido duas colunas
- Landing inicial em `WelcomePage` com layout duas colunas
- Vagas em cards Tailwind com badges e tag de compatibilidade
- Listas suspensas sempre via `Dropdown` (molecule, WAI-ARIA combobox); nunca `<select>` nativo
- Diálogos de confirmação sempre via `ConfirmModal` (molecule, portal no `<body>` com `z-[100]`, acima dos cabeçalhos sticky); ações destrutivas usam `tone="danger"`. Nunca usar `window.confirm`
- Perfil do candidato: modelo canônico em `src/types/candidate.ts` (espelha `internal/domain/candidate` do backend); exibido como resumo em cartões (`ProfileReviewFlow`, padrão "confira suas respostas") e editado uma seção por vez em tela focada; cada "Salvar" faz `PUT /profiles/me` (backend aceita perfil incompleto e bloqueia só valores inválidos). No alto do resumo, índice "Neste perfil" (`ProfileIndex`, situação por parte em `utils/profileSections`); os seis cartões abrem e fecham pelo título (completos fechados só no celular em `/meu-perfil`; na revisão do onboarding tudo aberto; escolha guardada em `sessionStorage` `cs_secao_aberta:<modo>:<parte>`). No E2E do celular, abra o cartão (`cardToggle`) antes de usar algo de dentro dele (ex.: "Adicionar foto")
- Vagas do candidato (`/vagas`): ordenadas por compatibilidade via `GET /match/me` (`jobsApi`); candidatura com confirmação via `POST/DELETE /jobs/:id/apply`
- Lado empresa (público recrutador, não 60+): `RecruiterPageTemplate` e `size="md"` (text-base, controles `min-h-[44px]`). Rotas: `/minhas-vagas`, `/vagas/nova`, `/vagas/editar/:id`, `/vagas/:id/candidatos`, `/minha-empresa`. Vagas via `companyJobsApi` (`GET/PUT /companies/me`, `GET /companies/me/jobs`, `POST/PUT /jobs`, `GET /jobs/:id/candidates`); enums exibidos sempre via `utils/jobLabels`. Site da empresa: `normalizeWebsite` completa `https://` (o backend exige o protocolo). Filtros de compatibilidade de Candidatos da vaga ficam no cliente (o `min_percent` do backend mudaria o `total`, que alimenta contagem e estado vazio)
- Nova vaga / Editar vaga (CS-1025): `JobForm` é um passo a passo no padrão do cadastro (`StepProgress`: "Passo X de N" + barra, `aria-current="step"`): [Dados da empresa, só sem cadastro] → A vaga → Requisitos e habilidades → Condições → Revisão (resumo com "Alterar", prévia "Como o candidato verá", situação da vaga, Publicar/Salvar). Etapas e campos por etapa em `utils/jobSteps.ts`; cada etapa valida só os seus campos; etapa em `?etapa=N` (pushState; link direto não passa de etapa incompleta); foco no h2 da etapa a cada troca; rascunho em `sessionStorage` apagado ao salvar ou ao "Sair sem salvar" (`useUnsavedChangesGuard(dirty, onDiscard)`); Editar abre na Revisão. Corpo da API inalterado (`formToJobInput`)
- Papéis: roteamento centralizado em `utils/roles.ts` (`homePathFor`/`redirectFor`) a partir do `role` do JWT. O admin usa o app como candidato ou empresa pela área escolhida no menu da conta (`utils/adminArea`, `localStorage` `cs_admin_area`, padrão candidato; `areaRole`), além de `/admin`; o painel tem "Voltar ao início" sempre visível (CS-1132). Menu da conta: sempre `molecules/UserMenu` (botão com o primeiro nome ou "Minha conta"/"Conta"; "Conectado como" no topo do menu) com itens de `utils/accountMenu` ("Sair" para todos; admin também "Painel administrativo"/"Voltar ao início" e "Ver como candidato/empresa"), nunca um botão "Sair" solto no cabeçalho (CS-1131). No E2E, abra o menu por `getByRole('banner').locator('button[aria-haspopup="menu"]')` Empresa não tem perfil de candidato e não chama `/profiles/me`, `/match/me` nem upload de currículo (o backend responde 403)
- Sessão: telas protegidas (`isProtectedPath` em `utils/roles.ts`) sem token vão para `/entrar?voltar=<rota>`; após o login, `afterLoginPath` devolve à rota se o papel puder vê-la. JWT sempre lido via `utils/jwt.ts` (`decodeJwtPayload`), nunca `atob` direto. `installSessionExpiryHandler` (`utils/session.ts`) trata só os 401 do middleware de token (`missing token`, `invalid token`...) e leva a `/entrar?sessao=expirada`. Para sair use `logout()` do `AuthContext`, nunca `setToken(null)` + navegação (a guarda redireciona antes)
- Autenticação (`/cadastro`, `/entrar`) usa `AuthStepTemplate`: uma pergunta por tela, "Passo X de Y", erros no campo via `ProfileField`/`useFieldError`; chamadas só via `authApi`
- Páginas legais públicas: `/privacidade` e `/termos` (conteúdo em `src/content/legal.ts`, e-mail de contato em `LEGAL_CONTACT_EMAIL`); "Sumário" com links para os títulos (`id` = slug do título, `utils/slug.ts`; mudar um título muda o link) e `BackToTop` flutuante
- Melhorar meu currículo com IA (`/melhorar-curriculo`, Titan CS-0955, CS-0957..0961, CS-0967, CS-0979): toda chamada do contrato `/profiles/me/ai/*` e `/profiles/me/versoes` passa por `services/aiResumeApi.ts` (mapeadores `to*` completam campos ausentes; erros viram `AiResumeError` com `kind` `consent_required` | `ai_unavailable` | `already_decided` | `other`). Nada é enviado à IA antes da autorização (`AI_CONSENT_VERSION` vai no `PUT`); quem desliga volta para a autorização. Sugestão bloqueada nunca mostra "Aceitar"; `precisa_info` não tem "Aceitar" e a resposta vai como `editar` + `texto`. Diff ANTES/DEPOIS por palavra em `utils/textDiff.ts`; rótulos em `utils/aiResumeLabels.ts`. "Ouvir" não existe porque o front não usa `POST /voice/synthesize`
- `PageTemplate`: no celular sem cartão de fora (conteúdo na largura toda, em `<main>`); cartão só a partir do `md`. Componentes dentro dele não criam outro cartão em volta da tela inteira (ex.: `PhotoEditor`)
- Código por e-mail: sempre `CodeField` (um campo só, largura do formulário, `normalizeCode` guarda só os dígitos colados)
- Melhorar meu currículo com IA (`/melhorar-curriculo`, Titan CS-0955, CS-0957..0961, CS-0967, CS-0979): toda chamada do contrato `/profiles/me/ai/*` e `/profiles/me/versoes` passa por `services/aiResumeApi.ts` (mapeadores `to*` completam campos ausentes; erros viram `AiResumeError` com `kind` `consent_required` | `ai_unavailable` | `already_decided` | `other`). Nada é enviado à IA antes da autorização (`AI_CONSENT_VERSION` vai no `PUT`); quem desliga volta para a autorização. Sugestão bloqueada nunca mostra "Aceitar"; `precisa_info` não tem "Aceitar" e a resposta vai como `editar` + `texto`. Revisão das sugestões (CS-1027): padrão "uma de cada vez" (`SuggestionReview`: "Sugestão N de M", progresso, título do grupo, avanço automático para a próxima em aberto com aviso `aria-live` e foco no título do cartão, Anterior/Próxima, resumo no fim com links para Seu perfil hoje e vagas); "Ver todas de uma vez" mostra a lista por grupo; o modo fica em `localStorage` (`utils/suggestionReview.ts`, sempre em try/catch). Diff ANTES/DEPOIS por palavra em `utils/textDiff.ts`; rótulos em `utils/aiResumeLabels.ts`. "Ouvir" não existe porque o front não usa `POST /voice/synthesize`
- Interruptores da IA (CS-1019, plano em `docs/REVERSAO.md` do backend): `useFeatures()` (`services/featuresApi.ts`, `GET /features` uma vez por página; falha = tudo ligado). Entrada nova para a IA do currículo ou para a entrevista/voz checa `assistente_ia`/`entrevista` e some quando desligada; tela nova dessas funcionalidades entra em `App.tsx` dentro de `<FeatureGate feature=...>` (`molecules/FeatureOff.tsx`)
- Ícones: sempre do conjunto `atoms/icons.tsx` (monocromáticos, `currentColor`, decorativos); padrão visual = ícone `text-primary` em quadrado `bg-blue-100`. Nunca emoji como ícone
- `/comecar/metodo` e `/comecar/voz` usam `OnboardingTemplate` (título h1); a voz só libera "Continuar" com transcrição
- Voz (CS-1029): chamadas só via `services/voiceApi.ts` (`POST ${API_URL}/voice/transcribe` multipart campo `audio`; `POST /voice/talk` JSON `{prompt}`, opcional na tela); nunca `/api/*` relativo (o nginx do front não tem proxy). Erros `VoiceError` por `kind`; 401 fica na tela (`keepPageOnSessionExpiry`) e mostra o link de login com `voltar=/comecar/voz`; sem token o microfone fica desabilitado com o mesmo aviso. No E2E use `fakeMicrophone(page, tipos)` da spec do candidato
- Rotas onboarding: `/comecar/metodo`, `/comecar/voz`, `/comecar/curriculo`, `/comecar/passo/:n`, `/comecar/revisao`, `/comecar/confirmado`

## Deploy
- Produção na AWS (Titan GOL): `.github/workflows/deploy.yml` publica a cada push na `main` no S3 `conecta-senior-front-static-site` atrás do CloudFront (zoryuz-iac, módulo `spa_site`; fallback da SPA por CloudFront Function). Credenciais por OIDC; variáveis do repo `AWS_DEPLOY_ROLE_ARN`, `AWS_S3_BUCKET`, `AWS_CLOUDFRONT_DISTRIBUTION_ID`. `VITE_API_URL` vai no passo de build do workflow
- O DNS (`conecta-senior.zoryuz.com`, `senior-conecta.zoryuz.com`) vira no zoryuz-iac (`dns_target = "cloudfront"`; rollback `"tunnel"`). Até lá o container no titan (titan-pipelines) segue servindo o domínio

## Governança de artefatos
- Após cada pedido/entrega, atualizar `AGENTS.md`, `CHANGELOG.md` e `AI_USAGE.md`
- `AGENTS.md` deve refletir convenções, estrutura atual e padrões de nomenclatura
- `CHANGELOG.md` deve registrar alterações em [Unreleased] e versões concluídas
- `AI_USAGE.md` deve registrar: o que foi pedido, como foi pedido e o que foi entregue
- Código em inglês, textos de UI em português
- Validação obrigatória: `npm run build` e `npm run lint` sem erros
- **Sempre validar build Go antes de commit**: `go build -o /tmp/main ./cmd` deve passar sem erros

## Operações de produção
### Purge Cloudflare
Zona `zoryuz.com` ID: `caa770491f641bf280d7eac3843f6e84`
Token env: `CLOUDFLARE_PURGE_TOKEN` definido em `~/.zshrc`

Carregar env e purgar arquivos específicos:
```bash
source ~/.zshrc
curl -X POST "https://api.cloudflare.com/client/v4/zones/caa770491f641bf280d7eac3843f6e84/purge_cache" \
  -H "Authorization: Bearer $CLOUDFLARE_PURGE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"files":["https://senior-conecta.zoryuz.com/","https://senior-conecta.zoryuz.com/confirm","https://conecta-senior.zoryuz.com/"]}'
```

Purge total da zona:
```bash
source ~/.zshrc
curl -X POST "https://api.cloudflare.com/client/v4/zones/caa770491f641bf280d7eac3843f6e84/purge_cache" \
  -H "Authorization: Bearer $CLOUDFLARE_PURGE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"purge_everything":true}'
```

Executar purge após cada merge de front/backend que altera assets ou rotas SPA.

