---
name: triagem
description: Entrevista o dono para transformar uma ideia, bug ou pedido em uma issue com especificação verificável no Debeatur (caso concreto, público, critérios de aceite, risco e origem do gabarito). Use quando surgir uma demanda nova, antes de planejar ou implementar, ou quando pedirem para triar, especificar ou abrir uma issue.
---

# Triagem de demanda no Debeatur

O objetivo é decidir **se** a demanda entra agora e produzir uma **especificação fechada na issue**
que sirva de contrato para a implementação (etapa 2) e de checklist para o revisor (etapa 4).

## Regras da triagem

- **Não edite código nem abra branch** durante a triagem.
- **Não invente requisito** que o dono não pediu. Se faltar informação, pergunte.
- **Nunca aceite dados reais de clientes** (nome das partes, número de processo real, sentença sem
  anonimizar). Peça valores fictícios ou anonimizados.
- **Sem caso real, não entra em desenvolvimento:** a issue é registrada com o rótulo `talvez` até
  aparecer um caso concreto (sentença, cálculo real ou pedido de usuário).

## 1. Entrevista com o dono

Faça perguntas curtas e diretas (uma ou poucas por rodada) até cobrir os seis pontos abaixo. Pule
o que já estiver claro no pedido inicial:

1. **Caso concreto:** que sentença, cálculo, erro em uso ou pedido real motivou isso?
2. **Público:** veio de **advogado particular**, **Defensoria** ou **ambos**?
3. **Comportamento esperado ("pronto"):** quais critérios objetivos provam que a mudança resolve o
   caso? (Pense em entrada → saída esperada, na tela, na API ou no demonstrativo.)
4. **Risco:** classifique como **baixo**, **médio** ou **alto** pela tabela do `CLAUDE.md` (na
   dúvida, vale o mais alto) e confirme com o dono.
5. **Gabarito (se tocar o motor ou cálculo):** de qual fonte externa vêm os valores esperados
   (cálculo homologado, CADEJ, CGJ-TJMG, planilha da DPMG)? Se não houver fonte externa ainda, a
   implementação fica bloqueada até ela existir.
6. **Fora de escopo:** o que parece próximo mas **não** entra nesta issue?

## 2. Montar a especificação

Apresente o rascunho abaixo ao dono para revisão antes de criar ou atualizar a issue:

```markdown
## Caso concreto

<!-- Situação real (anonimizada) que motivou a demanda: sentença, cálculo ou pedido de usuário. -->

## Público

<!-- Advogado particular | Defensoria | Ambos -->

## Critérios de aceite

- [ ] <!-- Critério verificável 1 (entrada → saída esperada) -->
- [ ] <!-- Critério verificável 2 -->

## Risco

<!-- Baixo | Médio | Alto — motivo em uma linha, pela tabela do CLAUDE.md. -->

## Gabarito

<!-- Se tocar o motor: fonte externa (cálculo homologado, CADEJ, CGJ-TJMG, planilha da DPMG) e data. Se não tocar o motor: "Não toca o motor." -->

## Fora de escopo

- <!-- O que fica de fora desta issue -->
```

## 3. Registrar no GitHub

Depois que o dono aprovar o rascunho:

- Se houver caso concreto, crie (ou atualize) a issue via `gh issue create` (ou `gh issue edit`).
- Se **não** houver caso concreto ainda, crie a issue com o rótulo `talvez` (`--label talvez`) e
  deixe explícito no corpo o que falta para sair de `talvez`.
- Devolva o link e o número da issue. A etapa seguinte (plano ou implementação) começa numa sessão
  limpa lendo esta issue.
