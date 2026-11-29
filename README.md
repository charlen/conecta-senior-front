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
