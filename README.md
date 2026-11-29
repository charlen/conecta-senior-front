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

## Tecnologias
TypeScript strict, TailwindCSS 4, tokens via `@theme`

## Rede
`conecta-senior-network`

## Como subir
```bash
docker compose up -d
```
