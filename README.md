# conecta-senior-front v0.0.1

Frontend seguindo Atomic Design e princípios do Titan Ecosystem.

## Contribuindo
Mais pessoas vão começar a contribuir. Por favor, siga o `AGENTS.md` e mantenha o código alinhado com o padrão do projeto.

Plataforma de vagas para pessoas 60+. Público com letra e botões grandes, contraste alto, linguagem simples e estados claros de carregando, vazio e erro (tabela por tela em [`docs/estados-das-telas.md`](docs/estados-das-telas.md)).

## Como rodar

Requisitos: Node 20.19+ (Vite 7) e npm; Docker para o e2e. A API é o `conecta-senior-backend` (veja o README dele para subir o banco, o migrator e criar um admin).

```bash
npm ci
VITE_API_URL=http://localhost:8080 npm run dev      # http://localhost:5173
```

> Sem `VITE_API_URL`, o front usa a API de produção (`https://senior-api.zoryuz.com`). Em desenvolvimento, sempre aponte para a sua API local.

| O quê | Comando |
|---|---|
| Servidor de desenvolvimento | `npm run dev` |
| Build de produção (`dist/`) | `npm run build` (e `npm run preview` para abrir) |
| Lint | `npm run lint` |
| Testes unitários (Vitest, `src/**/*.test.ts`) | `npm test` (ou `npm run test:watch`) |
| E2E (Playwright no Docker, API simulada) | `npm run e2e:docker` (ou `bash e2e/docker-run.sh e2e/<arquivo>.spec.ts --project=mobile`) |
| E2E + capturas para a galeria | `npm run e2e:shots` → `e2e/shots/<desktop\|mobile>/*.png` e `e2e/shots/index.html` |
| Publicar as capturas na galeria (titan-gallery) | `npm run e2e:publish -- "<rótulo>" "<notas>"` |
| Checar tipos dos specs | `npm run e2e:typecheck` |

### E2E e capturas
- Rodam no container `mcr.microsoft.com/playwright` (mesma versão de `@playwright/test`), com `node_modules` próprio em `.e2e-node_modules/` (refeito com `npm ci` só quando o `package-lock.json` muda).
- Não há backend: o app é construído com `VITE_API_URL=http://api.test` e `e2e/fixtures/mockApi.ts` responde as rotas, com o relógio parado em 01/12/2026 09:00. O teste falha se o front chamar uma rota sem mock ou um host externo.
- Projetos do `playwright.config.ts`: `desktop` (1440×900), `mobile` (iPhone 13, 390 px) e `tablet` (768 px, só `e2e/responsivo.spec.ts`, que abre todas as telas e confere que não há rolagem horizontal).
- Capturas: `shot(page, info, '<prefixo>NN-slug', 'Título', { change: 'o que mudou' })` (regras de nome e faixas por arquivo em `e2e/fixtures/shots.ts`). Nome repetido entre specs falha.
- A publicação na galeria usa SSH via `cloudflared` para o servidor da galeria (variáveis `GALLERY_SSH`, `GALLERY_REMOTE_DIR` e `GALLERY_PROJECT` em `e2e/publish-remote.sh`). Publique só capturas aprovadas.
- Os specs Cypress antigos (`e2e/cypress`, `npm run cypress:run`) testam o site publicado e não fazem parte do fluxo acima.

## Papéis e áreas

O papel vem do JWT (`role`), e `src/utils/roles.ts` manda cada um para a sua área. Quem abre uma tela de outro papel volta para a sua página inicial. Quem abre uma tela protegida sem sessão vai para `/entrar?voltar=...`.

| Papel | Página inicial | Telas |
|---|---|---|
| Sem login | `/` | `/entrar`, `/cadastro`, `/empresas` e `/empresas/cadastro` (entrada do recrutador), `/confira-seu-email`, `/privacidade`, `/termos`, `/ajuda`, `/guia-linguagem`, `/comecar/*` (exceto a entrevista por voz) |
| Candidato (`candidate`) | `/vagas` | `/meu-perfil`, `/minhas-candidaturas`, `/melhorar-curriculo`, `/aprender`, `/interesses`, `/vagas/:id/preparar`, `/comecar/*` |
| Empresa (`company`) | `/empresa/painel` | `/minhas-vagas` (ou `/empresa/vagas`), `/minha-empresa`, `/vagas/nova`, `/vagas/editar/:id`, `/vagas/:id/candidatos` (ou `/empresa/vagas/:id/candidatos`), `/empresa/buscar`, `/empresa/candidatos/:id` |
| Admin (`admin`) | `/admin` → `/admin/roteiros` | `/admin/roteiros[/:id]`, `/admin/ia`, `/admin/entrevistas[/:id]`, `/admin/metricas`. Não há cadastro de admin: o migrator do backend promove os e-mails de `ADMIN_EMAILS` |

## Estrutura de pastas

```
src/
  App.tsx              rotas (por window.location.pathname, sem roteador); /admin/* vai para pages/admin/AdminApp.tsx
  components/          Atomic Design
    atoms/             Button, Input, Spinner, Heading...
    molecules/         Alerta, Card, ConfirmModal, JobCard...
    organisms/         formulários e painéis (ProfileReviewFlow, JobForm, MetricsCharts...)
    templates/         moldura de cada área (PageTemplate, RecruiterPageTemplate, AdminPageTemplate...)
  pages/               uma tela por arquivo; pages/admin/ para o painel
  services/            chamadas à API (fetch + mensagens de erro em pt-BR), com testes *.test.ts
  hooks/ contexts/     sessão (AuthContext), perfil (useCandidateProfile), gravação de voz...
  utils/ types/ content/  regras puras (com testes), tipos do contrato e textos (ajuda, termos)
e2e/                   Playwright: *.spec.ts, fixtures/ (mockApi, dados, sessões, shot)
docs/                  API.md, DESIGN.md (tokens), estados-das-telas.md
```

## Melhorar meu currículo com IA
Diferencial do produto, em `/melhorar-curriculo` (só candidato). Entradas: cartão "Melhore seu currículo com ajuda da IA" em `/vagas` e em `/meu-perfil`.

**Aprender algo novo** (`/aprender`, só candidato, #977): cursos curtos e gratuitos (Enap/Escola Virtual.Gov, Fundação Bradesco, Sebrae; SENAI e FGV como catálogos) para as habilidades que as vagas pedem, vindos do catálogo curado do backend (`GET /profiles/me/aprender`, sem IA e sem consentimento). Quando o currículo já mostra a habilidade com um nome antigo, a página avisa e leva a `/melhorar-curriculo`, onde a base de equivalências do backend (#976) sugere o termo atual (tipo `termos`) para a pessoa aceitar, editar ou recusar. Entradas: cartão "Aprenda algo novo, de graça" em `/meu-perfil` e link no "Seu perfil hoje".

1. **Autorização** (CS-0979): antes do primeiro uso, o que a IA faz, o que nunca faz ("não inventa informações; você decide cada mudança") e o uso dos dados; caixa de concordância. Dá para desligar depois na mesma página.
2. **Seu perfil hoje** (CS-0955): nota de 0 a 100 com rótulo simples, o que falta por seção, o que as vagas parecidas pedem (com links para as vagas) e habilidades que a pessoa já tem, com o trecho da experiência.
3. **Sugestões** (CS-0957..0961): "Gerar sugestões", cartões por tipo com ANTES e DEPOIS (mudanças destacadas), "Por que", Aceitar / Editar / Recusar, pergunta quando falta informação, sugestão bloqueada com o motivo e progresso "X de Y revisadas".
4. **Versões anteriores** (CS-0967): histórico com "Voltar para esta versão" e confirmação.

Todas as chamadas ficam em `src/services/aiResumeApi.ts` (contrato `/profiles/me/ai/*` e `/profiles/me/versoes`).

## Preparar candidatura: currículo e carta por vaga, PDF acessível
Em `/vagas/:id/preparar` (só candidato; entrada pelo link "Adaptar currículo e carta para esta vaga" no cartão da vaga em `/vagas`). Titan #971 #972 #974.

1. **O que a vaga pede**: cada habilidade da vaga e se ela já aparece no perfil (e onde). O que não está no perfil não entra no currículo.
2. **Currículo para esta vaga**: a IA realça e reordena só o que o perfil já tem; cada mudança com HOJE × PARA ESTA VAGA, "Por que" e Aceitar / Editar / Manter o original; sugestão bloqueada com o motivo; número que a IA não sabe vira `[?]` para o candidato completar; nova ordem das habilidades (as mesmas, as da vaga primeiro). "Enviar junto com a candidatura" é opcional. O perfil base não muda.
3. **Carta de apresentação**: tom (cordial, formal, direto), sugestão curta editável ou "Escrever a minha carta"; aviso de expressões que falam da idade; enviar junto é opcional.
4. **PDF acessível**: currículo de sempre e o desta vaga (também em `/meu-perfil`, "Baixar meu currículo"). O PDF é gerado no backend (tagged PDF, pt-BR).

Chamadas em `src/services/jobPrepApi.ts` (contrato `/profiles/me/vagas/:id/preparo*` e `/profiles/me/curriculo.pdf`). Consentimento da IA: o mesmo do "Melhorar meu currículo".
## Busca de candidatos e interesse (CS-1073, CS-1074)
- `/empresa/buscar` (só empresa; item "Buscar candidatos" no menu da empresa): texto livre comparado por similaridade com os perfis, filtros de cidade, estado, modalidade e área, e compatibilidade mínima (Todos, 50, 60, 70, 80%). A busca fica no endereço (`?q=&cidade=&uf=&modalidade=&area=&min=`), então "Voltar" e recarregar mantêm os resultados.
- `/empresa/candidatos/:id` (só empresa; `?vaga=<id>` mostra a compatibilidade com a vaga e volta para os candidatos da vaga): perfil completo sem e-mail, telefone e foto até o candidato aceitar o interesse (ou se ele se candidatou a uma vaga da empresa); "Demonstrar interesse" com vaga opcional e mensagem de até 500 caracteres. Cada cartão de `/vagas/:id/candidatos` tem "Ver perfil completo".
- `/interesses` (só candidato; item "Interesses recebidos" no menu e aviso em `/vagas` quando há resposta pendente): aceitar libera o contato, recusar mantém protegido, com confirmação; dá para mudar de ideia.

Chamadas em `src/services/candidateSearchApi.ts` (contrato no README do backend).

## Variáveis de build (`VITE_*`)
O Vite grava as variáveis no build; mudar depois exige um build novo.
- `VITE_API_URL`: URL da API. Padrão: `https://senior-api.zoryuz.com` (produção). Local: `http://localhost:8080`. No e2e: `http://api.test`. A imagem Docker não recebe `VITE_API_URL` como `--build-arg`, então o `environment` do `docker-compose.yaml` não muda o build e ela usa o padrão.
- `VITE_CONTACT_EMAIL`: e-mail de contato da página `/ajuda` (opcional; sem ele, usa o da Política de Privacidade). No Docker: `--build-arg VITE_CONTACT_EMAIL=...`

## Tecnologias
TypeScript strict, TailwindCSS 4, tokens via `@theme`

## Rede
`conecta-senior-network`

## Como subir (Docker)
```bash
docker compose up -d front    # nginx servindo o build em http://localhost:8050
```
