# conecta-senior-front v0.0.1

Frontend seguindo Atomic Design e princípios do Titan Ecosystem.

## Contribuindo
Mais pessoas vão começar a contribuir. Por favor, siga o `AGENTS.md` e mantenha o código alinhado com o padrão do projeto.

## Estrutura
- `src/components/atoms/`
- `src/components/molecules/`
- `src/components/organisms/`
- `src/components/templates/`
- `src/pages/`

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

## Variáveis de build
- `VITE_API_URL`: URL da API
- `VITE_CONTACT_EMAIL`: e-mail de contato da página `/ajuda` (opcional; sem ele, usa o da Política de Privacidade). No Docker: `--build-arg VITE_CONTACT_EMAIL=...`

## Tecnologias
TypeScript strict, TailwindCSS 4, tokens via `@theme`

## Rede
`conecta-senior-network`

## Como subir
```bash
docker compose up -d
```
