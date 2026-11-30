# Estados das telas: carregando, vazio, erro e responsivo

Inventário de todas as rotas de `src/App.tsx` e `src/pages/admin/AdminApp.tsx` (Titan CS-1080, parte da CS-0768).
Atualize esta tabela ao criar uma tela nova.

## Padrão em uso

Não há um componente único de estado; cada tela usa as mesmas peças, nesta ordem:

- **Carregando**: `<Spinner />` (`src/components/atoms/Spinner.tsx`) ao lado de um texto "Carregando …" em `text-xl`.
- **Vazio**: cartão branco (`rounded-3xl border-2 border-slate-200 bg-white p-6`) com título curto, uma frase do que fazer e, quando faz sentido, um botão que leva à ação (ex.: "Ver vagas sugeridas").
- **Erro ao carregar**: caixa `role="alert"` vermelha (`border-red-700 bg-red-50`) ou `<Alerta tipo="erro">`, com a mensagem do serviço em pt-BR e o botão **"Tentar de novo"** (algumas telas da empresa usam "Tentar novamente") que repete só a leitura que falhou.
- **Erro de ação** (salvar, enviar): `<Alerta tipo="erro">` perto do botão; os dados digitados ficam na tela.

## Legenda

- ✅ tem
- ➕ corrigido nesta tarefa
- — não se aplica (tela sem leitura de dados, ou só formulário)

**Responsivo**: a tela foi aberta no celular (390 px, iPhone 13), no tablet (768 px) e no desktop (1440 px) pelo `e2e/responsivo.spec.ts`, que confere que não há rolagem horizontal.

## Públicas (sem login)

| Rota | Página | Carregando | Vazio | Erro + tentar de novo | Responsivo |
|---|---|---|---|---|---|
| `/` | Fluxo antigo (`WelcomePage` …) | — | — | — | ✅ |
| `/entrar` | `EntrarPage` | ✅ no botão | — | ✅ erro de ação | ✅ |
| `/cadastro` | `CadastroPage` | ✅ no botão | — | ✅ erro de ação | ✅ |
| `/confira-seu-email` | `ConfirmaEmailPage` | ✅ no botão | — | ✅ erro de ação | ✅ |
| `/verificar` | `VerificarPage` | ➕ spinner com texto | — | ➕ mensagem simples, "Tentar de novo" e "Ir para Entrar" | não testado (link do e-mail) |
| `/confirm` | `ConfirmPage` (legado) | ➕ spinner | — | ➕ "Tentar de novo" e "Ir para Entrar" | não testado (legado) |
| `/privacidade` | `PrivacidadePage` | — (limites com valor padrão) | — | — (usa o texto padrão se a API falhar) | ✅ |
| `/termos` | `TermosPage` | — | — | — | ✅ |
| `/ajuda` | `AjudaPage` | — | — | — | ✅ |
| `/guia-linguagem` | `GuiaLinguagemPage` | ✅ | ✅ | ✅ | ✅ |
| `/empresas` | `EmpresasPage` (página pública para recrutadores) | — | — | — | ✅ |
| `/empresas/cadastro` | `CadastroPage` já como empresa | ✅ no botão | — | ✅ erro de ação | ✅ |

## Candidato

| Rota | Página | Carregando | Vazio | Erro + tentar de novo | Responsivo |
|---|---|---|---|---|---|
| `/vagas` | `HomePage` | ➕ spinner | ✅ sem vagas; ➕ busca sem resultado com "Ver todas as vagas" | ➕ "Tentar de novo" (antes só a mensagem) | ✅ |
| `/meu-perfil` | `PerfilPage` → `ProfileReviewFlow` | ✅ | — (perfil sempre existe) | ➕ "Tentar de novo" e título da página (antes só a mensagem) | ✅ |
| `/minhas-candidaturas` | `MinhasCandidaturasPage` | ✅ | ✅ | ✅ | ✅ |
| `/melhorar-curriculo` | `MelhorarCurriculoPage` | ✅ | ✅ | ✅ | ✅ |
| `/aprender` | `AprenderPage` | ✅ | ✅ sem lacunas | ✅ | ✅ |
| `/interesses` | `InteressesPage` | ✅ | ✅ | ✅ | ✅ |
| `/vagas/:id/preparar` | `PreparoCandidaturaPage` | ✅ | ✅ | ✅ | ✅ |
| `/comecar/metodo` | `MetodoPage` | — | — | — | ✅ |
| `/comecar/curriculo` | `CurriculoPage` | ✅ "Lendo seu currículo…" | — | ✅ erro de ação | ✅ |
| `/comecar/passo/:n` | `WizardPage` | — | — | ✅ erro por campo | ✅ |
| `/comecar/revisao` | `RevisaoPage` → `ProfileReviewFlow` | ✅ | — | ➕ "Tentar de novo" | ✅ |
| `/comecar/confirmado` | `ConfirmadoPage` | — | — | — | ✅ |
| `/comecar/entrevista` | `EntrevistaPage` | ✅ | — | ✅ | ✅ |
| `/comecar/voz` | `VozPage` | ✅ gravando ou ouvindo | — | ✅ erro de ação | não testado (microfone) |

## Empresa

| Rota | Página | Carregando | Vazio | Erro + tentar de novo | Responsivo |
|---|---|---|---|---|---|
| `/empresa/painel` | `EmpresaPainelPage` | ✅ | ✅ | ✅ | ➕ menu do topo passa para a grade a partir de 1024 px (no tablet ele estourava a largura) |
| `/minhas-vagas` e `/empresa/vagas` | `MinhasVagasPage` | ✅ | ✅ | ✅ | ➕ tabela só a partir de 1024 px; no tablet usa a lista de cartões |
| `/minha-empresa` | `MinhaEmpresaPage` | ✅ | ✅ sem cadastro | ✅ | ✅ |
| `/vagas/nova` | `IncluirVagaPage` | ✅ | — | ✅ | ✅ |
| `/vagas/editar/:id` | `EditarVagaPage` | ✅ | — | ✅ | ✅ |
| `/vagas/:id/candidatos` e `/empresa/vagas/:id/candidatos` | `CandidatosVagaPage` | ✅ | ✅ | ✅ | ✅ |
| `/empresa/buscar` | `BuscarCandidatosPage` | ✅ | ✅ | ✅ | ✅ |
| `/empresa/candidatos/:id` | `PerfilCandidatoEmpresaPage` | ✅ | ✅ sem contato | ✅ | ✅ |

## Admin (`/admin/*`)

| Rota | Página | Carregando | Vazio | Erro + tentar de novo | Responsivo |
|---|---|---|---|---|---|
| `/admin/roteiros` | `AdminRoteirosPage` | ✅ | ✅ | ✅ | ✅ |
| `/admin/roteiros/:id` | `AdminRoteiroEditorPage` | ✅ (➕ `role="status"`) | — | ➕ "Tentar de novo" (exceto roteiro inexistente) | ✅ |
| `/admin/ia` | `AdminIaVozPage` | ✅ | ✅ | ➕ "Tentar de novo" quando não há leitura anterior (com leitura, a tela tenta sozinha a cada 10 s) | ✅ |
| `/admin/entrevistas` | `AdminEntrevistasPage` | ✅ | ✅ | ✅ | ✅ |
| `/admin/entrevistas/:id` | `AdminEntrevistaDetalhePage` | ✅ | ✅ | ✅ | ✅ |
| `/admin/metricas` | `AdminMetricasPage` | ✅ por parte | ✅ por parte | ➕ "Tentar de novo" em cada parte | ➕ seletor de versão do roteiro não estoura no tablet |
| outros `/admin/...` | "Página não encontrada" | — | — | — | — |

## Fora do produto

- `/dev/componentes` (`DevComponentes`): vitrine de componentes para desenvolvimento.

## Testes

- `e2e/responsivo.spec.ts`: abre todas as telas acima, exceto as marcadas "não testado", nos projetos desktop, mobile e tablet.
- `e2e/estados.spec.ts`: derruba a primeira leitura e confere o "Tentar de novo" em `/vagas`, `/meu-perfil`, `/admin/metricas`, `/admin/roteiros/:id`, `/admin/ia` e `/verificar`, além da busca vazia em `/vagas`. As capturas desses testes são `j01` a `j06`.
