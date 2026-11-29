# Instruções para agentes (Debeatur)

Este arquivo é o ponto de entrada para qualquer harness ou agente de código que trabalhe neste
repositório. A fonte canônica das regras do domínio, dos comandos de build e da tabela de risco é o
`CLAUDE.md` — leia-o antes de propor ou editar qualquer arquivo.

## Leitura obrigatória

- **`CLAUDE.md`**: regras do domínio (motor, gabarito, `Dinheiro`/`BigDecimal`, `RegimeAtualizacao`),
  comandos de build/teste/preview e tabela de risco (baixo, médio, alto).
- **`docs/fluxo-de-trabalho.md`**: etapas do fluxo (triagem, plano, implementação, verificação,
  review, PR/CI, deploy, observar) e portões entre elas.
- **`REVIEW.md`**: o que conta como falha em review e como reportar achados.
- **`docs/checklist-confiabilidade.md`**: checagens disparadas conforme os arquivos tocados no diff.
- **`docs/design-system.md`**: obrigatório quando a mudança toca `frontend/src/`.

## Skills versionadas

As skills canônicas ficam em `.agents/skills/` (e têm atalhos equivalentes em `.claude/skills/`):

- **`.agents/skills/triagem/SKILL.md`**: entrevistar o dono e transformar um pedido em issue com
  especificação verificável (ou marcar com `talvez` se não houver caso real).
- **`.agents/skills/verify/SKILL.md`**: verificar a mudança antes do PR (checagens pelo diff, app
  rodando com evidência real, checklist e review em contexto limpo).

## Guardas determinísticas (valem para qualquer harness)

- `node .github/scripts/guarda-sem-double.mjs`: proíbe `double`, `float` e `BigDecimal(double)` em
  `debeatur-core/src/main/java`.
- `scripts/ci-local/ci-local.sh`: repete localmente os jobs de `ci.yml` e a guarda de `gabarito.yml`.
- `.github/scripts/risco-alto.sh`: identifica se um diff toca caminhos de risco alto.
- Nunca faça push direto na `main` nem leia `.env`.
- Dados reais de clientes nunca entram no repositório nem numa conversa com agente; anonimize antes.
