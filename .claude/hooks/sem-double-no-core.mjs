// PostToolUse: depois de editar o código do motor, usa a mesma guarda determinística do CI
// (.github/scripts/guarda-sem-double.mjs) para acusar double/float e BigDecimal de literal com
// ponto. Achou, sai com 2 e o agente lê o aviso; a edição já aconteceu e ele corrige.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { verificarSemDouble } from '../../.github/scripts/guarda-sem-double.mjs';

const entrada = JSON.parse(readFileSync(0, 'utf8') || '{}');
const raiz = process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();
const alvo = entrada.tool_input?.file_path;
if (!alvo) process.exit(0);

const relativo = path.relative(raiz, path.resolve(raiz, alvo)).split(path.sep).join('/');

let texto;
try {
  texto = readFileSync(path.resolve(raiz, alvo), 'utf8');
} catch {
  process.exit(0);
}

const achados = verificarSemDouble(relativo, texto);
if (achados.length > 0) {
  const lista = achados.map((a) => `  ${a}`).join('\n');
  process.stderr.write(
    `O motor não usa double/float nem BigDecimal de literal com ponto (use Dinheiro, ou BigDecimal de String):\n${lista}\n`,
  );
  process.exit(2);
}
process.exit(0);
