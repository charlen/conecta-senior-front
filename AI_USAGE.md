# AI_USAGE.md - Conecta Sênior Frontend

Este documento registra o histórico de instruções naturais recebidas, interpretações técnicas e entregas realizadas pelo agente de IA durante a refatoração e evolução da UI do projeto Conecta Sênior.


## 2026-12-01 - Logo nas telas

**O que foi pedido**
Espalhar pelas telas a logo em SVG feita pelo Charlen (512px de largura), no melhor tamanho possível, sem E2E; depois, manter o fundo transparente na landing.

**Como foi pedido**
Em conversa com o Claude Code.

**O que foi entregue**
- `atoms/Logo` e a logo no lugar do texto "Conecta Sênior" nos cabeçalhos, login/cadastro, landing e páginas de conteúdo; `npm run build` e `npm run lint`; conferência visual por print do Chrome headless (sem E2E, a pedido)

## 2026-12-01 - Menu da conta e admin nas áreas do app (CS-1129 a CS-1133)

**O que foi pedido**
O admin era jogado para o painel e não usava o app como candidato ou empresa. Pedido: como na galeria, clicar no nome e escolher "Sair" ou "Painel administrativo", sempre conseguindo voltar à página inicial; cadastrar as tarefas num épico de usabilidade e fazer.

**Como foi pedido**
Em conversa com o Claude Code; tarefas cadastradas no épico #1022 (Ajustes de UX das telas) do projeto Conecta Sênior.

**O que foi entregue**
- Backend: admin aceito nas rotas de candidato e de empresa (`406fc48`)
- Front: `UserMenu` nos cabeçalhos do candidato, do recrutador, do painel e do onboarding; admin com área escolhida (candidato/empresa); "Voltar ao início" no painel
- Ajuste depois da comparação dos prints com a `main`: botão com o primeiro nome ("Minha conta"/"Conta" sem nome) e "Conectado como" no menu; cabeçalho da empresa sem quebrar a marca
- Validação: `npm run build`, `npm run lint`, vitest (232 testes), E2E completo (410 ok antes do ajuste final) e E2E do menu do admin depois dele; validação visual do ajuste final feita pelo Charlen (sem publicação na galeria, por prazo)

## Fase 1 - Normalização de botões e tema Material 3

**O que foi pedido**
Por linguagem natural, o desenvolvedor solicitou normalizar botões para o atom `Button` e tema Material 3, com correções em `EntrevistaPage`, `CurriculoPage`, `PreferenciasPage` e `VagasPage`. Padrão mantido de tamanho 52px, fonte 20px, foco visível, contraste 60+.

**Como foi pedido**
Especificação técnica de uso de `Button` com `variant="secondary"/"primary"`, substituição de `<textarea>` por atom `Textarea`, layout em `.row`, validação via `npm run lint` e `npm run build`.

**O que foi entregue**
- `EntrevistaPage` e `CurriculoPage` refatorados para usar `Button` atom
- `Textarea` atom adotado
- Validação `npm run lint` exit 0 e `npm run build` ✓ built
- Comentário na tarefa 707

## Fase 2 - Dados de vagas com título e descrição

**O que foi pedido**
As vagas do passo 5 estavam sem título e descrição; a demonstração precisava ter isso.

**Como foi pedido**
Solicitação natural para incluir título, descrição e demonstração completa.

**O que foi entregue**
- `src/mocks/data.ts` atualizado para campos MVP: empresa, cargo, tipo, area, desc, score, motivo
- `VagasPage` exibe título, descrição, motivo e Pill com % compatível
- Build e lint validados

## Fase 3 - Acessibilidade de contraste

**O que foi pedido**
Contraste da tela de detalhes da vaga estava baixo, usuário com 40 anos não conseguia ver direito.

**Como foi pedido**
Reclamação por linguagem natural sobre legibilidade.

**O que foi entregue**
- Tokens ajustados: `--md-sys-color-on-surface:#1a1a1a`, `--md-sys-color-on-surface-variant:#4a5568`, `--md-sys-color-outline:#5a6475`
- `.mut` agora usa `on-surface-variant`
- Build/lint OK

## Fase 4 - Badges para contexto

**O que foi pedido**
A linha “Meio período · Atendimento · Combina…” deveria ser badges com cor de fundo para separação de contexto.

**Como foi pedido**
Sugestão natural de UX com badges coloridos.

**O que foi entregue**
- Classe `.badge` adicionada em `tokens.css`
- `VagasPage` renderiza tipo, área e motivo como badges
- Build/lint OK

## Fase 5 - Refatoração completa para Tailwind com diretrizes WCAG 60+

**O que foi pedido**
Atuar como Engenheiro Frontend especialista em UX/UI e Acessibilidade WCAG. Refatorar telas Conecta Sênior com React, TypeScript e Tailwind CSS para público 60+, seguindo diretrizes detalhadas de paleta, tipografia, inputs, botões, stepper e cards de vagas.

**Como foi pedido**
Especificação técnica rigorosa com tokens Tailwind: bg-slate-50, text-slate-800/600, bg-blue-600, bordas slate, tamanhos mínimos lg/xl, line-height relaxed, inputs `w-full p-4 text-lg...`, botões `px-6 py-3.5 text-lg...`, stepper com barra progresso, cards com sombras suaves, tags e compatibilidade.

**O que foi entregue**
- Tarefas criadas e cadastradas: 708, 709, 710, 711, 712, 713
- Tailwind v4 configurado com `@import "tailwindcss"`, `tailwind.config.js`, `postcss.config.js`
- `PageTemplate`, `StepTemplate`, `Button`, `Input`, `Textarea`, `Label` refatorados
- `VagasPage` com cards Tailwind, badges, tag compatibilidade
- Build/lint OK

## Fase 6 - Correções de aparência e cor primária

**O que foi pedido**
Botões sem aparência, caixas de texto pequenas, cor #0ac removida, necessidade de botões grandes, caixas grandes, experiência 60+.

**Como foi pedido**
Reclamação natural e pedido para incluir cor #0ac e depois azul.

**O que foi entregue**
- Migração para Tailwind v4 correta com `@import`
- Cor primária `#0ac` adicionada, depois ajustada para `#2563eb` para contraste
- Botões aumentados para `px-8 py-4 text-xl min-h-[56px]`
- Inputs/Textarea `p-5 text-xl border-2 rounded-2xl`
- Labels `text-xl font-bold`
- Progress bar com background inline
- Build OK

## Fase 7 - Landing page inicial

**O que foi pedido**
Ajustar primeira tela para ficar semelhante a landing page, com título grande, subtítulo-slogan, breve descrição e CTA, elegante e acessível.

**Como foi pedido**
Exemplo de código React de landing page duas colunas fornecido, pedido para adaptar aplicando princípios de acessibilidade.

**O que foi entregue**
- `WelcomePage` refatorado para layout duas colunas
- Lado esquerdo azul com “Plataforma Exclusiva”, título 5xl/6xl
- Lado direito com slogan 4xl/5xl, descrição 2xl, aviso MVP amber, botão full-width
- Build OK

## Fase 8 - Governança e documentação

**O que foi pedido**
Commit e push para main, atualizar `AGENTS.md` e `CHANGELOG.md`.

**Como foi pedido**
Instruções naturais de versionamento e documentação.

**O que foi entregue**
- Commit e push da refatoração completa
- `AGENTS.md` atualizado com estrutura atual, convenções Tailwind v4, acessibilidade 60+
- `CHANGELOG.md` atualizado com entrada 2026-10-27 detalhando Added/Changed/Fixed
- Commits enviados para main

## Fase 9 - Internacionalização de código e governança de artefatos

**O que foi pedido**
Muitos arquivos e termos de código estavam em português; deveriam estar em inglês, mantendo apenas textos exibidos ao usuário em português. Planejar e executar correções sem quebrar nada. Atualizar artefatos `AGENTS.md`, `CHANGELOG.md` e `AI_USAGE.md`, e incluir instruções no `AGENTS.md` para que isso seja feito a cada pedido.

**Como foi pedido**
Solicitação natural de padronização de nomenclatura de código para inglês e atualização de documentação de governança.

**O que foi entregue**
- Tarefa 714 criada: Internacionalizar nomes de código do frontend para inglês
- Renomeação de arquivos:
  - `CadastroPage.tsx → RegistrationPage.tsx`
  - `CadastroForm.tsx → RegistrationForm.tsx`
  - `EntrevistaPage.tsx → InterviewPage.tsx`
  - `EntrevistaStep.tsx → InterviewStep.tsx`
  - `CurriculoPage.tsx → ResumePage.tsx`
  - `PreferenciasPage.tsx → PreferencesPage.tsx`
  - `VagasPage.tsx → JobsPage.tsx`
  - `PainelPage.tsx → DashboardPage.tsx`
  - `FluxoContext.tsx → FlowContext.tsx`
  - `useFluxo.ts → useFlow.ts`
- Atualização de todos os imports, exports e referências em `App.tsx`, páginas e componentes
- Tipos renomeados: `FluxoState → FlowState`, `FluxoContextType → FlowContextType`, `FluxoProvider → FlowProvider`, `useFluxo → useFlow`
- Textos de UI mantidos em português
- Build validado com sucesso
- `AGENTS.md` atualizado com estrutura em inglês e seção de governança de artefatos
- `CHANGELOG.md` atualizado com entrada [Unreleased] documentando internacionalização
- `AI_USAGE.md` atualizado com Fase 9
- Instruções de governança adicionadas ao `AGENTS.md` para atualizar artefatos a cada pedido

## Fase 10 - Wizard manual com barra de progresso

**O que foi pedido**
Implementar Wizard manual com barra de progresso, navegação Voltar/Continuar, validação gentil e “Adicionar outra” para experiências e formação.

**Como foi pedido**
Contexto de continuidade do Wizard, com estado Done/In Progress, e pedido para inserir passos restantes sem sobrescrever.

**O que foi entregue**
- Tarefa 759 criada e concluída
- `WizardPage.tsx` com `BarraProgresso`, `Button`, `Heading`, imports de `Input`, `Label`, `Textarea`, `useRascunhoPerfil`
- `renderStep` com switch para passos 1-6
- Componentes `StepDadosBasicos`, `StepExperiencias`, `StepFormacao`, `StepHabilidades`, `StepPreferencias`, `StepSobreMim`
- Rota `/comecar/passo/:n` em `App.tsx`
- Commit `feat: Tarefa 4 Wizard manual` e push
- Tarefa marcada como done no board

## Fase 11 - Envio de currículo em PDF

**O que foi pedido**
Página `/comecar/curriculo` com upload drag-and-drop, validação tipo/tamanho, tela progresso “Lendo seu currículo”, parse PDF, preenchimento de rascunho e fallback para preenchimento manual.

**Como foi pedido**
Continuidade do Wizard, tarefa 760.

**O que foi entregue**
- `CurriculoPage.tsx` com drag-and-drop, validação PDF ≤10MB, estado de carregamento
- Rota `/comecar/curriculo` em `App.tsx`
- Commit `feat: Tarefa 5 Envio de currículo PDF` e push
- Tarefa 760 marcada como done

## Fase 12 - Preenchimento por voz com adapters STT/TTS/Talker

**O que foi pedido**
Investigar titan-gateway que roteia 0.15→0.60 para STT/TTS/talker Llama3.1/3.2 e criar adapters limpos no conecta-senior-backend.

**Como foi pedido**
Análise do projeto titan-gateway e criação de adapters.

**O que foi entregue**
- Tarefa 761 concluída
- Investigação de `config/routes.yaml`: `/api/talk` → 192.168.0.60:11434, `/api/stt` → 8073, `/api/tts` → 8072
- `internal/voice/interfaces.go`, `adapters/stt_adapter.go`, `tts_adapter.go`, `talker_adapter.go`
- `internal/voice/service.go` e `handlers/voice_handler.go`
- Rotas `/voice/transcribe`, `/voice/synthesize`, `/voice/talk` no backend
- `VozPage.tsx` com gravação, STT e talker, rota `/comecar/voz`
- Commits e push em backend e front
- Tarefa 761 marcada como done

## Fase 13 - Revisão e confirmação

**O que foi pedido**
Página `/comecar/revisao` com resumo do rascunho, edição inline e botão Confirmar.

**Como foi pedido**
Continuidade do fluxo onboarding, tarefa 762.

**O que foi entregue**
- `RevisaoPage.tsx` com resumo de dados básicos, experiências, formação, habilidades, preferências e sobre
- Botão Confirmar persiste via `useRascunhoPerfil` e redireciona para `/comecar/confirmado`
- Rota `/comecar/revisao` em `App.tsx`
- Commit `feat: Tarefa 7 Revisão e confirmação` e push
- Tarefa 762 marcada como done

## Fase 14 - Confirmação final

**O que foi pedido**
Página `/comecar/confirmado` com mensagem de sucesso e CTA para vagas.

**Como foi pedido**
Continuidade do fluxo, tarefa 763.

**O que foi entregue**
- `ConfirmadoPage.tsx` com mensagem de sucesso e botão “Ver vagas”
- Rota `/comecar/confirmado` em `App.tsx`
- Commit `feat: Tarefa 8 Confirmação final` e push
- Tarefa 763 marcada como done

## Fase 15 - Documentação de artefatos

**O que foi pedido**
Atualizar `AGENTS.md` e `CHANGELOG.md` para refletir as 8 tarefas concluídas.

**Como foi pedido**
Solicitação explícita de atualização de artefatos.

**O que foi entregue**
- `AGENTS.md` atualizado com estrutura atual, hooks `useRascunhoPerfil`, páginas onboarding e rotas
- `CHANGELOG.md` [Unreleased] com Wizard, páginas onboarding, hook, adapters STT/TTS/Talker
- Commit `docs: atualizar AGENTS.md e CHANGELOG.md com onboarding` e push
- Validação `npm run build` e `npm run lint` sem erros

## Fase 16 - Correção de import do tipo Profile em HomePage

**O que foi pedido**
Fixar erro TS "Cannot find name 'Profile'" em `src/pages/HomePage.tsx` linha 11.

**Como foi pedido**
Solicitação natural para corrigir código com conteúdo do arquivo fornecido e problema descrito.

**O que foi entregue**
- Identificado tipo `Profile` em `src/types/profile.ts` já utilizado em `PerfilPage.tsx`
- Adicionado `import type { Profile } from '../types/profile'` em `HomePage.tsx`
- Validação `npm run lint` e `npm run build` sem erros
- `CHANGELOG.md` atualizado com Fixed
- `AI_USAGE.md` atualizado com Fase 16
- `AGENTS.md` mantido consistente com estrutura atual

## Fase 11 - Documentação de purge Cloudflare e governança de produção

**O que foi pedido**
Salvar procedimento de purge da Cloudflare em AGENTS.md para não perder novamente, após correção de db error no fluxo de confirmação por e-mail.

**Como foi pedido**
Solicitação natural para registrar passo-a-passo de purge usando token `CLOUDFLARE_PURGE_TOKEN` em `~/.zshrc`, zona `caa770491f641bf280d7eac3843f6e84`, com curl para `senior-conecta.zoryuz.com` e `conecta-senior.zoryuz.com`.

**O que foi entregue**
- Verificação de token via `source ~/.zshrc && printenv | grep CLOUDFLARE`
- Listagem de zona via API Cloudflare confirmando ID `caa770491f641bf280d7eac3843f6e84`
- Execução de purge por arquivos específicos e purge total da zona, ambos retornando `{"success":true}`
- Atualização de `AGENTS.md` com seção Operações de produção / Purge Cloudflare
- Atualização de `CHANGELOG.md` com registro de documentação
- Atualização de `AI_USAGE.md` com Fase 11

## Fase 10 - Fluidez visual inspirada na WelcomePage

**O que foi pedido**
WelcomePage está perfeita com elegância e separação de partes, mas as demais páginas estavam soltas. Quer algo mais fluido e semelhante à WelcomePage, mantendo foco em pessoas 60+.

**Como foi pedido**
Solicitação natural para comparar e criar plano de ajuste para deixar as páginas tão boas quanto a WelcomePage.

**O que foi entregue**
- Análise comparativa: WelcomePage usa layout full-screen duas colunas, imagem de fundo com gradientes, tipografia grande, espaçamento generoso; páginas de step estavam em card centralizado com espaçamento pequeno e inline styles
- `PageTemplate` ampliado para `max-w-5xl`, padding maior, cantos `rounded-[2.5rem]`
- `StepTemplate` melhorado com tipografia `text-3xl md:text-4xl lg:text-5xl`, gap `10`, barra progresso com `bg-primary`
- Criado `HeroStepTemplate` com grid `md:grid-cols-[1.1fr_1.9fr]`, painel visual esquerdo com imagem/gradiente e conteúdo direito
- `RegistrationPage` migrado para `HeroStepTemplate`, formulário com espaçamento `space-y-8`, botão full-width
- `InterviewPage` com card de pergunta, badge de progresso, textarea destacado e navegação em linha
- `PreferencesPage` com seleção em grid de botões grandes `min-h-[84px]`, estados ativos com `bg-primary`
- `ResumePage` com prévia visual de currículo, avatar, competências e interesses em cards
- Remoção de `style` inline, adoção total de Tailwind
- Atualização de `AGENTS.md`, `CHANGELOG.md` e `AI_USAGE.md` conforme governança
- Build validado com sucesso

---

**Resumo geral**
Todas as solicitações foram interpretadas por linguagem natural, traduzidas para especificações técnicas concretas, implementadas com validação de lint/build, documentadas em tarefas e commits, e alinhadas às diretrizes de acessibilidade WCAG para usuários 60+.

---

## 2026-11-26 Correção de erros de tipo (Claude Code)

**O que foi pedido:** analisar os 3 repos do conecta-senior e começar os ajustes para entrega do trabalho.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Corrigidos 3 erros de `tsc --noEmit` que o build do Vite não acusava (`HomePage`, `MinhasVagasPage`, `RevisaoPage`)
- Validação: `tsc --noEmit`, `npm run lint` e `npm run build` sem erros

---

## 2026-11-26 Páginas de Privacidade e Termos (Claude Code)

**O que foi pedido:** criar as páginas `/privacidade` e `/termos`, necessárias para a aprovação do SES em produção e para adequação à LGPD.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Política de Privacidade baseada nos dados realmente tratados pelo backend (perfil, currículo, voz, embeddings, e-mails transacionais)
- Termos de Uso com compromissos das empresas (vagas reais, não discriminação etária, sem cobrança do candidato)
- Template, molecule, rotas públicas, links na landing e aviso de consentimento no cadastro
- Validação: `tsc --noEmit`, `npm run lint` e `npm run build` sem erros

---

## 2026-11-26 Perfil canônico editável (Claude Code)

**O que foi pedido:** salvar, exibir e editar manualmente o perfil estruturado do candidato, vindo do PDF ou do wizard.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Revisão e Meu Perfil reescritos sobre o editor único
- Tipos/serviço/hook dedicados, sem `fetch` nos componentes

---

## 2026-11-26 Confirmação ao remover itens do perfil (Claude Code)

**O que foi pedido:** impedir remoção de informações do perfil sem confirmação, usando a modal personalizada do tema (criar seguindo atomic design se não existisse).
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Evolução do `ConfirmModal` existente (sem criar componente duplicado), compatível com o uso na `HomePage`
- Confirmação nas remoções do `ProfileEditor` com mensagem nomeando o item

---

## 2026-11-26 Perfil por seções para 60+ (Claude Code)

**O que foi pedido:** avaliar se muitas seções em sequência prejudicam usuários 60+ e aplicar o que o design atual recomenda.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Padrões "uma coisa por página" e "confira suas respostas" (GOV.UK) e revelação progressiva aplicados ao perfil
- Backend passa a aceitar salvar perfil incompleto (bloqueia só valores inválidos) para permitir salvar por seção
- Verificação visual com Cypress e API simulada (resumo, edição focada, confirmação de descarte)

---

## 2026-11-26 Troca de senha e foto de perfil (Claude Code)

**O que foi pedido:** permitir alterar a senha e a foto do perfil.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Telas focadas de foto e senha integradas ao fluxo do perfil
- Correção do tema Tailwind 4 (`@config`) descoberta na verificação visual com Cypress

---

## 2026-11-27 Matching real, cadastro 60+ e candidatos por vaga (Claude Code, agentes em paralelo)

**O que foi pedido:** atacar em paralelo as três frentes que faltavam para a apresentação.
**Como foi pedido:** linguagem natural; a sessão principal disparou 3 subagentes em worktrees isoladas (portas e bancos descartáveis próprios), revisou, integrou e consolidou a documentação.
**O que foi entregue:**
- `/vagas` com % real (`GET /match/me`), incluindo correção do bug de leitura de `float4[]` no backend que deixava o matching sem funcionar
- Cadastro e login redesenhados ("uma coisa por tela", código com reenvio e contagem, erros no campo)
- Tela de candidatos por vaga para empresas, com contato por WhatsApp/telefone/e-mail
- Validação: tsc, lint, build, vitest (10 testes) e Cypress com API simulada em desktop e celular

---

## 2026-11-27 Ajustes dos achados (Claude Code)

**O que foi pedido:** resolver os pontos em aberto apontados pelos agentes.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Fluxo de candidatura (candidato) e visão de inscritos (empresa)
- Senha mínima unificada, fallback de decodificação de foto
- Verificação com Cypress e API simulada (3 cenários)

---

## 2026-11-27 Dropdowns customizados (Claude Code)

**O que foi pedido:** customizar os dropdowns das páginas no padrão visual do app.
**Como foi pedido:** linguagem natural, em sessão com Claude Code (Opus) no VS Code.
**O que foi entregue:**
- Molecule `Dropdown` acessível (WAI-ARIA combobox) substituindo os 5 `<select>` nativos
- Teste Cypress de mouse, teclado (digitação para pular, Enter, Esc), clique fora e valor salvo; verificação de abertura para cima por medição no navegador

---

## 2026-11-27 Lado empresa para recrutador e separação de papéis (Claude Code, agente em paralelo)

**O que foi pedido:** melhorar o cadastro de vagas (público recrutador, não 60+) e garantir que empresa não caia nos fluxos de candidato.
**Como foi pedido:** linguagem natural; subagente em worktree isolada contra um contrato de API fixado antes, revisão e integração pela sessão principal.
**O que foi entregue:**
- `JobForm` com prévia ao vivo, `CompanyForm`, Minhas vagas, `/minha-empresa`, roteamento por papel
- 35 testes vitest, 22 cenários Cypress (desktop e celular) com API simulada

---

## 2026-11-27 Botão "Entrar" no celular (Claude Code)

**O que foi pedido:** no celular, o botão do topo da página inicial não levava nem ao cadastro nem ao login; deixar só "Entrar", abrindo a página de login.
**Como foi pedido:** linguagem natural, em sessão com Claude Code no servidor de casa.
**O que foi entregue:**
- `WelcomePage`: botão mobile renomeado para "Entrar" e apontando para `/entrar` (antes `#auth`, âncora inexistente)

---

## 2026-11-28 Base de testes E2E com evidências visuais (Claude Code, agente em worktree)

**O que foi pedido:** montar a base de testes E2E com prints desktop/mobile para a galeria de aprovação (titan-gallery), extensível para os grupos candidato e recrutador, e cobrir o grupo "público e autenticação" antes da apresentação de 2026-12-01.
**Como foi pedido:** linguagem natural com especificação detalhada (copiar o padrão do titan-tasks-front, Playwright em Docker, API simulada por `page.route`, publicação remota só preparada), em worktree `test/e2e-evidencias`, sem push nem PR.
**O que foi entregue:**
- `playwright.config.ts`, `e2e/docker-run.sh`, fixtures `test`/`data`/`mockApi`/`auth`/`shots` documentadas para extensão
- `e2e/public-auth.spec.ts` com prints numerados 01–27 em desktop e mobile: 28 testes verdes, 27 prints por dispositivo, idênticos byte a byte em 3 execuções seguidas (~40 s com o container aquecido)
- 2 testes `fixme` com o comportamento do PR #42 (guarda de sessão e volta à tela pedida), para ativar depois do merge
- `e2e/build-gallery.mjs`, `e2e/publish-remote.sh` (validado com `bash -n`, não executado) e seção "Testes E2E e evidências" no `AGENTS.md`

---

## 2026-11-28 E2E do grupo candidato (Claude Code, agente em worktree)

**O que foi pedido:** escrever a spec Playwright do grupo candidato (onboarding, currículo, voz, Meu perfil, foto, troca de senha, vagas, candidatura e sair) sobre a base de E2E, com prints 30–59 em desktop e mobile, sem alterar `src/` e registrando bugs do front.
**Como foi pedido:** linguagem natural com regras detalhadas (fixtures compartilhadas, `fillPassword`, dados do grupo em arquivo próprio, prints determinísticos), em worktree `test/e2e-candidato`, sem push nem PR.
**O que foi entregue:**
- `e2e/candidato.spec.ts` (15 testes por dispositivo, 30 prints por dispositivo) e `e2e/fixtures/candidatoData.ts` (handlers espelhando os handlers Go, PDF/PNG gerados em código)
- Dois ajustes mínimos na base: `blob:` liberado na rede de segurança do mock e relógio instalado antes de `FIXED_NOW`
- Lista de bugs/lacunas do front encontrados pelos prints (passo 7 vazio, nome não perguntado no wizard, sem validação gentil, "Tipo de vaga" perdido, experiências marcadas como atuais)


---

## 2026-11-28 E2E do grupo recrutador/empresa (Claude Code, agente em worktree)

**O que foi pedido:** spec Playwright do lado empresa (Minhas vagas, Dados da empresa, Nova vaga, Editar vaga, Candidatos da vaga, restrição de papel e Sair), desktop e mobile, prints 60–89, sem alterar `src/` e sem mexer nos arquivos compartilhados além do mínimo.
**Como foi pedido:** linguagem natural com especificação detalhada, em worktree `test/e2e-recrutador`, rodando em paralelo com o grupo candidato; sem push nem PR.
**O que foi entregue:**
- `e2e/recrutador.spec.ts` (16 testes × 2 dispositivos, 30 prints por dispositivo, idênticos byte a byte entre execuções; suíte inteira 60 verdes + 4 `fixme` em ~2,3 min) e `e2e/fixtures/recrutadorData.ts` com as regras de validação do backend e respostas de candidatos iguais ao handler Go
- Correção mínima em `e2e/fixtures/test.ts` (corrida do relógio sob carga)
- Bugs do front registrados no relatório (site sem `http://`, modalidade crua e layout 60+ em Candidatos da vaga, telas da empresa sem guarda de sessão)

---

## 2026-11-28 Sessão: telas protegidas e leitura do JWT (Claude Code)

**O que foi pedido:** corrigir dois problemas achados pelo agente de E2E lendo o código: telas protegidas sem sessão não levavam ao login, e a leitura do JWT com `atob` deslogava parte dos usuários ao recarregar.
**Como foi pedido:** linguagem natural, depois da explicação dos dois problemas.
**O que foi entregue:**
- Guarda de rota em `App.tsx` com retorno à tela pedida após o login (`utils/session.ts`, `isProtectedPath`/`afterLoginPath`)
- Tratamento global de sessão expirada só para os 401 do middleware de token
- `utils/jwt.ts` (base64url + UTF-8 + `exp`), usado por `AuthContext` e `roles.ts`; verificado com payloads contendo `-`/`_` e acentos

---

## 2026-11-28 Corrida no logout e no retorno pós-login (Claude Code)

**O que foi pedido:** resolver os conflitos do PR #43; a suíte E2E, rodando sobre o #42, revelou duas regressões.
**Como foi pedido:** linguagem natural.
**O que foi entregue:**
- `logout()` no `AuthContext` (sai sem re-renderizar), usado em `HomePage` e `RecruiterPageTemplate`
- `App.tsx`: em `/entrar` logado, redireciona com `afterLoginPath(role, ?voltar)`

---

## 2026-11-28 Correções dos achados da suíte E2E (Claude Code)

**O que foi pedido:** corrigir 13 bugs do front encontrados pela suíte E2E, priorizando o onboarding manual (fluxo principal da apresentação de 01/12): passo 7 vazio, nome nunca perguntado, "Tipo de vaga" perdido, validação gentil, experiências sempre "até hoje"; no lado empresa, site sem `https://`, Candidatos da vaga fora do `RecruiterPageTemplate` e filtro só no cliente; e pequenos (texto da landing, "·" solto, "Remoto Remoto", modal atrás do cabeçalho, nome acessível do `ProfileField`).
**Como foi pedido:** linguagem natural, lista priorizada com o número do print de cada achado, worktree e branch definidos, sem push/PR.
**O que foi entregue:**
- `WizardPage` reescrito em 7 passos reais com `ProfileField`/`useFieldError`/`Dropdown`; `utils/wizardValidation.ts`; `fromWizardDraft`/`mergeDraft` corrigidos; testes vitest para mapeamento e validação
- `normalizeWebsite` no `CompanyForm`; `CandidatosVagaPage` e `CandidateMatchCard` no padrão empresa; filtro de compatibilidade mantido no cliente (decisão registrada)
- `LegalLinks`, `JobCard` (`uniqueTags`), `ConfirmModal` (portal), `ProfileField` e texto da landing
- E2E: prints 31–35 do onboarding refeitos, 67 virou "site completado"; suíte rodada duas vezes com PNGs idênticos

---

## 2026-11-29 Melhorar meu currículo com IA (Claude Code)

**O que foi pedido:** as telas do diferencial "Melhorar meu currículo com IA" (Titan CS-0955, CS-0957..0961, CS-0967, CS-0979) para o público 60+: entradas no painel e no perfil, autorização antes do primeiro uso, "Seu perfil hoje", sugestões com antes/depois e decisão por sugestão, histórico de versões com restauração; contrato do backend (feito em paralelo) isolado num módulo; testes unitários e E2E com API simulada, prints da galeria em desktop e celular.
**Como foi pedido:** linguagem natural com o contrato da API, a lista de telas e os critérios de acessibilidade; branch `feat/ia-curriculo` a partir de `main`, sem push/merge/publicação; navegador só em Docker.
**O que foi entregue:**
- `services/aiResumeApi.ts` + `types/aiResume.ts` (contrato inteiro num arquivo), `utils/textDiff.ts` (diff por palavra), `utils/aiResumeLabels.ts`
- `MelhorarCurriculoPage` com `AiConsentPanel`, `ProfileDiagnosis`/`ScoreGauge`, `SuggestionCard`/`DiffText`, `VersionHistory`; cartão `AiResumeCta` em `/vagas` e `/meu-perfil`; rota protegida só para candidato
- Suposições de contrato registradas no relatório: `PUT consentimento` com `versao_texto = 'ia-curriculo-2026-11'`; `precisa_info` respondida como `editar` com `texto` = resposta; `campo` como caminho do perfil (`summary`, `skills`, `experiences[n].description`); `motivo` de versão com valores como `ia_sugestao`/`restauracao` (desconhecidos aparecem como vieram); 403 sem corpo também é `consent_required`
- "Ouvir" não foi feito: o front não usa `POST /voice/synthesize` hoje
- Testes: 24 novos no vitest; `e2e/ia-curriculo.spec.ts` (6 casos x 2 dispositivos) e prints 90–99 conferidos

---

## 2026-11-29 CS-1020: ícones azuis nas telas de método e de voz (Claude Code)

**O que foi pedido:** revisão da galeria nos prints 30 ("Como você prefere preencher?") e 39 ("Preencher por voz") do celular: telas ainda feias, pedindo ícones azuis como na revisão anterior; cartões de método com ícone, seta e estados claros; tela de voz no padrão das outras etapas, com botão grande de microfone e estados, dicas com ícones, nota de privacidade e "Continuar" só com transcrição; conjunto de ícones reutilizável.
**Como foi pedido:** linguagem natural pelo agente orquestrador, com os comentários do revisor, na branch atual `feat/ia-curriculo`, sem push/merge/publicação; prints regenerados e conferidos.
**O que foi entregue:**
- `atoms/icons.tsx` (SVGs) e `Icon` por nome; `CartaoOpcao` com `icone` e `seta`; `templates/OnboardingTemplate`
- `MetodoPage` e `VozPage` refeitas (comportamento da API de voz igual; só estados de tela e tratamento de erro novos)
- E2E: 2 casos novos (estados da voz e microfone bloqueado) e asserções de nome acessível; prints 30 e 39 conferidos em celular e desktop


## CS-1023 e CS-1024 - Campo do código e tela "Sua foto"

**O que foi pedido**
Revisão na galeria: o campo do código (prints 15 e 20) devia ocupar a largura inteira; a tela "Sua foto" no celular (print 44) tinha espaçamento ruim e devia ser cheia, sem o cartão de fora.

**Como foi pedido**
Comentários do usuário nos prints, repassados como tarefas com critérios: campo único com `inputMode`/`autoComplete`, colar com espaços/traços; no celular sem cartão externo, prévia maior, botões iguais na ordem Salvar, Escolher outra foto, Cancelar; `.png.change` ao lado de cada print alterado.

**O que foi entregue**
- `CodeField` na largura do formulário com dígitos grandes; `utils/code.ts` (`normalizeCode`) com testes
- `PageTemplate` sem cartão de fora no celular; `PhotoEditor` em um bloco, prévia `2xl`, botões empilhados
- E2E com asserções de largura, atributos, colagem e ordem/tamanho dos botões; prints refeitos e arquivos `.change`
---

## 2026-11-29 CS-1025: Nova vaga e Editar vaga em etapas (Claude Code)

**O que foi pedido:** revisão da galeria (prints 73 e 75 do celular, ~3,7 telas de rolagem): "telas que ficam gigantes poderiam ter etapas". Nova vaga e Editar vaga como etapas no padrão do cadastro (Empresa só sem cadastro, A vaga, Requisitos e habilidades, Condições, Revisão com a prévia e Publicar), validação por etapa, etapa na URL, rascunho entre etapas, Editar abrindo na revisão com "Alterar", acessível por teclado e leitor de tela; payloads iguais.
**Como foi pedido:** linguagem natural pelo agente orquestrador, na branch `fix/ux-vaga-etapas`, sem push/merge/publicação; E2E e prints regenerados, conferidos e com arquivos `.change`.
**O que foi entregue:**
- `JobForm` reescrito como etapas; `StepProgress` (molecule); `utils/jobSteps.ts`; `useUnsavedChangesGuard` com `onDiscard`
- Não existe campo "área" no contrato de vagas (`JobInput`); a etapa "A vaga" tem título e descrição, sem mudar o backend
- E2E do recrutador atualizado (prints 69–80) e testes unitários de `jobSteps`
---

## 2026-11-29 CS-1027: sugestões da IA uma de cada vez (Claude Code)

**O que foi pedido:** a tela de sugestões (print 94 do celular) tinha ~8,4 telas de rolagem; criar o modo padrão "uma de cada vez" (cabeçalho "Sugestão 3 de 6", progresso, título do grupo, as mesmas ações do cartão, bloqueada com motivo e "Próxima", avanço automático com aviso `aria-live` e foco no título, Anterior/Próxima, resumo final com links para Seu perfil hoje e vagas), manter "Ver todas de uma vez" e lembrar o modo no `localStorage`, sem mudar o contrato da API.
**Como foi pedido:** linguagem natural pelo agente orquestrador, na worktree `fix/ux-ia-uma-por-vez`, sem push/merge/publicação; E2E nos dois modos, prints regenerados e conferidos, `.png.change` nos prints novos/alterados.
**O que foi entregue:**
- `organisms/SuggestionReview.tsx` e `utils/suggestionReview.ts` (+ vitest); `MelhorarCurriculoPage` com o alternador de modo; `decide` passa a devolver o status
- A sugestão bloqueada entra na contagem ("Sugestão N de 7") e conta como vista ao aparecer; o aviso "vagas recalculadas" no modo uma de cada vez vai para o resumo (uma caixa verde por tela)
- Faixa de prints 90–99 cheia: novos prints com letra (94b, 95b, 96b), sem renomear os aprovados

---

## 2026-11-29 CS-1026 e CS-1028: índice no Meu perfil; Sumário e "Voltar ao topo" nas páginas legais (Claude Code)

**O que foi pedido:** Meu perfil muito longo no celular (prints 40 e 42, ~6,7 telas): índice "Neste perfil" com situação de cada parte e link, partes que abrem e fecham (incompletas abertas, completas fechadas no celular, estado guardado na aba), sem refazer a edição; mesmo padrão nas revisões 35 e 38 se o componente for o mesmo. Termos e Política de Privacidade: "Sumário" com links para cada título (com `id`) e botão flutuante "Voltar ao topo" acessível pelo teclado.
**Como foi pedido:** linguagem natural pelo agente orquestrador, na branch `fix/ux-perfil-docs`, sem push/merge/publicação; E2E e prints refeitos e conferidos, com notas `.png.change` nos prints alterados.
**O que foi entregue:**
- `ProfileIndex`, `SummaryCard` com título que abre/fecha e `SectionStatusChip`, `utils/profileSections.ts`; aplicado em `ProfileReviewFlow` (mesmo componente do perfil e das revisões; na revisão tudo começa aberto)
- `LegalPageTemplate` com Sumário, `id` por título (`utils/slug.ts`) e `BackToTop`
- Testes: vitest de `profileSections` e `slug`; E2E com um caso novo (perfil incompleto) e asserções novas; sem prints novos (faixas 01–99 cheias), prints 02, 03, 35, 38, 40, 42, 45 e 49 refeitos

---

## 2026-11-29 CS-1029: voz do onboarding chamando a API certa (Claude Code)

**O que foi pedido:** em produção `/comecar/voz` fazia `POST /api/stt` e `/api/talk` no domínio do front e recebia 405. Criar `services/voiceApi.ts` (`transcribe` em multipart com campo `audio` para `${API_URL}/voice/transcribe`, `talk` em JSON para `/voice/talk`, token Bearer, mensagens pt-BR para 401, 413, 502/503 e rede), escolher o formato do `MediaRecorder` (webm/opus, mp4 no Safari), manter a transcrição se o `talk` falhar, tratar o acesso sem login, testes unitários e E2E com interceptação da API.
**Como foi pedido:** linguagem natural pelo agente orquestrador, branch `fix/voz`, sem push/merge/publicação; lint, unit, build e E2E completo verdes; `.png.change` só nos prints que mudaram.
**O que foi entregue:**
- `services/voiceApi.ts` (+ vitest), `VozPage` usando o serviço, aviso de login com volta para a voz (`afterLoginPath`), `keepPageOnSessionExpiry` em `utils/session.ts`
- O nome do arquivo segue o formato (`fala.webm`, ou `fala.mp4` no Safari) para o backend reconhecer o áudio pela extensão também
- E2E: mock `/voice/transcribe` e `/voice/talk` em `fixtures/mockApi.ts`; casos de voz reescritos e novos; prints novos 39b (sem sessão) e 39c (transcrição); nenhum print existente mudou

## 2026-11-29 #971/#972/#974: preparar candidatura (currículo e carta por vaga, PDF acessível) (Claude Code, agente em paralelo)

**O que foi pedido:** na vaga, antes de se candidatar, adaptar o currículo (reordenar/realçar o que já existe, termos da vaga que a pessoa tem) com diff e aceitar/editar, sem alterar o perfil base e ligado à candidatura; carta de apresentação curta e editável que vai junto se o candidato quiser; PDF acessível do currículo. Mínimo de mudança em `/vagas` (outros agentes mexem lá).
**Como foi pedido:** agente na branch `feat/curriculo-carta-pdf` (front e backend), sem merge; prints com prefixo `f`.
**O que foi entregue:**
- Tela `PreparoCandidaturaPage`, `TailorItemCard`, `ResumePdfButton`, `services/jobPrepApi.ts` (+ vitest), rota e papéis
- Em `/vagas` só um link no cartão da vaga; em `/meu-perfil` um bloco para baixar o PDF
- E2E `preparo.spec.ts` (consentimento, decisões, carta, PDF, carregando, IA fora do ar, vaga inexistente) com prints f01–f12
## 2026-11-29 - Entrevista por voz: LGPD e limites (Claude Code, CS-1043/1044/1063/1064)

**O que foi pedido:** apagar as respostas da entrevista pelo perfil, retenção explicada no termo e na política, áudio das perguntas com cache no backend e limites de tempo/tamanho/custo com mensagens amigáveis.
**Como foi pedido:** tarefas do Titan Tasks repassadas pelo orquestrador a um agente Claude Code (Opus) em worktree próprio.
**O que foi entregue:** `ApagarRespostasEntrevista` em /meu-perfil, `interviewApi` (`deleteMyAnswers`, `turnAudio`, `limits`, `audio_seconds`, `daily_limit`, `ended_by`), termo v2, política com prazo configurável, e2e `entrevista-lgpd.spec.ts` (capturas i01–i06) e testes unitários; lint, build, vitest e e2e completo passando.

## 2026-11-29 Ajuda, minhas candidaturas e vagas sugeridas após salvar o perfil (Claude Code)

**O que foi pedido:** tarefas CS-1075 (página de ajuda), CS-1070 (minhas candidaturas) e CS-1076 (salvar o perfil atualiza as vagas sugeridas).
**Como foi pedido:** linguagem natural pelo agente orquestrador, branch `feat/candidato-ajuda-candidaturas`, sem merge/PR; `.change` nos prints novos e alterados.
**O que foi entregue:**
- `AjudaPage` + `content/ajuda.ts`, `MinhasCandidaturasPage`, `CandidateHeader`, `utils/applicationStatus.ts` (+ vitest), aviso de vagas atualizadas no `ProfileReviewFlow`
- E2E `candidato-ajuda.spec.ts` (prints d01–d07), mock `GET /applications/me` e `matching_updated` no `PUT /profiles/me`
---
## 2026-11-29 Métricas do painel admin (Claude Code, agente em paralelo)

**O que foi pedido:** página `/admin/metricas` com a força do perfil antes e depois da entrevista (CS-1057), o funil da entrevista por pergunta (CS-1058) e a aceitação das sugestões por tipo (CS-985), com gráficos simples e acessíveis e linguagem simples.
**O que foi entregue:** `AdminMetricasPage`, `MetricsCharts` (barras + tabela para leitor de tela), `adminMetricsApi` com mapeadores tolerantes; menu sem "em breve" em Métricas; vitest e e2e com prints a60–a62. Backend na branch `feat/metricas-admin` do conecta-senior-backend.
---

## 2026-11-29 - Status da vaga e painel da empresa, CS-1071/CS-1072 (Claude Code, agente empresa-vagas)

**O que foi pedido:** status aberta/pausada/encerrada com confirmação em Minhas vagas e na edição; candidato vê "vaga encerrada"/"pausada" quando já se candidatou; painel inicial da empresa com resumos e atalhos (buscar candidatos e perfil do candidato são de outro agente em paralelo).
**Como foi pedido:** agente paralelo em worktree próprio (`feat/empresa-vagas-painel`), contrato de API combinado com o backend da mesma branch, sem merge nem publicação na galeria.
**O que foi entregue:**
- `EmpresaPainelPage`, `JobStatusActions`, `utils/jobStatus.ts`, `toJobStatus` em `jobLabels`, `setJobStatus`/`getDashboard` em `companyJobsApi`
- Mock do e2e para `GET /companies/me/dashboard` (derivado de vagas e candidatos) e `PATCH /jobs/:id/status` (mesma regra de transição)
- **Dados enviados a modelos:** nenhum
- Testes: lint, build, vitest e e2e (recrutador, candidato, public-auth, ia-curriculo) verdes

## 2026-11-29 CS-1036, CS-1038 e CS-1065: testar o roteiro, persona na entrevista e comparar versões (Claude Code)

**O que foi pedido:** no editor de roteiros, testar uma pergunta (inclusive rascunho) e ver o que a IA faria sem criar sessão; garantir que saudação, despedida e tom da persona são usados de fato; comparar duas versões do roteiro de forma legível para leigos.
**Como foi pedido:** agente Claude Code (Opus) em worktree próprio (`feat/roteiro-teste-diff`), em paralelo com outros agentes; backend do teste na mesma branch do repositório da API.
**O que foi entregue:**
- `components/organisms/ScriptTestPanel.tsx` (teste com texto ou gravação, aprofundamento encadeado, itens extraídos, prompt recolhível) e `testTurn` em `services/adminApi.ts`
- `EntrevistaPage`: saudação antes da primeira pergunta e despedida no fim; editor com botões para ouvir abertura e encerramento
- `utils/scriptDiff.ts` + `ScriptDiffView.tsx` e "Comparar com…" em `AdminRoteirosPage`
- Testes: vitest do diff; e2e `e2e/admin-roteiro.spec.ts` (capturas a40–a42) e ajustes em `entrevista.spec.ts`/`admin.spec.ts`


## 2026-11-29 - Busca de candidatos e "Demonstrar interesse", CS-1073 / CS-1074 (Claude Code, agente empresa-candidatos)

**O que foi pedido:** telas da empresa para buscar candidatos por similaridade (texto livre, filtros, percentual mínimo) e ver o perfil respeitando a privacidade, com "Demonstrar interesse"; lado do candidato para ver e responder os interesses.
**Como foi pedido:** linguagem natural pelo agente orquestrador, branch `feat/empresa-busca-interesse` (com merge de `feat/candidato-ajuda-candidaturas` para usar o `CandidateHeader`), sem merge/PR; `.change` nos prints novos e alterados.
**O que foi entregue:**
- `BuscarCandidatosPage`, `PerfilCandidatoEmpresaPage`, `InteressesPage`, `InteressesAviso`, `CompatBadge`, `services/candidateSearchApi.ts`, `utils/interest.ts` (+ vitest), rotas e papéis
- E2E `empresa-candidatos.spec.ts` (prints c01–c15) com `fixtures/empresaCandidatosData.ts`; mock padrão `GET /profiles/me/interests` vazio
- Validação: `npm run lint`, `npm run build`, vitest e e2e completo no Docker
---

## 2026-11-29 Etarismo: experiência recente e guia de linguagem (Claude Code)

**O que foi pedido:** CS-0968 (destacar experiência recente e relevante para a vaga, como sugestão do assistente) e CS-0969 (guia de linguagem sem viés de idade: página pública e aviso no formulário de vaga).
**Como foi pedido:** linguagem natural pelo agente orquestrador, branch `feat/etarismo-guia`, sem merge/publicação.
**O que foi entregue:**
- Link no cartão da vaga, `?vaga=` em `/melhorar-curriculo`, cartão de ordem com Subir/Descer, `/guia-linguagem`, `AgeBiasNotice` no `JobForm`
- Orientações do guia rascunhadas com Ollama local (qwen3.5:9b) e revisadas à mão; exemplos vêm da lista do backend
- Vitest (`languageGuideApi`, `aiResumeApi`), E2E completo verde (172), prints h01–h07

## 2026-11-29 #976/#977: equivalências e cursos gratuitos para as lacunas (Claude Code, agente em paralelo)

**O que foi pedido:** mostrar cursos curtos e gratuitos de fontes brasileiras confiáveis para as lacunas entre o perfil e as vagas, com linguagem encorajadora e sem etarismo, e encaixar as sugestões de termos atuais da base de equivalências no fluxo de aceitar/editar/recusar.
**Como foi pedido:** worktree próprio na branch `feat/equivalencias-cursos`, contrato definido junto com o backend (mesma branch no `conecta-senior-backend`), sem merge.
**O que foi entregue:** página `/aprender`, `aprenderApi`, cartão no perfil, link no diagnóstico; as sugestões da base usam o tipo `termos` já existente (nenhuma mudança no componente de sugestões). Nenhum texto ou URL de curso foi gerado por IA: os dados de teste repetem cursos reais do catálogo do backend.
**Validação:** `npm run lint`, `npm run build`, vitest e e2e via Docker (spec próprio e suíte completa).
## 2026-11-29 CS-1007/1008/1009/1055: painel admin, IA sem deploy e entrevistas realizadas (Claude Code)

**O que foi pedido:** no painel, ver a saúde da IA (atualizando sozinha), editar as configurações com origem, validação, histórico e "voltar ao valor do ambiente", ações manuais com confirmação e registro, e ver as entrevistas realizadas (lista, detalhe e perguntas com mais pulos/aprofundamentos) para ajustar o roteiro.
**Como foi pedido:** agente Claude Code (Opus) em paralelo com outros; worktree próprio na branch `feat/admin-ia-entrevistas`, backend na branch de mesmo nome; sem merge.
**O que foi entregue:** `AdminIaVozPage` (polling de 10 s, estados explicados, latência, ações), `AiConfigPanel`, `AdminEntrevistasPage` e `AdminEntrevistaDetalhePage`; funções novas em `services/adminApi.ts`; "Voz da entrevistadora" intacta.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (Playwright no Docker) desktop e mobile.


## 2026-11-30 CS-1012/1013/1000: uso da IA por provedor, linha do tempo do breaker e alertas (Claude Code, agente observabilidade)

**O que foi pedido:** em "IA e voz", mostrar chamadas, erros, p50/p95 e tokens por provedor, tipo de uso e dia, com custo estimado do externo pelo preço configurável; mostrar quando a IA foi para o reserva e quando voltou, com motivo e aviso; deixar ligar o aviso por e-mail.
**Como foi pedido:** agente Claude Code (Opus) em paralelo; worktree próprio na branch `feat/observabilidade-ia`, backend na branch de mesmo nome; sem merge.
**O que foi entregue:** `AiUsagePanel` (cartões, atalhos de período, agrupamento e tabela; "não configurado" sem preço), `AiBreakerTimeline` (linha do tempo com motivo, quem fez e aviso enviado), seção "Custo e alertas" no `AiConfigPanel` (grupo `custo_alertas`), `getAiUsage`/`getBreakerEvents` em `services/adminApi.ts`, mocks em `e2e/fixtures/adminIaData.ts` e `e2e/admin-ia-obs.spec.ts` (prints a80–a82).
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (Playwright no Docker) desktop e mobile.

## 2026-11-30 CS-1054: voz (STT e TTS) configurável sem deploy (Claude Code)

**O que foi pedido:** trocar no painel os endereços do Whisper e do OmniVoice, idioma, voz, velocidade, tempo máximo e cache da voz (ambiente como base, banco prevalece, cache de 5 min), com confirmação ao trocar endereço, histórico e um teste rápido de transcrição e fala na tela.
**Como foi pedido:** agente Claude Code (Opus) em paralelo com outros; worktree próprio na branch `feat/voz-config`, backend na branch de mesmo nome; sem merge.
**O que foi entregue:** grupo "Voz: transcrição e fala" no `AiConfigPanel` (lista fechada para idioma e modo, confirmação para endereços), componente `VoiceQuickTest` (transcrever um arquivo, ouvir uma frase, testar os dois serviços via `GET /admin/voice/health`) e `getVoiceHealth` em `services/adminApi.ts`. `AdminIaVozPage` não foi alterada.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (`e2e/admin-voz-config.spec.ts`, prints a90–a92) desktop e mobile.

## 2026-11-30 CS-984/986/1059: impacto das melhorias no painel (Claude Code, agente impacto)

**O que foi pedido:** mostrar no painel se quem aceita melhorias da IA ou termina a entrevista tem matching melhor e mais retorno das empresas, deixando claro que é correlação e escondendo grupos pequenos.
**Como foi pedido:** agente Claude Code (Opus) em paralelo; worktree próprio na branch `feat/metricas-impacto` (front e backend); sem merge.
**O que foi entregue:** `ImpactSection` (nova seção no fim de `AdminMetricasPage`, mudança de 2 linhas na página), `getImpactMetrics` e mocks e2e.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (Playwright no Docker) desktop e mobile.
## 2026-11-30 CS-1080: estados de carregando, vazio e erro em todas as telas + README (Claude Code, agente estados-readme)

**O que foi pedido:** inventário de todas as telas com estados de carregando, vazio e erro com "Tentar de novo", responsividade no celular e no tablet, e README de como rodar o projeto.
**Como foi pedido:** agente Claude Code (Opus) em paralelo com os agentes de acessibilidade; worktree próprio na branch `feat/estados-readme` (backend: mesma branch, só README); sem merge.
**O que foi entregue:** `docs/estados-das-telas.md`; correções pequenas e locais com os padrões existentes (Spinner, caixa `role="alert"` com "Tentar de novo"), sem componente novo; projeto `tablet` e fumaça de rolagem horizontal; README do front e passo a passo de primeiro uso no backend.
**Validação:** `npm run lint`, `npm run build`, vitest e e2e via Docker (specs próprios e suíte completa).


---

## 2026-11-30 - Lacunas das jornadas da empresa e do sênior, CS-1081/1082 (Claude Code, agente lacunas-jornadas)

**O que foi pedido:** conferir os critérios das Tarefas 9 a 12 (764–767) contra o que existe e fechar o que faltar.
**Como foi pedido:** agente Claude Code (Opus) em paralelo com outros; worktree próprio na branch `feat/lacunas-jornadas` (front e backend); sem merge.
**O que foi entregue:** `EmpresasPage` (/empresas), `CadastroPage` com `tipoInicial` (/empresas/cadastro), `isValidCNPJ`/`maskPhone` e contato do recrutador no `CompanyForm`, grupos na tela de candidatos da vaga, aliases `/empresa/vagas*`. Nenhum dado novo vai para modelos de IA.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (Playwright no Docker) desktop e mobile dos grupos empresa, recrutador e público.

---

## 2026-11-30 - Acessibilidade das telas públicas e do candidato, CS-1078 (Claude Code, agente a11y-candidato)

**O que foi pedido:** auditoria com axe-core nas telas públicas e do candidato (desktop e celular), teclado nos fluxos-chave (entrar, candidatar-se, entrevista digitando, aceitar sugestão), diálogos com foco preso e correção do que aparecer (checklist da seção 8 do PLANO.md).
**Como foi pedido:** agente Claude Code (Opus) em paralelo com o agente da empresa; worktree próprio na branch `feat/a11y-candidato`; sem merge. O `qwen3-vl:8b` local olhou capturas; cada achado foi conferido (medição de contraste nos pixels, axe, recorte da captura) antes de mudar: só o selo do landing sobre a foto se confirmou (2,7:1); os demais (texto "cortado", chips pequenos) eram efeito do recorte ou já tinham 16px.
**O que foi entregue:** `e2e/a11y-candidato.spec.ts` (axe + alvos 48px + texto 16px + teclado + reflow 320px), foco visível global, h1/main por tela, `Alerta live`, `useFocusOnShow`, contraste e tamanhos.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E completo (Playwright no Docker) desktop e mobile; capturas comparadas pixel a pixel com `origin/feat/rodada-3`, cada alteração com nota `change`.

---

## 2026-11-30 - Acessibilidade das telas da empresa e do admin, CS-1079 (Claude Code, agente a11y-empresa)

**O que foi pedido:** auditoria com axe-core nas telas da empresa e do admin, teclado nos fluxos-chave, foco preso nos diálogos, tabela alternativa dos gráficos e correção do que aparecer (checklist da seção 8 do PLANO.md).
**Como foi pedido:** agente Claude Code (Opus) em paralelo com o agente do candidato; worktree próprio na branch `feat/a11y-empresa-admin`; sem merge. O `qwen3-vl:8b` local olhou as capturas; os achados foram conferidos (medição no navegador e axe) antes de mudar.
**O que foi entregue:** `e2e/a11y-empresa-admin.spec.ts` (axe + alvos + teclado), correções de nome acessível, lista de definição, rolagem com foco nas tabelas, contraste do avatar e alvos de 48px.
**Validação:** `npm run lint`, `npm run build`, vitest e E2E (Playwright no Docker) desktop e mobile.
## Golive dos fronts na AWS (Titan GOL-1105)

**O que foi pedido**
Plano de golive na org zoryuz começando pelos fronts: S3 via IaC, OIDC, GitHub Actions, subir as alterações e trocar o apontamento do subdomínio no Cloudflare, do mesmo jeito do zoryuzsite.

**Como foi pedido**
Em linguagem natural, com prioridade para hemo-conecta e conecta-senior; o plano inteiro registrado no titan-tasks (projeto GOL).

**O que foi entregue**
`.github/workflows/deploy.yml`: build com `VITE_API_URL=https://senior-api.zoryuz.com`, lint e testes antes, publicação no bucket `conecta-senior-front-static-site` pela role OIDC do repo, cache imutável em `assets/`, `index.html` com `no-cache` e invalidação do `index.html`. A virada do DNS de `conecta-senior.zoryuz.com` e `senior-conecta.zoryuz.com` fica no zoryuz-iac, depois da apresentação de 01/12.

## 2026-11-30 - Plano de reversão: esconder a IA quando desligada, CS-1019 (Claude Code)

**O que foi pedido:** desligar a funcionalidade de IA por configuração (flag) se algo der errado na apresentação, sem deploy, mantendo o resto do produto funcionando.
**Como foi pedido:** tarefa do Titan Tasks repassada pelo orquestrador a um agente Claude Code (Opus) em worktree próprio (`feat/reversao-flags`), junto com o backend (chaves `AI_ASSISTANT_ENABLED`/`INTERVIEW_ENABLED`, `GET /features` e `docs/REVERSAO.md` no repositório do backend).
**O que foi entregue:** `featuresApi` + `useFeatures`, `FeatureGate`/`FeatureOffNotice`, entradas escondidas quando desligado, seção do painel e `e2e/reversao.spec.ts`.
**Validação:** `npm run lint`, `npm test`, `npm run build`, `npm run e2e:typecheck` e E2E completo (Playwright no Docker, desktop, mobile e tablet). Prints não publicados na galeria.

