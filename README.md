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

## Tecnologias
TypeScript strict, TailwindCSS 4, tokens via `@theme`

## Rede
`conecta-senior-network`

## Como subir
```bash
docker compose up -d
```
