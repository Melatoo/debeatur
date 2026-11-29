#!/usr/bin/env bash
# Confere se a lista de arquivos alterados toca algum caminho de risco alto (tabela do CLAUDE.md).
#
# Uso: risco-alto.sh <arquivo com os caminhos alterados, um por linha>
# Saída: 0 se há pelo menos um arquivo de risco alto (imprime os caminhos); 1 se não há nenhum.
set -euo pipefail

arquivos="$1"
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Reaproveita o padrão de gabarito da guarda-gabarito.sh para não manter duas listas.
GABARITO=""
if [ -f "$dir/guarda-gabarito.sh" ]; then
  GABARITO=$(sed -n "s/^GABARITO='\([^']*\)'/\1/p" "$dir/guarda-gabarito.sh" | head -n 1)
fi

RISCO_ALTO='^debeatur-core/src/main/java/br/com/debeatur/core/(Dinheiro|calculo/MotorCalculo|regime/RegimeAtualizacao|regime/Juros)\.java$|^debeatur-core/src/main/java/br/com/debeatur/core/alimentos/|^debeatur-api/src/main/java/br/com/debeatur/api/acesso/|^debeatur-api/src/main/resources/db/migration/|^frontend/src/(sessao\.ts|Acesso\.tsx)$|^\.github/|^\.claude/|^\.agents/|^(CLAUDE|AGENTS|REVIEW)\.md$'

if [ -n "$GABARITO" ]; then
  PADRAO="${GABARITO}|${RISCO_ALTO}"
else
  PADRAO="$RISCO_ALTO"
fi

tocados=$(grep -Ei "$PADRAO" "$arquivos" || true)
if [ -n "$tocados" ]; then
  printf '%s\n' "$tocados"
  exit 0
fi
exit 1
