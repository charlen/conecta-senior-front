# Changelog

## [Unreleased]

### Added (logo)
- Logo da marca (`public/logo_conecta.svg`, 512x134) no átomo `atoms/Logo` (`img` com `alt="Conecta Sênior"`, altura por classe, largura proporcional): cabeçalhos do candidato, do onboarding, do currículo, do preparo da candidatura e da IA no currículo (`h-10 sm:h-12`), login/cadastro (`h-12 sm:h-14`), empresa (`h-8 sm:h-10`), painel (`h-9`, só a partir do `sm`), topo de Ajuda, Guia de linguagem e páginas legais (`h-12 md:h-14`) e a landing (`h-16 md:h-20 lg:h-24`, fundo transparente sobre a foto, dentro do `h1`). Sem E2E nesta entrega

### Added (CS-1129, CS-1131, CS-1132, CS-1133: menu da conta e admin nas áreas do app)
- `molecules/UserMenu`: menu da conta no nome do usuário (WAI-ARIA menu button: Enter/Espaço/seta abrem e focam o 1º item, setas/Home/End movem, Esc ou clique fora fecham e devolvem o foco; `size="lg"` 56px no público 60+, `md` 48px no recrutador/admin). Substitui o botão "Sair" no cabeçalho do candidato, do recrutador e do painel; o onboarding (`OnboardingTemplate`) passa a ter o menu quando há sessão. Itens montados por `utils/accountMenu`: todos têm "Sair" (com a confirmação de antes); o admin tem também "Painel administrativo" (ou "Voltar ao início" dentro do painel) e "Ver como candidato/empresa"
- Admin usa o app como candidato ou empresa (para testar): `utils/adminArea` guarda a área no `localStorage` (`cs_admin_area`, padrão candidato) e `utils/roles` (`areaRole`, `homePathFor`, `redirectFor`, `afterLoginPath`) trata o admin pela área escolhida, com `/admin` liberado só para ele. Entrar leva o admin à home da área, não mais ao painel. O backend aceita o admin nas rotas de candidato e de empresa (conecta-senior-backend `406fc48`)
- O botão do menu mostra o primeiro nome (sem nome no token: "Minha conta", "Conta" no celular); o menu aberto começa com "Conectado como" + nome e e-mail (quebra depois do "@"). Cabeçalho da empresa: a marca nunca quebra e os links do topo só aparecem a partir de 1280px (abaixo, as abas de baixo)
- Painel administrativo: "Voltar ao início" sempre visível no topo (no celular "Início", com nome acessível completo) e o menu da conta
- E2E: prints a93–a97 (menu do admin nas duas áreas, troca de área, painel com voltar, onboarding com menu) e teclado do menu; specs de candidato e recrutador saem pelo menu; o mock aceita o admin nas rotas de candidato e de empresa, como o backend; vitest de `roles` e `accountMenu`

### Added (CS-1019: plano de reversão)
- Interruptores da IA: `services/featuresApi.ts` lê `GET /features` uma vez (`{assistente_ia, entrevista}`; erro, 404 ou API antiga = tudo ligado) e `hooks/useFeatures`. Com a ajuda da IA desligada somem o cartão "Melhore seu currículo", "Aprenda algo novo", os links por vaga ("Destacar minha experiência", "Adaptar currículo e carta") e "Ver/editar currículo e carta enviados"; com a entrevista desligada some "Responder falando" (perfil e `/comecar/metodo`). `/melhorar-curriculo`, `/aprender`, `/vagas/:id/preparar`, `/comecar/entrevista` e `/comecar/voz` passam por `FeatureGate` (aviso curto com links que funcionam, sem chamar a API desligada). `503 ai_disabled`/`interview_disabled` com a tela aberta viram mensagem clara
- Painel `/admin/ia`: seção "Funcionalidades: ligar e desligar" no topo (grupo `funcionalidades`, `AI_ASSISTANT_ENABLED` e `INTERVIEW_ENABLED`)
- E2E `e2e/reversao.spec.ts` (prints r01–r05): estados desligados sem chamadas às rotas desligadas e sem erro no console; vitest de `featuresApi`

### Fixed (CS-1128: áudio do aprofundamento na entrevista)
- `/comecar/entrevista`: no aprofundamento, a voz repetia a primeira pergunta. O áudio do turno vem sempre da mesma URL e o navegador reaproveitava o que tinha guardado. `interviewApi.turnAudio` agora busca com `cache: 'no-store'`; o backend também passou a responder `no-store`. O e2e confere que cada turno busca o próprio áudio, sem cache.

### Fixed (CS-1083: reenviar e-mail de confirmação)
- `/confira-seu-email`: "Reenviar e-mail" chama `POST /users/resend-confirmation` (`authApi.resendConfirmation`), com espera de 60 s entre reenvios (botão desabilitado com a contagem), aviso de sucesso (`role=status`) ou erro (`role=alert`) que recebe o foco, e-mail lido de `?email=` (sem ele, campo de e-mail validado) e link "Já tenho o código: entrar"; o texto fala em código (o backend envia um código de 6 números)
- vitest de `authApi.resendConfirmation` e `utils/confirmEmail`; E2E em `public-auth.spec.ts` (prints 16b–16d) e axe dos novos estados em `a11y-candidato.spec.ts`

### Added (CS-1078: acessibilidade das telas públicas e do candidato)
- `e2e/a11y-candidato.spec.ts`: axe-core (WCAG 2.0/2.1/2.2 A e AA + boas práticas) em landing, entrar, cadastro, verificar, confira seu e-mail, ajuda, privacidade, termos, guia de linguagem, /empresas, começar (método, 7 passos, revisão, PDF, voz, confirmado), entrevista, vagas (lista, diálogo, vazia, erro), preparar, meu perfil, melhorar currículo, minhas candidaturas, interesses e aprender, em desktop e celular; alvos menores que 48px e textos menores que 16px reprovam; reflow em 320px sem rolagem lateral
- Fluxos só com teclado (desktop): entrar com código, candidatar-se (diálogo prende o foco, Esc volta ao botão), desistir em Minhas candidaturas, entrevista digitando, aceitar sugestão da IA

### Fixed (CS-1078)
- Foco visível forte para teclado em botões e links (contorno azul-escuro de 3px em `src/index.css`; os anéis `ring-primary/30` tinham ~1,6:1); `--focus-color: #fff` em fundo escuro
- Um `h1` e um `<main>` por tela: formulário passo a passo, /vagas, enviar currículo, confira seu e-mail, verificar e perfil confirmado; o "Conecta Sênior" do topo do candidato deixou de ser título; `Heading` ganhou `level`
- Barra de progresso do formulário com nome; ScoreGauge sem `figure role=img`; ordem dos títulos em /aprender; rodapé do entrar/cadastro dentro de `<footer>`
- Nome acessível de "Destacar minha experiência para esta vaga: <vaga>" começa pelo texto visível (WCAG 2.5.3); busca de vagas com nome
- "Não informado" com contraste suficiente (2,6:1 → acima de 4,5:1); selo do landing legível sobre a foto; "Olá", e-mail e resumo de /vagas e títulos das telas de confirmação em 18px ou mais
- `Alerta live` anuncia erros e sucessos ao leitor de tela (entrar, cadastro, perfil, foto, senha, verificar, PDF, voz, vagas); depois de confirmar candidatura, desistência ou interesse o foco vai para o aviso (`useFocusOnShow`), em vez de se perder no topo
- `PasswordChangeForm` no tamanho médio: "Não lembro minha senha atual" e "Mostrar a senha" com 48px e letra de 16px

### Added (CS-1012/1013: observabilidade da IA)
- "IA e voz": "Uso da IA" com chamadas, erros, tempo típico (p50) e nos piores casos (p95), tokens e custo estimado do externo, por provedor, tipo de uso ou dia (`GET /admin/ai/usage`); "Linha do tempo da IA" com cada troca de provedor, motivo e aviso enviado (`GET /admin/ai/breaker/events`); seção "Custo e alertas" (preço do externo por milhão de tokens, aviso por e-mail)
### Added (CS-1079: acessibilidade das telas da empresa e do admin)
- `e2e/a11y-empresa-admin.spec.ts` com `@axe-core/playwright` (WCAG 2.0/2.1/2.2 A e AA) em todas as telas da empresa (`/empresa/painel`, `/empresa/buscar`, `/empresa/candidatos/:id`, `/minhas-vagas` e `/empresa/vagas`, `/vagas/nova`, `/vagas/editar/:id`, `/vagas/:id/candidatos` e `/empresa/vagas/:id/candidatos`, `/minha-empresa`, `/empresas`, `/empresas/cadastro`) e do admin (roteiros, comparar, editor, testar, publicar, arquivada, IA e voz, voz da entrevistadora, entrevistas, métricas com as tabelas alternativas), em desktop e celular, com estados de carregando, vazio e erro; alvos menores que 44px também reprovam
- Fluxos só com teclado: criar vaga, mudar status, buscar e demonstrar interesse, editar e publicar roteiro, ações manuais da IA; diálogos prendem o foco, Esc cancela e o foco volta ao botão

### Fixed (CS-1079)
- Revisão da vaga: `<dl>` com `dt`/`dd` direto no grupo (o botão "Alterar" fica num `dd`)
- Nome acessível começa pelo texto visível (WCAG 2.5.3): "Ligar (11) … para Nome", "Ver na vaga: candidatos de …", "Comparar com outra versão: a versão N", "Usar como base a versão N (cria um rascunho)", "Ouvir referência de …"
- Tabelas das métricas: a área com rolagem lateral recebe foco (setas) e tem nome
- Avatar com iniciais: texto azul mais escuro (contraste 4,48 → acima de 7)
- Alvos de 48px nos menus da empresa e do admin (inclusive no celular, agora com fonte de 16px), "Sair", filtros e ações de Minhas vagas, links do painel, "Ver perfil completo", campos e botões do editor de roteiro, "Voltar ao normal" da velocidade da fala

### Added (CS-1054: voz sem deploy)
- `/admin/ia`, seção "Voz: transcrição e fala": endereços do Whisper e do OmniVoice, idioma (pt/en/es) e modo da voz em lista fechada, voz descrita, velocidade padrão, tempo máximo e cache, com origem, validação, histórico e "voltar ao valor do ambiente"; trocar um endereço pede confirmação
- "Teste rápido da voz" (`VoiceQuickTest`): transcrever um arquivo curto (texto e tempo), ouvir uma frase (toca e mostra o tempo) e testar os dois serviços de uma vez (`GET /admin/voice/health`, com latência e erro de cada um)
- `AiConfigItem` ganha `grupo: 'voz'`, `tipo: 'opcao' | 'frase'`, `opcoes` e `confirmar`; `getVoiceHealth` (+ vitest); E2E `e2e/admin-voz-config.spec.ts` (prints a90–a92) e `seedVoiceConfig` em `fixtures/adminIaData.ts`

### Added (CS-984 / CS-986 / CS-1059: impacto das melhorias)
- Seção "Impacto" em `/admin/metricas` (`ImpactSection`, busca `GET /admin/metrics/impact` com o período da página): compatibilidade com as vagas antes da primeira melhoria e hoje (top 10, mesmas vagas e posição média) e comparação de quem aceitou melhorias ou terminou a entrevista com quem não (candidaturas, interesses recebidos e aceitos, perfil aberto por empresas, aparições em busca), com o n de cada grupo, aviso "correlação, não causa", grupos com menos de 5 pessoas escondidos, tabela alternativa aos gráficos e estados de carregando, vazio e erro
- `getImpactMetrics`/`toImpactMetrics` em `services/adminMetricsApi.ts` (+ vitest); E2E em `admin-metricas.spec.ts`, prints a63 e a63b

### Added (CS-1080: estados de carregando, vazio e erro + README)
- "Tentar de novo" nas telas que mostravam o erro sem saída: `/vagas` (vagas sugeridas), `/meu-perfil` e `/comecar/revisao` (`useCandidateProfile().reload`), `/admin/metricas` (por parte), `/admin/roteiros/:id` (exceto roteiro inexistente), `/admin/ia` (sem leitura anterior), `/verificar` e `/confirm` (com "Ir para Entrar" e mensagem em pt-BR simples)
- `/vagas`: spinner no carregando e busca sem resultado com "Ver todas as vagas"
- Responsividade no tablet (768 px): menu do topo da empresa e tabela de `/minhas-vagas` só a partir de 1024 px; seletor de versão em `/admin/metricas` não estoura a largura
- Projeto Playwright `tablet` e `e2e/responsivo.spec.ts` (todas as telas, sem rolagem horizontal, desktop/mobile/tablet); `e2e/estados.spec.ts` (prints j01–j06)
- `docs/estados-das-telas.md` (página × carregando × vazio × erro × responsivo) e README com como rodar, e2e, capturas, galeria, `VITE_*`, papéis e pastas
### Added (CS-1081/1082: lacunas das jornadas da empresa e do sênior)
- `/empresas`: página pública para recrutadores (como funciona, por que contratar, chamada para o cadastro); link "Sou empresa e quero contratar" na página inicial
- `/empresas/cadastro`: cadastro que já começa como empresa (pula a escolha do tipo; "Voltar" mostra a escolha com "Quero contratar" marcado)
- Dados da empresa: CNPJ conferido pelos dígitos verificadores e bloco "Contato do recrutador" (nome e telefone com DDD, opcionais) em `/minha-empresa` e no passo 1 da nova vaga
- Candidatos da vaga separados em "Quem se candidatou" e "Sugeridos pelo sistema", cada grupo do mais compatível para o menos (a posição "Nº mais compatível" continua geral)
- Caminhos `/empresa/vagas` (Minhas vagas) e `/empresa/vagas/:id/candidatos` (candidatos da vaga), além dos atuais
### Added (golive na AWS, Titan GOL)
- `.github/workflows/deploy.yml`: a cada push na `main`, `npm ci` + lint + testes + build e publicação no S3 da zoryuz atrás do CloudFront (zoryuz-iac, módulo `spa_site`), com credenciais por OIDC (role que só aceita a `main` deste repo). `assets/` com cache de 1 ano (imutável), `index.html` com `no-cache` e invalidação só do `index.html`. Variáveis do repo: `AWS_DEPLOY_ROLE_ARN`, `AWS_S3_BUCKET`, `AWS_CLOUDFRONT_DISTRIBUTION_ID`. Enquanto o DNS aponta para o túnel, o container no titan segue servindo o domínio; a virada é no zoryuz-iac (`dns_target`).

### Added (#971 #972 #974: preparar candidatura)
- `/vagas/:id/preparar`: o que a vaga pede × perfil, currículo adaptado à vaga (diff, aceitar/editar/manter, bloqueadas, `[?]`, ordem das habilidades), carta de apresentação no tom escolhido e PDF acessível; nada altera o perfil base; "enviar junto com a candidatura" opcional
- Link "Adaptar currículo e carta para esta vaga" no `JobCard` (prop `prepareHref`) e bloco "Baixar meu currículo" em `/meu-perfil`
- `services/jobPrepApi.ts` (+ vitest), `TailorItemCard`, `ResumePdfButton`; rota protegida só de candidato (`isJobPrepPath`)
- E2E `e2e/preparo.spec.ts` (prints f01–f12) e `fixtures/preparoData.ts`; `MockReply.raw` para respostas não JSON (PDF)
### Added (#976/#977: equivalências e cursos gratuitos para as lacunas)
- Página `/aprender` (só candidato, protegida): para cada habilidade que as vagas de interesse e as mais próximas pedem, cursos curtos e gratuitos (instituição, duração, nível, certificado e link oficial em outra aba); aviso quando o currículo já mostra a habilidade com um nome antigo (ex.: "Datilografia" para "Digitação"); lacuna sem curso; "Para começar"; "Onde encontrar mais cursos gratuitos"; estados de carregando, vazio e erro com "Tentar de novo". Linguagem encorajadora, sem menção à idade
- `services/aprenderApi.ts` (`GET /profiles/me/aprender`, mapeadores com padrões; descarta links sem https) e `types/aprender.ts`
- Entradas: cartão "Aprenda algo novo, de graça" no fim do `/meu-perfil` e link "Ver cursos gratuitos para essas habilidades" no "Seu perfil hoje" de `/melhorar-curriculo`
- E2E `e2e/aprender.spec.ts` (prints g01–g06, inclusive a sugestão de termo atual vinda da base de equivalências) e vitest do serviço; prints 40, 41, 42, 45 e 92 alterados pelo novo cartão/link
### Added (CS-1073, CS-1074: busca de candidatos e "Demonstrar interesse")
- `/empresa/buscar`: busca de candidatos por texto livre (similaridade), filtros de cidade, UF, modalidade e área e compatibilidade mínima; resultados com % e "Ver perfil"; estados inicial, carregando, vazio e erro (503 com mensagem da API)
- `/empresa/candidatos/:id`: perfil para a empresa com contato protegido até o aceite; "Demonstrar interesse" com vaga opcional e mensagem curta; status enviado/aceito/recusado; contato (WhatsApp, telefone, e-mail, LinkedIn) depois do aceite; compatibilidade com a vaga quando aberto pelos candidatos da vaga
- `/interesses`: o candidato vê os interesses (pendentes primeiro), aceita ou recusa com confirmação e pode mudar de ideia; aviso em `/vagas` e item "Interesses recebidos" no menu do candidato
- Menu da empresa: "Buscar candidatos"; cartão de candidato da vaga: "Ver perfil completo"
### Added (CS-1043, CS-1044, CS-1063, CS-1064: entrevista por voz, LGPD e limites)
- Meu perfil: parte "Suas respostas da entrevista por voz" com "Apagar minhas respostas da entrevista", confirmação na própria página (o que sai e o que continua no perfil), estados de apagando, erro e sucesso → `DELETE /interview/sessions/me`
- Entrevista: o áudio de cada pergunta vem de `GET /interview/sessions/:id/turn/audio` (cache persistente no backend); backend sem a rota → `POST /voice/synthesize` como antes
- Limites de `GET /interview/limits` (público): tempo máximo da gravação (para sozinha; aviso quando faltam 30 e 10 segundos), `audio_seconds` enviado com a resposta por voz, 429 `daily_limit` com caminho para preencher digitando, fim antecipado (`ended_by`) explicado na tela de preparar sugestões; gravação sem som pede para gravar de novo
- Termo de voz `2026-11-v2`: diz que a gravação não é guardada, o tempo por resposta, por quanto tempo o texto fica e onde apagar. `/privacidade` mostra o prazo configurado e o direito de apagar as respostas
- Candidatos da vaga (CS-1077): quem só foi sugerido (sem candidatura nem aceite do interesse) aparece com "Contato liberado após candidatura ou aceite", sem e-mail, telefone ou foto (`contact_released`/`interest_status` da API); no celular o menu da empresa cabe em uma linha (5 itens, "Nova")

### Added (CS-1075, CS-1070, CS-1076: ajuda, minhas candidaturas e vagas sugeridas após salvar o perfil)
- `/ajuda` pública (com ou sem login): perguntas frequentes em linguagem simples para candidatos e empresas (cadastro, como a IA ajuda e que não inventa nada, entrevista por voz, candidatura, privacidade, como apagar dados) e contato por e-mail. O e-mail vem de `VITE_CONTACT_EMAIL` (build arg no Dockerfile); sem ele, usa o da Política de Privacidade. Sem telefone
- Link "Ajuda" no rodapé (`LegalLinks`) e no novo menu do candidato
- `CandidateHeader`: topo das telas do candidato com menu (Vagas sugeridas, Minhas candidaturas, Meu perfil, Ajuda; `CANDIDATE_LINKS`) e "Sair" com confirmação; fixo só a partir de `md`
- `/minhas-candidaturas` (candidato, protegida): `GET /applications/me`, vagas com data da candidatura e situação da vaga (`open`/`paused`/`closed` → Vaga aberta/pausada/encerrada; `freeze`/`close` tolerados), desistir com confirmação, estados de carregando, vazio e erro com "Tentar de novo"
- Meu perfil: ao salvar, o aviso diz se as vagas sugeridas foram atualizadas na hora (`matching_updated` do `PUT /profiles/me`) ou se serão em alguns minutos, com link "Ver vagas sugeridas"
### Added (CS-1057, CS-1058, CS-985: métricas no painel admin)
- `/admin/metricas` deixa de ser "em breve" (só a linha de Métricas no menu mudou): período (De/Até e atalhos de 7, 30 e 90 dias) e três partes — força do perfil antes e depois da entrevista (cartões e barras por parte do perfil), onde as pessoas param na entrevista (funil por pergunta, por versão do roteiro, com desistências, pulos, pedidos de mais detalhes e tempo médio) e o que fazem com as sugestões da IA (aceitas, editadas e recusadas por tipo, filtro por origem: assistente ou entrevista)
- Gráficos em barras HTML escondidos do leitor de tela, sempre com tabela equivalente (botão "Ver em tabela" mostra na tela); estados de carregando, vazio e erro por parte
- `services/adminMetricsApi.ts` (`GET /admin/metrics/interview|profile-strength|suggestions?de=&ate=`), `components/organisms/MetricsCharts.tsx`; vitest do serviço; e2e `admin-metricas.spec.ts` com prints a60–a62
### Added (CS-1071/CS-1072: status da vaga e painel da empresa)
- Painel da empresa em `/empresa/painel` (nova página inicial da empresa depois do login e na marca do topo): vagas abertas, candidaturas novas (7 dias), total, pausadas/encerradas, atalhos para publicar vaga, `/empresa/buscar` e Minhas vagas, candidaturas recentes e candidatos sugeridos com a compatibilidade, que levam para `/empresa/candidatos/:id?vaga=`; estados de carregando, vazio e erro. Usa `GET /companies/me/dashboard`
- Status da vaga `open` | `paused` | `closed` (Aberta, Pausada, Encerrada; `freeze`/`close` legados convertidos): em Minhas vagas e em Editar vaga, botões Pausar, Encerrar, Retomar e Reabrir com confirmação, via `PATCH /jobs/:id/status`; encerrada só pode ser reaberta. Em Editar vaga o status saiu do formulário (vale na hora)
- Candidato: vaga pausada/encerrada em que já se candidatou aparece no fim de `/vagas` com o aviso "Vaga pausada"/"Vaga encerrada", sem botão de candidatura e sem percentual
- Rotas `/empresa/*` são da empresa (`isCompanyOnlyPath`); menu ganhou "Painel"
- Prints novos b01–b07; prints alterados 13, 24, 27, 60, 61, 76, 78, 80

### Added (CS-1036, CS-1038, CS-1065: roteiro da entrevista no painel)
- Editor do roteiro: área "Testar uma pergunta" (CS-1036). Escolhe a pergunta, ouve na voz do roteiro, responde digitando ou gravando (transcrição por `/admin/voice/transcribe`) e vê a avaliação da IA (suficiente/motivo), o aprofundamento que seria feito (dá para responder a ele e seguir) e os itens que iriam para o perfil; o prompt efetivo fica num bloco recolhível. Usa o que está na tela, mesmo sem salvar, via `POST /admin/interview/scripts/:id/test-turn`; nada é gravado
- Persona (CS-1038): a entrevista do candidato mostra e fala a saudação do roteiro antes da primeira pergunta de uma sessão nova e mostra/fala a despedida enquanto prepara as sugestões (espera o áudio, no máximo 20 s); no editor, a prévia marca "Abertura" e "Encerramento" com botões para ouvi-los na voz e velocidade escolhidas
- Lista de roteiros: "Comparar com…" em cada versão do histórico (CS-1065) mostra o que mudou entre duas versões (ou um rascunho), bloco por bloco e pergunta por pergunta, com etiquetas nova/removida/alterada/mudou de lugar e "Antes"/"Depois" de cada campo (`utils/scriptDiff.ts`)
### Added (CS-0968 e CS-0969: etarismo)
- Cartão de vaga (candidato): link “Destacar minha experiência para esta vaga” → `/melhorar-curriculo?vaga=ID`; a tela mostra a vaga (título via `GET /jobs/:id`) e manda `vaga_id` em `POST /profiles/me/ai/sugestoes`; 404 `job_not_found` avisa e volta para o currículo todo
- Sugestão “Ordem das experiências” (campo `experiences_order`): antes/depois em listas numeradas com marca “subiu”; “Mudar a ordem” com botões Subir/Descer (sem digitar, nada pode sair)
- Página pública `/guia-linguagem` (empresas e candidatos): orientações e exemplos “em vez de / prefira” da lista curada do backend (`GET /guia-linguagem`), com carregando e erro
- Nova/editar vaga: `AgeBiasNotice`, aviso não bloqueante (`POST /jobs/lint-linguagem`, 700 ms após parar de digitar) com termo, porquê, alternativas e “Trocar por …”; se a verificação falhar, nada aparece
- E2E `e2e/etarismo.spec.ts` (prints h01–h07); mock padrão de `GET /guia-linguagem` e `POST /jobs/lint-linguagem` (sem achados) em `fixtures/mockApi.ts`; prints 50, 53–57 e 90 mudaram (link no cartão)
### Added (CS-1007/1008/1009/1055: painel admin, IA sem deploy e entrevistas)
- `/admin/ia`: a situação da IA se atualiza sozinha a cada 10 s (pausa com a aba oculta) e explica cada estado em linguagem simples (normal, usando o reserva, voltando ao normal, fixado); quem responde agora; tempo de resposta por provedor (média e última); últimas falhas
- Ações manuais com confirmação: fixar na IA da casa, mandar tudo para o externo (desativado sem externo configurado) e voltar ao automático, com a última ação e quem fez (`POST /admin/ai/actions`)
- Configurações da IA editáveis (`AiConfigPanel`): valor em uso, origem (do ambiente, alterado no painel, padrão), validação no navegador e do servidor, "Voltar ao valor do ambiente" com confirmação e histórico (quem, quando, antes, depois). A chave do externo aparece só como "Configurada (oculta)" e não é editável
- Seção "Entrevista: limites e privacidade" com as chaves `INTERVIEW_*` (tempo de resposta, tamanho do áudio, entrevistas por dia, tempo total, falas, aprofundamentos, guarda do texto, do áudio e da fala pronta), inteiros validados
- Aviso discreto: o estado da IA fica na memória da API (por instância)
- `/admin/entrevistas`: perguntas que pedem atenção (média de aprofundamentos e taxa de pulo por pergunta) e lista paginada das entrevistas (só com consentimento de voz; candidato só por nome e id do perfil); `/admin/entrevistas/:id` com perguntas, transcrições, avaliação da IA e sugestões geradas. "Entrevistas" saiu do "em breve" (Métricas continua)
- Testes: vitest dos mapeadores (segredo nunca em claro), validação e chamadas; E2E com fixtures `e2e/fixtures/adminIaData.ts`; prints novos a15–a21, alterados a09 e a10

### Fixed (CS-1029: voz do onboarding dava 405 em produção)
- `/comecar/voz` chamava `/api/stt` e `/api/talk` no domínio do front (o nginx não tem proxy: 405). Agora tudo passa por `services/voiceApi.ts`: `transcribe(blob)` → `POST ${API_URL}/voice/transcribe` em `multipart/form-data` (campo `audio`, arquivo `fala.webm`/`fala.mp4` com o tipo real da gravação) e `talk(prompt)` → `POST ${API_URL}/voice/talk` (JSON `{prompt}`), com `Authorization: Bearer`
- Erros viram `VoiceError` com mensagem própria em pt-BR: 401 sessão expirada (fica na tela, apaga o token e oferece "Entrar na minha conta"), 413 gravação longa demais, 400 gravação ilegível, 500/502/503/504 serviço de voz indisponível, falha de rede, transcrição vazia; outro código mostra o número do erro
- Gravação: `MediaRecorder` com `audio/webm;codecs=opus`, senão `audio/mp4` (Safari/iOS), senão o padrão do navegador; o Blob vai com o tipo real; o microfone é desligado ao parar
- A resposta do `/voice/talk` é opcional: se falhar, a transcrição continua na tela e "Continuar" funciona
- Sem sessão (o onboarding abre sem login e `/voice/*` exige token): aviso "Para usar a voz, entre na sua conta." com link para `/entrar?voltar=/comecar/voz` e para preencher digitando; o microfone fica desabilitado. `afterLoginPath` passa a devolver o candidato a telas de `/comecar/*`
- `utils/session.ts`: `keepPageOnSessionExpiry(init)` deixa uma chamada tratar o próprio 401 sem o redirecionamento global
- Testes: vitest de `voiceApi` (corpo multipart, cabeçalhos, mapa de erros, formato), do redirecionamento de sessão e de `afterLoginPath`; E2E de voz agora simula `http://api.test/voice/*` (mock com `needAuth`), confere multipart e `Authorization`, e cobre mp4, `talk` com 503, 413/503/502, 401 e sem sessão até o login; prints novos 39b e 39c

### Fixed (CS-1023: campo do código na largura inteira)
- `CodeField` (cadastro e entrar): o campo do código ocupa a largura do formulário, igual ao botão "Entrar"/"Confirmar e entrar" (sem `max-w-sm`), com fonte maior (`text-4xl`, `md:text-5xl`), dígitos espaçados e altura mínima de 80px; continua um campo só, com `inputMode="numeric"`, `autoComplete="one-time-code"`, rótulo, dica e erro acessíveis
- Colar o código com espaços, traço ou texto em volta ("123 456", "123-456", "Seu código é: 123456") guarda só os dígitos (`utils/code.ts`, `normalizeCode`, com testes vitest)
- E2E: um único campo, largura e posição iguais às do botão, `inputmode`/`autocomplete`/descrição acessível e colagem "123 - 456"; prints 09, 10, 14, 15 e 20 refeitos

### Fixed (CS-1024: tela "Sua foto" sem cartão de fora no celular)
- `PageTemplate` (Meu perfil, revisão do onboarding, páginas legais): no celular o conteúdo ocupa a largura toda, sem o cartão branco de fora (bordas e margens deixam de dobrar com os cartões internos); a partir do `md` continua um cartão só. O conteúdo agora fica num `<main>`
- `PhotoEditor`: sem cartão próprio (um bloco só no celular, um cartão só no desktop), prévia maior (`Avatar size="2xl"`, 240–256px) e botões empilhados do mesmo tamanho na ordem Salvar, Escolher outra foto, Cancelar; sem foto nova o botão principal é "Escolher foto" (o "Salvar" desabilitado deixou de aparecer)
- E2E: ordem e tamanho dos botões da prévia, "Escolher foto" antes de escolher; prints 44 e 46 (desktop e celular) e, no celular, 02, 03, 35, 38, 40–43, 45, 47–49 refeitos
### Changed (CS-1025: Nova vaga e Editar vaga em etapas)
- `/vagas/nova` e `/vagas/editar/:id` deixaram de ser uma página longa (prints 73 e 75 do celular tinham ~3,7 telas de rolagem) e viraram etapas com "Passo X de N" e barra segmentada, no padrão do cadastro (`StepProgress`, com `aria-current="step"`): [1 Dados da empresa, só quando a empresa ainda não tem cadastro] → A vaga (título, descrição) → Requisitos e habilidades → Condições (modalidade, local, faixa salarial com "a combinar", tipo de contratação) → Revisão (resumo com "Alterar" por parte, prévia "Como o candidato verá", situação da vaga e Publicar/Salvar)
- Cada etapa valida só os próprios campos (erros no campo como antes, foco no primeiro erro); "Voltar" mantém o que foi digitado; a etapa fica em `?etapa=N` (voltar/avançar do navegador percorrem as etapas; link direto não pula etapa incompleta); o título da etapa (h2) recebe o foco a cada troca
- Editar vaga abre na Revisão; "Alterar" abre só aquela etapa, com "Voltar à revisão"; congelar/fechar ficam na Revisão. Erro 422 do servidor leva à etapa do campo; 409 `company_required` volta para a etapa da empresa
- Rascunho em memória + `sessionStorage` (`conecta.vaga.rascunho.nova` / `.<id>`, o da edição preso ao `updated_at` da vaga), apagado ao publicar/salvar ou ao confirmar "Sair sem salvar" (`useUnsavedChangesGuard(dirty, onDiscard)`). Corpo de `POST /jobs` e `PUT /jobs/:id` idêntico
- `utils/jobSteps.ts` (etapas, campos por etapa, `validateStep`, `furthestReachable`, `stepFromSearch`, rascunho) com testes no vitest
- E2E recrutador reescrito para as etapas (obrigatórios, descrição curta, habilidade repetida, salário máximo menor que o mínimo, empresa sem cadastro até publicar, voltar do navegador, revisão, alterar, congelar, encerrar, sair sem salvar); prints 69–80 renumerados dentro da mesma faixa
### Changed (CS-1027: sugestões da IA uma de cada vez)
- `/melhorar-curriculo`: as sugestões abrem no modo "uma de cada vez" (novo `SuggestionReview`): "Sugestão 3 de 7", barra de progresso e título do grupo, o mesmo `SuggestionCard` (Aceitar / Editar / Recusar, pergunta de `precisa_info`, bloqueada só com o motivo), "Anterior" e "Próxima"; depois de cada decisão a tela passa para a próxima em aberto, com aviso visível em `aria-live` e foco no título do cartão; no fim, resumo ("Você revisou 6 sugestões: 3 aceitas, 1 editada, …") com links para Seu perfil hoje e Ver minhas vagas e "Revisar as que faltam" se sobrou alguma. No celular, ~1,7 tela por sugestão em vez de ~8 telas de lista
- "Ver todas de uma vez" / "Ver uma de cada vez" alterna para a lista anterior; a escolha fica em `localStorage` (`utils/suggestionReview.ts`, com try/catch). Contrato da API igual
- `IconChevronLeft` em `atoms/icons.tsx`; título do `SuggestionCard` focável (`tabIndex=-1`) e ligado à posição por `aria-describedby`
- `shot()` aceita uma letra depois do número (`94b-...`) porque a faixa 01–99 está cheia; E2E: caso "uma de cada vez" e caso "ver todas" (com modo lembrado após recarregar); prints 94, 95, 96 refeitos e 94b, 95b, 96b novos, com `.png.change`
### Changed (CS-1026: Meu perfil com índice e partes que abrem e fecham)
- `/meu-perfil`, revisão do onboarding (`/comecar/revisao`, prints 35 e 38) e revisão do currículo lido: novo índice "Neste perfil" (`ProfileIndex`) no alto com Contato, Resumo, Experiências, Formação, Habilidades e Preferências, cada um com link para a parte e etiqueta "Completo" / "Falta preencher" (`SectionStatusChip`; opcionais vazias em âmbar com "(opcional)")
- Os seis cartões do resumo (`SummaryCard`) abrem e fecham pelo título (botão com `aria-expanded`/`aria-controls`, seta em quadrado azul-claro); "Alterar" continua no cabeçalho do cartão, mesmo fechado, e a edição segue igual (uma tela focada por parte)
- Estado inicial: partes incompletas sempre abertas; completas fechadas só no celular (até 767px) em `/meu-perfil`; na revisão do onboarding tudo começa aberto (a tela existe para conferir cada resposta). A escolha da pessoa fica guardada por parte na aba (`sessionStorage`, `cs_secao_aberta:<modo>:<parte>`, com `try/catch`); link do índice abre a parte fechada; a parte editada (ou a foto) volta aberta depois de salvar
- `utils/profileSections.ts` (situação de cada parte, estado guardado) com testes; ícones novos `IconChevronDown` e `IconAlertCircle`
- E2E: índice e etiquetas nas revisões e no perfil, cartões fechados no celular e abertos no computador, link do índice, estado lembrado depois de recarregar, perfil incompleto (caso novo, sem print); prints 35, 38, 40, 42, 45 e 49 refeitos

### Changed (CS-1028: Sumário e "Voltar ao topo" em Termos e Política de Privacidade)
- `LegalPageTemplate`: "Nesta página" virou "Sumário" (navegação com nome, duas colunas a partir do `md`, links maiores); cada título h2 tem `id` legível (`/privacidade#seus-direitos`, via `utils/slug.ts`) e recebe o link do Sumário
- Botão flutuante "Voltar ao topo" (`BackToTop`, ícone `IconArrowUp`): aparece só depois de rolar uma tela, é um `<button>` comum (Tab + Enter), volta ao topo (sem animação com `prefers-reduced-motion`) e põe o foco no título da página
- E2E: Sumário com um link por parte, `id` dos títulos, salto pelo Sumário, botão pelo teclado e sumindo no topo; print 03 agora mostra Termos depois de usar o Sumário, com o botão; `shot(..., { keepScroll: true })` para imprimir a tela onde o teste parou

### Changed (CS-1020: telas de método e de voz com ícones azuis)
- `/comecar/metodo`: cada opção do `CartaoOpcao` ganhou ícone azul em quadrado azul-claro (documento, teclado, microfone) e seta à direita; o cartão inteiro é o botão (nome acessível = título + descrição), com borda azul no hover, anel de foco e estado pressionado
- `/comecar/voz` refeita no mesmo modelo do método (`OnboardingTemplate`: barra com o nome, título h1, subtítulo): botão grande de microfone (círculo azul de 112–128px) com rótulo "Toque para começar a falar" e estados pronto / gravando (anel pulsando só sem `prefers-reduced-motion`) / processando, mensagem de status (`role="status"`), "O que entendemos" com a transcrição, 3 dicas numeradas com ícones azuis, nota de privacidade; "Continuar" desabilitado até haver transcrição, com a dica "Grave sua fala para continuar."; erro de microfone bloqueado ou de áudio não entendido em `Alerta`. Chamadas `/api/stt` e `/api/talk` iguais
- Novo conjunto de ícones `src/components/atoms/icons.tsx` (SVG monocromático, traço 2, `currentColor`, `aria-hidden`); o atom `Icon` deixou de ser um marcador com emoji e passa a desenhar pelo nome (`<Icon name="mic" />`), usado em `BotaoOuvir` e `CampoComVoz`
- Novo template `OnboardingTemplate` (cartão só a partir do `md`; no celular o conteúdo ocupa a largura toda)
- E2E: títulos das duas telas agora são h1; nomes acessíveis dos cartões; estados da voz com microfone e `MediaRecorder` simulados (gravando, processando, transcrição, Continuar liberado) e microfone bloqueado; prints 30 e 39 refeitos

### Added (Melhorar meu currículo com IA — CS-0955, CS-0957..0961, CS-0967, CS-0979)
- Nova tela `/melhorar-curriculo` (`MelhorarCurriculoPage`, só candidato; `utils/roles.ts` protege a rota) com entradas pelo cartão `AiResumeCta` em `/vagas` e `/meu-perfil`
- Autorização antes do primeiro uso (`AiConsentPanel`): o que a IA faz, o que nunca faz, uso dos dados, caixa obrigatória com erro gentil; nada é enviado à IA antes do aceite; "Desligar a ajuda da IA" com `ConfirmModal`
- "Seu perfil hoje" (`ProfileDiagnosis` + `ScoreGauge`): nota 0–100 com rótulo simples ("Bom, pode melhorar"), o que falta por seção, o que as vagas parecidas pedem (links para `/vagas#job-<id>`, que agora rola até a vaga) e habilidades transferíveis com o trecho citado da experiência
- Sugestões (`SuggestionCard` + `DiffText`): gerar com aviso de espera, cartões agrupados por tipo ("Seu resumo", "Suas experiências como conquistas", "Palavras mais atuais", "Cuidados com a idade", "Habilidades"), ANTES/DEPOIS lado a lado (empilhado no celular) com diff por palavra (`utils/textDiff.ts`), "Por que", Aceitar / Editar (textarea no cartão) / Recusar, pergunta de `precisa_info` respondida como `editar` + `texto`, bloqueada só com "Não aplicamos esta sugestão porque…", 409 tratado como "já revisada", progresso "X de Y revisadas", aviso "Seu currículo foi atualizado" e "vagas compatíveis recalculadas" quando `embedding_atualizado`
- 503 `ai_unavailable` explica que o currículo não foi alterado e oferece "Tentar de novo"; 403 `consent_required` volta para a autorização
- Versões anteriores (`VersionHistory`): lista com data por extenso e motivo em linguagem simples, "Voltar para esta versão" com confirmação
- `services/aiResumeApi.ts`: único ponto do contrato `/profiles/me/ai/*` e `/profiles/me/versoes`, com mapeadores tolerantes (`toDiagnosis`, `toSession`, `toVersions`) e `AiResumeError` por tipo
- Testes: vitest para cliente/mapeadores (`aiResumeApi.test.ts`), diff (`textDiff.test.ts`), rótulos (`aiResumeLabels.test.ts`) e rota; E2E `e2e/ia-curriculo.spec.ts` (6 casos x 2 dispositivos, prints 90–99) com handlers em `e2e/fixtures/iaCurriculoData.ts`
- `shot(..., { element })` em `e2e/fixtures/shots.ts` para imprimir só uma região de páginas longas (o print de página inteira do iPhone falha acima de 32767 px)

### Fixed (achados da suíte E2E)
- Onboarding manual: o passo 7 era um texto provisório; agora o wizard tem 7 passos reais (nome, contato e cidade, experiências, estudos, habilidades, preferências, profissão e sobre você)
- Onboarding: o nome completo nunca era perguntado e a revisão sempre abria com "Falta seu nome completo"; agora é o passo 1 e a única resposta obrigatória
- Onboarding: "Tipo de vaga" se perdia na revisão; virou "Tipo de contratação" (`Dropdown`, enum do backend) e `fromWizardDraft` mapeia para `preferences.job_type` (texto livre antigo também: "CLT", "Remoto"); `mergeDraft` passa a preencher `job_type`
- Onboarding: validação gentil com `ProfileField`/`useFieldError`, UF por `Dropdown`, rótulos em vez de placeholders; "Continuar" só bloqueia nome vazio, telefone inválido e experiência sem cargo
- Onboarding: experiências deixaram de sair sempre "até hoje"; o passo pergunta início/fim e "Trabalho aqui atualmente", e só isso marca `current`
- Dados da empresa: site sem protocolo ("www.empresa.com.br") era recusado pelo backend (422); agora `https://` é completado e placeholder/mensagem mostram o formato certo
- Candidatos da vaga: sem cabeçalho EMPRESAS/Sair, em tamanhos 60+ e com modalidade crua ("presencial"); agora usa `RecruiterPageTemplate`, densidade md e `utils/jobLabels`
- Landing: "generation 60+" → "geração 60+"; links legais empilhados no celular, sem o "·" solto
- `JobCard`: tags repetidas ("Remoto" de local e modalidade) aparecem uma vez (`uniqueTags`)
- `ConfirmModal` ficava atrás do cabeçalho sticky no celular; agora abre em portal com `z-[100]`
- `ProfileField`: nome acessível "Senha atual(obrigatório)" ganhou o espaço
- Vitest só coleta `src/**/*.test.ts(x)` (antes pegava `e2e/` e `.e2e-node_modules/` e falhava)

### Added
- Testes E2E com Playwright 1.65.1 em Docker e evidências visuais para o titan-gallery: API simulada no próprio Playwright (`e2e/fixtures/mockApi.ts`, contrato do backend, estado em memória), dados fixos (`data.ts`), sessões por papel com JWT falso (`auth.ts`), prints `NN-slug.png` + `.png.title` por dispositivo (`shots.ts`); projetos `desktop` (1440x900) e `mobile` (iPhone 13), relógio, fuso e animações fixos
- Grupo "público e autenticação" (`e2e/public-auth.spec.ts`): landing, páginas legais, cadastro passo a passo (erros, e-mail já cadastrado, cadastro pendente, código, sucesso candidato/empresa), entrar por código e por senha, Voltar das etapas, roteamento por papel e acesso sem sessão
- Grupo "candidato" (`e2e/candidato.spec.ts`, 15 testes x 2 dispositivos, prints 30–59): onboarding manual completo com "Adicionar outra" e conferência do `PUT /profiles/me`, currículo em PDF (arquivo inválido, multipart, revisão com o resumo da IA), tela de voz, Meu perfil (resumo, 422 no campo, salvar, sair sem salvar), foto (recorte 512x512, presign → PUT → confirm, remover com confirmação), troca de senha por senha atual e por código (401 sem perder a sessão), vagas (ordem por compatibilidade, vazio, erro, sem compatibilidade), candidatura/desistência, 422 de perfil incompleto e sair; dados e handlers do grupo em `e2e/fixtures/candidatoData.ts`
- Grupo "recrutador/empresa" (`e2e/recrutador.spec.ts`, prints 60–89, desktop e mobile): Minhas vagas, Dados da empresa, Nova vaga, Editar vaga, Candidatos da vaga, restrição de papel (empresa nunca chama endpoints de candidato) e Sair; dados e regras do backend em `e2e/fixtures/recrutadorData.ts`
- Scripts `e2e`, `e2e:docker`, `e2e:shots`, `e2e:publish` (publicação remota no celta via `e2e/publish-remote.sh`) e `e2e:typecheck`

### Fixed
- Sair levava a `/entrar?voltar=...` em vez da página inicial: limpar o token no estado re-renderizava a tela protegida e a guarda do #42 redirecionava antes. Novo `logout()` no `AuthContext` sai sem re-renderizar
- Voltar à tela pedida depois do login falhava às vezes: em `/entrar`, o redirecionamento por papel agora usa o mesmo `afterLoginPath` da tela de login
- E2E: rede de segurança do mock deixa passar `blob:` (o WebKit roteava a prévia da foto e a bloqueava) e o relógio é instalado 1 min antes de `FIXED_NOW` (o `pauseAt` falhava às vezes com "Cannot fast-forward to the past" sob carga)
- E2E: fixture de relógio instalava em `FIXED_NOW` e às vezes falhava com "Cannot fast-forward to the past" sob carga; agora instala um minuto antes e pausa em `FIXED_NOW`
- Telas protegidas (`/vagas`, `/meu-perfil` e área da empresa) abertas sem sessão agora levam a `/entrar` e, depois do login, voltam à tela pedida (antes `/vagas` ficava em "Carregando vagas…" para sempre e `/minhas-vagas` mostrava "sessão expirou" sem saída)
- Sessão expirada no meio do uso (401 do middleware de autenticação) encerra a sessão e leva a `/entrar` com aviso; 401 de senha atual ou código errado continua tratado na tela
- Token vencido no `localStorage` é descartado ao abrir o app (sem apagar rascunhos)
- `AuthContext` decodificava o JWT com `atob` direto; payloads base64url com `-`/`_` falhavam e deslogavam a pessoa ao recarregar. Novo `utils/jwt.ts` (`decodeJwtPayload`, base64url + UTF-8) usado também por `utils/roles.ts`
- `WelcomePage` no celular: o botão do topo apontava para a âncora inexistente `#auth` e não levava a lugar nenhum; agora é só "Entrar" e abre `/entrar` (o cadastro segue em "Começar minha jornada")
- `AuthStepTemplate`: o "Voltar" deixou de ser link sublinhado (seta e texto saíam com sublinhados separados) e virou um botão discreto com ícone de seta (sem borda nem sombra, fundo leve no hover/foco), alvo de 56px

### Added
- Cadastro/edição de vagas para recrutador (`JobForm`): prévia ao vivo com o `JobCard` do candidato, habilidades em chips (`SkillsInput`), salário com máscara BRL e "A combinar", modalidade/contratação/status via `Dropdown` com dicas, validação no campo (cliente e 422 do servidor), aviso de alterações não salvas (`useUnsavedChangesGuard` + `ConfirmModal`)
- Bloco "Dados da empresa" (`CompanyForm`, `PUT /companies/me`) na primeira vaga e no 409 `company_required`; não cria mais uma empresa "Empresa" a cada vaga
- Minhas vagas com `GET /companies/me/jobs`: painel com contadores, tabela (desktop) / cartões (celular), filtro por status (`JobStatusBadge`), nº de candidaturas, aviso "analisando para compatibilidade", "Ver candidatos" e "Editar"
- Página `/minha-empresa` (dados da empresa e troca de senha) e `RecruiterPageTemplate` com cabeçalho EMPRESAS
- Roteamento por papel (`utils/roles.ts`): empresa vive em `/minhas-vagas` e nunca abre telas de candidato (`/vagas`, `/meu-perfil`, `/comecar/*`); candidato vive em `/vagas`; destino pós-login/cadastro vem do `role` do JWT
- Rótulos amigáveis para modalidade, contratação e status (`utils/jobLabels`), também no `JobCard` em `/vagas`

### Changed
- Páginas de vaga sem `fetch` direto (`companyJobsApi`); variantes `size="md"` em `Button`, `Dropdown`, `ProfileField` e `PasswordChangeForm` para o lado recrutador

### Added
- `Dropdown` (molecule): lista suspensa no tema, padrão WAI-ARIA "select-only combobox" — teclado completo (setas, Home/End, PageUp/PageDown, digitar para pular, Enter/Espaço, Esc, Tab), leitor de tela (`role=combobox`/`listbox`, `aria-activedescendant`, `aria-selected`), opções grandes (≥ 56px) com dica opcional e ✓ no selecionado, abre para cima quando falta espaço, fecha ao clicar fora

### Changed
- Todos os `<select>` nativos substituídos pelo `Dropdown`: UF, modalidade e tipo de contratação no perfil (com dicas explicando cada opção) e status da vaga em incluir/editar vaga

### Added
- Candidatura de verdade em `/vagas`: "Candidatar-me" abre `ConfirmModal` explicando o que a empresa verá; depois o card mostra "Você se candidatou a esta vaga" e "Desistir da candidatura" (confirmação `danger`). Perfil incompleto (422) mostra "Completar meu perfil" (`jobsApi.apply`/`withdraw`)
- Empresa em `/vagas/:id/candidatos`: contagem de quem se candidatou, selo "Candidatou-se em dd/mm/aaaa" e filtro "Só quem se candidatou"

### Changed
- Senha mínima do cadastro passa a 8 caracteres (igual ao backend e à troca de senha)
- Recorte da foto com alternativa via `<img>` quando `createImageBitmap` falha (Safari, HEIC de iPhone)

### Added
- `/vagas` usa `GET /match/me` (`services/jobsApi.ts`): vagas ordenadas da mais para a menos compatível, selo grande "87% compatível com você" no novo molecule `JobCard` (com faixa salarial), aviso "Completar meu perfil" quando o matching ainda não está disponível e estados de carregando/erro/vazio
- Página `/vagas/:id/candidatos` (`CandidatosVagaPage`, organism `CandidateMatchCard`): empresa vê candidatos ordenados por compatibilidade, com filtro (Todos / 60%+ / 80%+), habilidades, experiências principais e contato por WhatsApp, telefone e e-mail (`utils/contact.ts` com testes); serviço `companyJobsApi.ts`
- Cadastro (`/cadastro`) e login (`/entrar`) redesenhados para 60+ no padrão "uma coisa por tela": título em forma de pergunta, "Passo X de Y", um botão principal e "Voltar" sempre visível (`AuthStepTemplate`)
- Campo de código único (numérico, `one-time-code`, aceita colar) e reenvio com contagem regressiva e dicas de onde procurar o e-mail (`CodeField`, `ResendCode`, `useCountdown`)
- Erros no próprio campo com orientação e foco automático (`useFieldError`); login com caminho principal (código) e alternativo (senha) claros; `authApi` ganha `requestCode`, `verifyCode` e `AuthApiError`

### Changed
- `MinhasVagasPage`: botão primário "Ver candidatos"; placeholder "Candidatos — Em breve" removido do `App.tsx`
- Páginas de vagas e autenticação sem `fetch` direto nos componentes
- `ProfileField` aceita `hideRequirement` (telas de uma pergunta)

### Fixed
- `/vagas`: cartão do perfil mostra a foto salva (`photo_url` assinada) ou as iniciais, no lugar da imagem fixa do pravatar

### Changed
- Foto de perfil enviada direto do navegador para o S3 privado via URL assinada (`profileApi.uploadPhoto`: presign → PUT no S3 → confirmação); exibição usa `photo_url` assinada vinda do perfil. Removido `usePhotoUrl` (blob com header de auth)

### Added
- Foto de perfil: `Avatar` (atom, iniciais como alternativa), `PhotoEditor` (organism) com recorte quadrado 512px no navegador (`utils/image.ts`, remove EXIF/GPS), troca e remoção com confirmação
- Troca de senha: `PasswordChangeForm` (organism) com senha atual **ou** código por e-mail ("Não lembro minha senha atual"), mostrar senhas e erros por campo
- Cartão "Senha de acesso" e foto no cartão "Seus dados" em `/meu-perfil`

### Fixed
- Cores do tema (`primary`, `success`, `error`, `surface`...) nunca eram aplicadas: Tailwind 4 só lê `tailwind.config.js` com `@config` em `index.css`. A escala de fontes customizada foi removida do config para não inverter `text-2xl` > `text-3xl`
- `Button` (atom) com estilo de desabilitado
- Cabeçalho e rodapé da página aparecem só no resumo do perfil (telas focadas mostram apenas o próprio título)

### Changed
- Perfil (revisão do onboarding e `/meu-perfil`) reestruturado para 60+: resumo em cartões somente leitura com "Alterar" por seção, faixa com o que falta para completar, obrigatórios primeiro e opcionais em "Quer completar mais?"; edição de uma seção (ou de uma experiência/formação) por vez em tela focada, com "Sair sem salvar?" ao cancelar com alterações
- `ProfileEditor` substituído por `ProfileReviewFlow` + `ProfileSectionFields` (organisms) e `SummaryCard` (molecule)
- Remover habilidade também pede confirmação

### Changed
- `ConfirmModal` (molecule) acessível: `role="alertdialog"`, foco preso no diálogo, Esc e clique fora cancelam, foco devolvido ao fechar, rótulos configuráveis e `tone="danger"` (botão vermelho, foco inicial em Cancelar)
- `Button` (atom) com `forwardRef`
- `ProfileEditor`: remover experiência, formação ou habilidade pede confirmação no `ConfirmModal` (itens recém-adicionados e vazios saem direto)

### Added
- Editor único de perfil (`ProfileEditor` organism + `ProfileField` molecule) acessível 60+: obrigatório/opcional sinalizado, erros por campo com foco, experiências/formação com adicionar/remover, habilidades em chips, UF em lista
- `/comecar/revisao` e `/meu-perfil` usam o perfil canônico (`types/candidate.ts`, `services/profileApi.ts`, `hooks/useCandidateProfile.ts`) e salvam via `PUT /profiles/me`
- Upload de PDF guarda o `profile_draft` do backend; wizard manual é convertido por `utils/profileMapping.ts`

### Added
- Páginas `/privacidade` (Política de Privacidade, LGPD) e `/termos` (Termos de Uso), públicas inclusive para usuários logados
- `LegalPageTemplate` (template) com sumário navegável, botão Voltar e tipografia 60+
- `LegalLinks` (molecule) no rodapé da landing e nas páginas legais
- Conteúdo legal tipado em `src/content/legal.ts` (`src/types/legal.ts`)
- Aviso de consentimento com links para Termos e Privacidade no passo de e-mail do cadastro

### Fixed
- `HomePage` e `MinhasVagasPage`: tipagem de `Company.CompanyName` ao mapear vagas da API (erro TS2339)
- `RevisaoPage`: período da experiência derivado de `inicio`/`fim` (campo `periodo` inexistente em `Experiencia`)

### Added
- Documentação de Operações de produção em AGENTS.md: procedimento de purge Cloudflare com zona `caa770491f641bf280d7eac3843f6e84` e uso de `CLOUDFLARE_PURGE_TOKEN` via `~/.zshrc`
- Wizard manual com barra de progresso, navegação Voltar/Continuar, validação gentil e “Adicionar outra” para experiências e formação
- Páginas onboarding: WizardPage, CurriculoPage, VozPage, RevisaoPage, ConfirmadoPage
- Rotas `/comecar/metodo`, `/comecar/voz`, `/comecar/curriculo`, `/comecar/passo/:n`, `/comecar/revisao`, `/comecar/confirmado`
- Hook `useRascunhoPerfil` com persistência em localStorage
- Adapters backend para STT/TTS/Talker via titan-gateway (0.15→0.60)
- Handlers `/voice/transcribe`, `/voice/synthesize`, `/voice/talk` no conecta-senior-backend

### Fixed
- `src/pages/HomePage.tsx`: import do tipo `Profile` adicionado de `../types/profile` para corrigir erro TS "Cannot find name 'Profile'"

### Added
- Internacionalização dos nomes de código para inglês
  - Páginas: CadastroPage → RegistrationPage, EntrevistaPage → InterviewPage, CurriculoPage → ResumePage, PreferenciasPage → PreferencesPage, VagasPage → JobsPage, PainelPage → DashboardPage
  - Organisms: CadastroForm → RegistrationForm, EntrevistaStep → InterviewStep
  - Context/Hook: FluxoContext → FlowContext, useFluxo → useFlow
- Manutenção de textos de UI em português
- Atualização de imports e referências em App.tsx, páginas e componentes

### Changed
- Refatoração de fluxo para layout fluido inspirado na WelcomePage
  - `PageTemplate` ampliado para `max-w-5xl` com padding generoso e cantos arredondados `rounded-[2.5rem]`
  - `StepTemplate` com tipografia maior, espaçamento `gap-10` e barra de progresso usando `bg-primary`
  - Novo `HeroStepTemplate` com grid duas colunas, painel visual esquerdo com imagem/gradiente e conteúdo direito
  - Novo `HeroPageTemplate` com layout full-screen, painel visual esquerdo fora do card e card branco alinhado à direita ocupando todo o conteúdo
  - `RegistrationPage`, `InterviewPage`, `PreferencesPage`, `ResumePage` migrados para `HeroPageTemplate` com card alinhado à direita em desktop
  - `RegistrationPage` com formulário melhor espaçado, botão full-width
  - `InterviewPage` com card de pergunta, badge de progresso, textarea destacado e navegação em linha
  - `PreferencesPage` com seleção em grid de botões grandes, min-h-[84px], estados ativos com `bg-primary`
  - `ResumePage` com prévia visual de currículo, avatar, competências e interesses em cards
- Remoção de `style` inline em favor de classes Tailwind
- Consistência de tamanhos mínimos 56px para botões, textos `text-xl`+

## [2026-10-27] Refatoração UI para Tailwind v4 e acessibilidade 60+

### Added
- Configuração Tailwind v4 com `@import "tailwindcss"`, `tailwind.config.js` e `postcss.config.js`
- Landing page inicial com layout duas colunas em `WelcomePage`
- Componentes Atoms/Molecules/Organisms/Templates refatorados para Tailwind
- Barra de progresso no StepTemplate com cor primária
- Cards de vagas com badges, tags e destaque de compatibilidade
- Aviso MVP estilizado com contraste acessível

### Changed
- `Button` com tamanho mínimo 56px, texto-xl, cor primária `#2563eb`
- `Input`/`Textarea` com padding maior, borda 2px, foco ring-4
- `PageTemplate` com container max-w-3xl e espaçamento generoso
- `WelcomeSection` substituído por landing page de duas colunas
- Cor primária alterada de `#0ac` para azul `#2563eb` para melhor contraste
- `AGENTS.md` atualizado com estrutura atual e diretrizes de acessibilidade

### Fixed
- Geração de classes Tailwind v4 e visibilidade do botão primário
- Barra de progresso com background inline para garantir cor
- Conflito de classes `bg-white` vs `bg-primary` no Button


