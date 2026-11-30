# Fluxo de trabalho com agentes

Como uma mudança sai da ideia e chega aos autos, independentemente do harness ou modelo usado. O
`CLAUDE.md` tem as regras do domínio e a tabela de risco; este documento diz em que ordem as coisas
acontecem, o que roda em cada etapa e o que barra a passagem para a seguinte.

Três princípios:

1. **O determinístico vem antes do caro.** Script, teste, hook e CI rodam primeiro, não gastam
   token e funcionam igual em qualquer harness. O review por modelo só começa com tudo verde, para
   não apontar o que o lint ou os testes pegariam.
2. **Cada etapa numa sessão limpa, ligada por artefatos.** Planejar, implementar e revisar em
   contextos separados, ligados por artefatos no repositório e no GitHub (a issue com a
   especificação, a branch/diff, o PR). Contexto velho polui a sessão e faz o revisor herdar as
   justificativas de quem escreveu; artefatos também permitem trocar de harness ou modelo entre
   etapas sem perder estado.
3. **O esforço segue o risco da mudança**, pela tabela do `CLAUDE.md`.

## Que mecanismo usar

| Mecanismo | Quando | Alcance |
|---|---|---|
| Repo e CI (scripts, testes, git hooks, Actions) | A regra é determinística e precisa valer sempre: "não edite migração mergeada", "nada de `double` no motor", gabarito | Independe de harness; nenhum token |
| Guardas locais do harness | Atalho contra descuido na edição (hooks, permissões, `deny`) | Depende do harness; não é a barreira final |
| Procedimento versionado (skill / playbook) | Tarefa repetida que pede julgamento: verificar um PR, triar uma issue | Roda na sessão atual; qualquer harness lê o mesmo markdown |
| Sessão isolada ou subagente | Olhos novos (review e refutação) ou tarefa barulhenta (ler logs, varrer o código) | Começa do zero; pode rodar em subagente ou em outro harness |
| Automação agendada | Trabalho recorrente com julgamento que ninguém vai lembrar de fazer | Roda sem ninguém olhando; usar com parcimônia |

Regra que precisa valer sempre vira verificação determinística no repositório ou no CI, não mais uma
linha nas instruções do agente. Guardas do harness ajudam a pegar o erro antes, mas não substituem o
CI. Nada de um agente por papel (produto, QA, usuário): produz opinião de modelo, não evidência.

## Etapas

| # | Etapa | Quem ou o quê | Portão |
|---|---|---|---|
| 0 | Triagem | A issue, com entrevista ao dono | Tem caso real (sentença, cálculo, pedido de usuário)? Risco definido? Precisa de gabarito? Sem caso, a issue fica com o rótulo `talvez` |
| 1 | Planejar | Fase somente leitura: o agente lê o código e propõe o plano, sem editar | Risco alto: o dono aprova o plano |
| 2 | Implementar | Sessão limpa a partir da especificação da issue, teste primeiro, commits pequenos | Guardas locais e testes da área tocada |
| 3 | Verificar | Procedimento `verify`: checagens pelo diff, app rodando, screenshot, checklist | Tudo determinístico verde |
| 4 | Revisar | Revisor e refutador em contexto limpo (subagente ou outro harness); o dono, conforme o risco | Nenhum Important aberto |
| 5 | PR e CI | GitHub Actions: `ci.yml`, `gabarito.yml`, `review.yml` | CI verde e conversas resolvidas |
| 6 | Deploy | Script, sem modelo nenhum | Smoke test em produção |
| 7 | Observar | Erros com a versão do build, feedback dos usuários, sessões do beta | O que aparece vira issue e volta à etapa 0 |

### 0. Triagem

Feature só entra com um caso concreto que a peça. A triagem entrevista o dono até dar para escrever
a especificação no corpo da issue: o caso, o que é "pronto" (critérios de aceite), o risco e, se
tocar o motor, de onde vem o gabarito. A especificação é também o checklist do revisor na etapa 4.

Os dois públicos (advogado particular e Defensoria) pedem coisas diferentes. A issue diz de qual
deles veio o pedido.

### 1. Planejar

Fase somente leitura: o agente lê o código, propõe o plano e não edita nada até a aprovação. Ler um
plano custa menos que ler um diff, por isso é aqui que o dono entra nas mudanças de risco alto.

| Risco | Plano | Review por modelo | Leitura do dono |
|---|---|---|---|
| Baixo | Dispensado | Nenhum além do CI | Não |
| Médio | Opcional | Passo 5 da `verify` | A evidência no PR |
| Alto | Aprovado pelo dono | `verify` e `review.yml` | Linha a linha |

### 2. Implementar

- Sessão limpa, que começa lendo a especificação da issue.
- Teste primeiro: um teste que falha e mostra o caso; depois o código. No motor, o valor esperado do
  gabarito é o que o dono trouxe de fora, nunca o que o motor calculou.
- Contexto limpo entre tarefas (nova sessão ou reset de contexto do harness). Depois de duas
  correções que não funcionaram, recomece do zero com um pedido melhor em vez de remendar a
  terceira.
- Trabalho em paralelo vai em worktrees separadas.

As proteções trabalham em duas camadas:

- **No repositório e no CI (valem para qualquer harness):** proteção da `main` no GitHub, `ci.yml`,
  `gabarito.yml` (`guarda-gabarito.sh`), `.github/scripts/guarda-sem-double.mjs`,
  `.github/scripts/risco-alto.sh`, `scripts/ci-local/ci-local.sh` e
  `scripts/diferencial/diferencial-motor.sh`.
- **Locais do harness (conveniência contra descuido):** hoje configuradas para o Claude Code em
  `.claude/settings.json` (`protege-arquivos.mjs`, `sem-double-no-core.mjs` e `deny` para `.env` e
  push direto na `main`). Como variam de ferramenta para ferramenta e não cobrem edição pelo shell,
  servem apenas para avisar cedo; a guarda que vale está no repositório, no CI e no review.

Dados reais de clientes (sentença, nome das partes, cálculo de um processo) não entram no
repositório nem numa conversa com o agente. Caso real vira gabarito ou fixture só depois de
anonimizado.

### 3 e 4. Verificar e revisar

A verificação segue o procedimento da skill `verify` (`.agents/skills/verify/SKILL.md`, com atalho
em `.claude/skills/verify/SKILL.md`): checagens determinísticas escolhidas pelo diff, app rodando
com evidência real (saída de comando e screenshot) e conferência dos itens aplicáveis de
`docs/checklist-confiabilidade.md`.

O review roda sempre em **contexto limpo** — quem escreveu a mudança não é quem revisa — em duas
passadas:

1. **Revisor** (modelo padrão): recebe o diff, o `REVIEW.md`, a especificação da issue (e o
   `docs/design-system.md` quando toca `frontend/src`) e lista os achados concretos.
2. **Refutador** (modelo forte): recebe o diff, as mesmas referências e os achados do revisor, e
   tenta derrubar cada um lendo o código, marcando `CONFIRMADO` ou `REFUTADO` com evidência. Sem
   achados do revisor, o refutador não roda.

As duas passadas podem rodar como subagentes no mesmo harness ou em outro harness/sessão. Quando
houver mais de um provedor disponível, priorizar revisão em modelo diferente de quem implementou.

### 5. PR e CI

O `review.yml` roda automaticamente só quando o diff toca arquivo de risco alto (conferido por
`.github/scripts/risco-alto.sh`, lido da `main`) e com limite de turnos (`--max-turns`). Não roda a
cada push; para pedir review em qualquer PR ou uma nova rodada após correções, dispare o workflow à
mão (`workflow_dispatch`).

### 6. Deploy

Sem modelo no caminho: deploy por tag a partir do CI, um smoke test em produção (login e um caso do
gabarito pela API, comparado com o valor esperado) e rollback se falhar. Um passo com modelo no
deploy transformaria cada falha em dúvida.

### 7. Observar

O erro em produção leva a versão do build, para chegar ao PR que o causou. O feedback dos usuários
vira issue, e a issue volta à triagem. Medir impacto, não volume: tempo para montar um cálculo,
erros que o usuário encontrou, divergências contra o gabarito. Número de PRs não diz nada.

## Próximos passos

O que este documento descreve e ainda não existe, um PR por item:

1. Deploy por tag com smoke test e rollback.
2. Versão do build nos logs e no demonstrativo; canal de feedback no app.
