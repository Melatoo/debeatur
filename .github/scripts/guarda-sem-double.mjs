#!/usr/bin/env node
// Guarda determinística (independe de harness): procura double/float e BigDecimal montado de
// literal com ponto no código de produção do motor (debeatur-core/src/main/java).
//
// Uso:
//   node .github/scripts/guarda-sem-double.mjs              # varre todo debeatur-core/src/main/java
//   node .github/scripts/guarda-sem-double.mjs <arquivo...> # verifica só os caminhos informados
//
// Também exporta `verificarSemDouble(relativo, texto)` para o hook PostToolUse do Claude Code.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ESCOPO_CORE = /^debeatur-core\/src\/main\/java\/.+\.java$/;
const PROIBIDO = /\b(double|float|Double|Float)\b|new\s+BigDecimal\s*\(\s*-?\d+\.\d/;

// Comentário no fim da linha e texto entre aspas não contam ("nunca double" não é código).
const semTexto = (linha) => linha.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*$/, '');

export function verificarSemDouble(relativo, texto) {
  const normalizado = relativo.split(path.sep).join('/');
  if (!ESCOPO_CORE.test(normalizado)) return [];
  return texto
    .split(/\r?\n/)
    .map((linha, i) => ({ linha, numero: i + 1 }))
    .filter(({ linha }) => !/^\s*(\/\/|\*|\/\*)/.test(linha) && PROIBIDO.test(semTexto(linha)))
    .map(({ linha, numero }) => `${normalizado}:${numero}: ${linha.trim()}`);
}

function listarJava(dir, raiz, saida = []) {
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      listarJava(completo, raiz, saida);
    } else if (entrada.isFile() && entrada.name.endsWith('.java')) {
      saida.push(path.relative(raiz, completo).split(path.sep).join('/'));
    }
  }
  return saida;
}

const executadoDireto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (executadoDireto) {
  const raiz = process.cwd();
  const args = process.argv.slice(2);
  let arquivos;
  if (args.length > 0) {
    arquivos = args
      .map((a) => path.relative(raiz, path.resolve(raiz, a)).split(path.sep).join('/'))
      .filter((rel) => ESCOPO_CORE.test(rel));
  } else {
    const base = path.join(raiz, 'debeatur-core/src/main/java');
    arquivos = statSync(base, { throwIfNoEntry: false })?.isDirectory() ? listarJava(base, raiz) : [];
  }

  const achados = [];
  for (const rel of arquivos) {
    const texto = readFileSync(path.join(raiz, rel), 'utf8');
    achados.push(...verificarSemDouble(rel, texto));
  }

  if (achados.length > 0) {
    process.stderr.write(
      `O motor não usa double/float nem BigDecimal de literal com ponto (use Dinheiro, ou BigDecimal de String):\n${achados.map((a) => `  ${a}`).join('\n')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write(`✓ Sem double/float nem BigDecimal(double) em ${arquivos.length} arquivo(s) do motor.\n`);
}
