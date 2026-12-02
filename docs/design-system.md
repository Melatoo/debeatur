# Design system

Este documento é a fonte de verdade do design system do Debeatur. Os valores dos tokens estão em
`frontend/src/estilo/tokens.css`; aqui ficam as regras de uso. Mudanças em um ou outro passam por
PR, como o resto do código. O artifact "Debeatur" no claude.ai é só uma vitrine e deve ser
gerado a partir daqui, nunca editado à parte.

O texto abaixo descreve o alvo. O que o código ainda não segue está listado em
[Diferenças com o código atual](#diferenças-com-o-código-atual).

O Debeatur calcula o cumprimento de sentença de alimentos e entrega um demonstrativo que vai para os
autos. Quem usa é advogado ou servidor de contadoria: lê número por número, compara com outro
cálculo e copia para a petição. A interface segue uma direção **editorial jurídico-financeira**:
sobriedade de papel quente, verde-floresta profundo como marca contida, tipografia de livro nos
títulos e hiperlegibilidade tabular nos números, para que nenhum valor seja lido errado nem
confundido com outro.

## Princípios

1. **O número é o produto.** Tudo o que não ajuda a ler, conferir ou copiar um valor sai da tela.
   Não há ilustração decorativa, sombra pesada nem efeito ornamental. A marca entra com discrição
   (monograma `D` e verde-floresta nas ações principais e no painel editorial de entrada), e ícones
   só aparecem quando identificam uma ação ou item de navegação com clareza.
2. **O que está desatualizado nunca parece valer.** Um demonstrativo que não corresponde mais ao
   formulário fica apagado (`opacity: 0.4`) com a faixa de situação por cima, na tela; no papel,
   cada página leva a marca de desatualizado, para nenhuma folha avulsa parecer válida.
3. **O rito tem cor e nome.** Prisão, penhora e sem rito têm cor própria, em degraus de
   luminosidade, mas a cor nunca aparece sem o nome do rito ao lado.
4. **A tela e o papel mostram a mesma coisa.** O demonstrativo é pensado para A4: a aba de Prévia A4,
   o tema `impressao` e o PDF usam os mesmos fios, totais e ordem de colunas da tela.
5. **Quem confere acha os critérios.** O demonstrativo traz o que o art. 524 do CPC exige (índice,
   juros, termos, capitalização, descontos) e de onde vieram as séries, no mesmo papel dos números.

## O demonstrativo

Na tela, o workspace abre com uma **barra superior unificada** sobre `--superficie` com o cabeçalho
(`Demonstrativo atualizado até dd/mm/aaaa`, processo e marca de segredo de justiça) à esquerda e a
barra de ações (`Copiar tabela`, `Baixar Excel`, `Imprimir`, `Salvar`/`Salvo`, `Baixar PDF`) à
direita. Abaixo dela, o split-view separa o formulário à esquerda (sobre `--fundo`, com fio vertical
à direita) do painel branco contínuo do demonstrativo à direita (`--superficie`). Logo no topo desse
painel vem a **faixa de KPIs contínua**, dividida por fios verticais: o `Total da execução` em
destaque editorial (`Newsreader`), seguido, com ritos separados, do `Rito da prisão`, do `Rito da
penhora` e de `Art. 523 (10% + 10%)` (quando aplicável); sem separação de ritos, de `Débito
atualizado`, `Abatimentos` e `Art. 523 (10% + 10%)` (quando aplicáveis), sempre com o símbolo `R$`
suavizado para o olho ir direto aos algarismos.

O conteúdo detalhado se organiza em **abas sublinhadas acessíveis** (`role="tablist"`, navegação por
setas):

1. **Memória** (padrão ativo): abre diretamente na memória de cálculo (`TabelaMemoria`) sem grade
   vertical — já que a faixa de KPIs acima resume os totais por rito —, com o controle
   `Colunas (...)`, o total final e `Procedencia`.
2. **Linha do tempo**: gráfico de barras mensais (`LinhaDoTempo`) com a legenda dos ritos e o marco
   do ajuizamento.
3. **Critérios (art. 524)**: `CabecalhoProcesso` completo, `Parametros`, a composição detalhada por
   rito (`TotalRito`) e `Procedencia`.
4. **Prévia A4**: folha branca formal sobre `--poco`, simulando o documento pronto para os autos
   (independentemente de a tela estar no tema escuro).

Na **impressão** (`@media print`) e no **PDF**, a barra de abas e as ações somem e todos os blocos
saem na ordem canônica fixa:

1. `CabecalhoProcesso`: processo, juízo, partes e a marca de segredo de justiça.
   Logo abaixo, a linha do total (`.total-topo`): o total da execução e, com ritos, o débito de cada
   um.
2. `Parametros`: os critérios do cálculo, um por inciso do art. 524. A vigência de cada regra do
   regime sai recortada ao período do cálculo.
3. A linha do tempo, com a legenda dos ritos (`Rito`).
4. `TotalRito`: o total de cada rito, com a composição.
5. `TabelaMemoria`: a memória de cálculo de cada rito.
6. O total da execução (`.total-final`), aberto por `--fio-resultado`.
7. `Procedencia`: as séries usadas, a data do cálculo e a regra de arredondamento.

A faixa de `Situacao` fica acima de todos.

No PDF, que se lê nos autos a partir da primeira página, um quadro-resumo (o débito de cada rito, os
acréscimos do art. 523 e o total da execução) vem logo depois do cabeçalho, antes dos critérios. O
total da execução continua fechando a memória, e ele e a `Procedencia` formam um bloco que não se
divide: a última página nunca traz só a procedência das séries.

## Conteúdo e voz

- Português do Brasil, em frases curtas e na voz ativa. Termos do processo como o juiz e o advogado
  os usam: *parcela*, *ajuizamento*, *citação*, *rito da prisão*, *memória de cálculo*, *débito
  atualizado*.
- O botão diz o que acontece: "Calcular", "Limpar", "Desfazer", "Adicionar parcela", "Baixar PDF",
  "Baixar Excel", "Copiar tabela", "Tentar de novo". Durante a ação, o rótulo vira o gerúndio com
  reticências: "Calculando…", "Gerando PDF…", "Gerando planilha…". Um "Calcular" clicado com o
  regime ainda a caminho do servidor espera a busca, em vez de recusar o pedido; antes do primeiro
  cálculo, ele já mostra "Calculando…".
- Um erro explica o que fazer, com exemplo: "Informe só números, com vírgula antes dos centavos
  (ex.: 1.234,56)." Nada de "valor inválido" sem dizer qual forma é a válida.
- A situação é dita com o fato em negrito e o motivo logo depois, em texto normal: "**Demonstrativo
  desatualizado.**" seguido do porquê.
- Dicas dizem para que serve o campo, não repetem o rótulo: "Opcionais: só identificam o processo no
  cabeçalho do PDF e da planilha." Uma dica tem uma frase à vista; o detalhe (exceções, exemplos, o
  porquê) fica atrás de "Saiba mais" (`Dica`), salvo o que muda o valor do cálculo, que fica na
  frase à vista. O "Saiba mais" é um botão com `aria-expanded` cujo rótulo não muda. O
  `aria-describedby` do campo aponta só para a frase curta.
- Critérios se escrevem como na sentença, com a fonte entre parênteses: "INPC (IBGE)", "1% ao mês,
  simples", "desde o vencimento de cada parcela".
- Sem emoji, sem exclamação e sem tratamento ("você") quando a frase funciona sem ele.

## Números, datas e moeda

Siga `frontend/src/formato.ts`; é a única fonte desses formatos.

| O quê | Formato | Exemplo |
| --- | --- | --- |
| Valor em reais, isolado | moeda pt-BR | R$ 1.523,40 |
| Valor em reais, na tabela | duas casas, sem símbolo (cola em planilha) | 1.523,40 |
| Valor negativo ou dedução | hífen-menos antes do número, sem parênteses nem cor | -1.412,00 |
| Taxa de juros | quatro casas e até seis quando a taxa as tem (o BCB publica a taxa legal com seis), sem zeros à direita além da quarta nem separador de milhar, e % | 1,0000% · 0,512345% · 0,51234% |
| Fator de correção | sete casas | 1,0482371 |
| Data | dd/mm/aaaa | 05/03/2025 |
| Competência | mm/aaaa (mm/aa no eixo estreito) | 03/2025 |
| Período | "de" e "a" | de 03/2025 a 09/2025 |
| Número do processo | padrão CNJ, sempre completo | 0001234-56.2025.8.13.0024 |
| Sem data | travessão | — |

- Todo algarismo que se compara na vertical usa `font-variant-numeric: tabular-nums`: tabelas,
  totais, campos e eixo. A Atkinson Hyperlegible Next tem o recurso `tnum`.
- Valores ficam alinhados à direita; a primeira coluna (competência ou descrição) fica à esquerda.
- Como a tabela não repete "R$", a legenda dela diz a unidade: "Valores em R$".
- Dedução vai em linha própria, com o rótulo começando por "(−)" e o valor com hífen-menos, o mesmo
  sinal que o `Intl.NumberFormat` usa e que as planilhas reconhecem ao colar. Valor negativo nunca é
  indicado só por cor.
- Cada valor monetário é arredondado a duas casas, meio para cima, antes de entrar numa soma; a
  `Procedencia` diz isso no papel.
- O campo numérico aceita vírgula decimal e é de texto (`CampoDecimal`), nunca `type="number"`.

## Cor e temas

A paleta parte de **papel quente** no tema claro e **carvão quente** no tema escuro, com
**verde-floresta profundo** como cor de marca e ação principal. Todos os valores estão em
`frontend/src/estilo/tokens.css`; cor nova vira token lá, nunca literal solto em CSS de componente.

### Superfícies e texto

- `--fundo`: pano de fundo da área de trabalho (`#f7f6f2` claro / `#0f0e0d` escuro).
- `--barra-lateral`: superfície da navegação lateral (`#f2f0ea` / `#141311`).
- `--superficie`: folha do demonstrativo, cartões, campos, tabelas e janelas (`#ffffff` / `#181715`).
- `--superficie-hover`: realce sutil de linhas, botões secundários e itens de navegação sob o ponteiro
  (`#eceae3` / `#23211e`).
- `--poco`: fundo rebaixado atrás da folha A4 na aba de prévia (`#e7e4dc` / `#0a0908`).
- `--texto`: tinta principal e todos os valores monetários (`#171614` / `#f2efea`).
- `--texto-suave`: rótulos, dicas, cabeçalhos de tabela e status secundários (`#524e47` / `#b6b0a6`).
- `--texto-terciario`: metadados discretos e unidade `R$` suavizada nos KPIs (`#625e56` / `#9d978d`),
  sempre com contraste de 4,5:1 ou mais sobre as superfícies de uso.

### Marca e destaque

- `--destaque`: verde-floresta profundo (`#13443b` claro / `#4abaa5` escuro), usado na ação
  principal (`Calcular`, `Entrar`, `Salvar`), na aba ativa e em acentos contidos da marca.
- `--destaque-hover`: estado de hover da ação principal (`#0e352e` / `#5ecab6`).
- `--destaque-texto`: tinta sobre `--destaque` (`#ffffff` / `#0b1412`), com contraste acima de 7:1
  nos dois temas.
- `--destaque-fundo`: tintura suave de marca para o item ativo da sidebar e seleções sutis
  (`#e7f0ee` / `#172b27`).
- `--marca-painel`, `--marca-painel-texto` e `--marca-painel-suave`: painel editorial escuro
  (`#132521` com texto `#f2efea` e texto secundário `#a8c0ba`) usado nas telas divididas de login e
  convite.
- `--papel-fundo`, `--papel-resumo`, `--papel-texto`, `--papel-suave`, `--papel-borda`,
  `--papel-borda-forte`, `--papel-prisao` e `--papel-penhora`: tokens fixos da folha branca simulada
  na aba `Prévia A4` (sobre `--poco`), garantindo leitura de papel formal e contraste >= 4,5:1 mesmo
  quando a aplicação está no tema escuro.

### Ritos

- `--prisao` (`#741223` / `#f9b2be`), `--penhora` (`#256778` / `#459db0`) e `--sem-rito`
  (`#8b867b` / `#6d685e`) identificam apenas o rito (barra, amostra, marcador de título, etiqueta de
  rito). Não servem para estado, ênfase nem texto corrido.
- `--prisao-fundo` (`#f9ebee` / `#2e171b`) e `--penhora-fundo` (`#e8f2f5` / `#12252c`) servem de
  fundo suave para etiquetas e resumos do respectivo rito, sempre mantendo 4,5:1 ou mais para o
  texto do rito sobre eles.
- Os ritos diferem em luminosidade, não só em matiz: a prisão tem o maior contraste com a
  superfície, a penhora fica no meio e o sem rito é a mais próxima dela, com degraus de **1,7:1 ou
  mais** entre pares adjacentes nos dois temas. Assim o gráfico continua legível impresso em preto e
  branco e para quem não distingue vermelho de verde.

### Estado, bordas, foco e véu

- `--erro` (`#9e2211` / `#f28b74`) é para falha do cálculo e campo inválido.
- `--aviso` (`#7a4a00` / `#f0c36b`) é para dado que pede atenção, para o índice do mês que ainda não
  foi divulgado e para o demonstrativo desatualizado, com `--aviso-fundo` (`#f6eedb` / `#2c2415`) na
  faixa.
- `--foco` (`#1a54c8` / `#8ab4ff`) desenha o contorno de 2px de qualquer controle. É azul limpo para
  não ser confundido com a marca (verde) nem com penhora (petróleo), com 5:1 ou mais sobre todos os
  fundos de controle nos dois temas.
- `--borda-forte` (`#7a756c` / `#7e786f`) contorna campos e botões secundários com 3:1 ou mais sobre
  todo fundo em que aparecem. `--borda` (`#e2ded5` / `#2c2a26`) é decorativa e separa blocos.
- `--veu` cobre a página atrás de uma janela modal (`Salvar cálculo`, `Fator mês a mês`, `Entrar de
  novo`): tinta escura a 40% no claro e preto a 66% no escuro. Não é cor de conteúdo.

### Alternância de tema e impressão

- Por padrão, a tela acompanha `prefers-color-scheme` (`sistema`). A pessoa pode alternar
  manualmente entre `claro` e `escuro` na barra lateral; a escolha é salva em `localStorage`
  (`debeatur:tema`, gerenciada por `frontend/src/tema.ts`) e aplicada em `document.documentElement`
  com `data-tema="claro"` ou `data-tema="escuro"`.
- O tema `impressao` (`@media print`) vem por último em `tokens.css` e cobre `:root`,
  `:root:not([data-tema='claro'])`, `:root[data-tema='claro']` e `:root[data-tema='escuro']`,
  redefinindo **todas** as cores para papel branco (`#ffffff`) e tinta preta (`#000000`), com `--veu`
  transparente. Imprimir no tema escuro (automático ou manual) produz resultado idêntico ao tema
  claro.

## Tipografia

Duas famílias locais (instaladas via Fontsource, sem CDN externa):

- `--fonte-titulo`: **Newsreader** (`'Newsreader Variable', Georgia, serif`), com serifa editorial
  para a marca `Debeatur`, títulos principais, subtítulos editoriais de entrada e o valor-herói do
  `Total da execução`.
- `--fonte-corpo`: **Atkinson Hyperlegible Next** (`'Atkinson Hyperlegible Next Variable',
  system-ui, sans-serif`), desenhada para distinguir caracteres parecidos (`1`, `l` e `I`; `0` e
  `O`), usada em toda a interface, formulários, rótulos, tabelas e algarismos tabulares.
- `--fonte-mono`: pilha monoespaçada do sistema para atalhos de teclado e eventuais referências
  técnicas.

Regras gerais:

- Pesos: 400 no texto, 500–600 em títulos editoriais (`Newsreader`), rótulos de botão, cabeçalhos de
  tabela e erros, 700 em subtítulos de seção e totais. Na faixa de KPIs, os valores ficam em 600; o
  `Total da execução` se destaca pelo tamanho e pela `Newsreader`, não pelo peso.
- Nada abaixo de 12px (`nota`) na tela; no papel, nada abaixo de 9pt.
- Base de 16px com entrelinha 1,5. Dicas e textos explicativos param em `--largura-leitura` (`72ch`).

## Espaço, layout e navegação

- Use a escala `--espaco-1` a `--espaco-8` (`4`, `8`, `12`, `16`, `24`, `32`, `48`, `80px`). Ajustes
  de 1 a 3px de alinhamento óptico são a única exceção.
- **App Shell com barra lateral recolhível:** a barra lateral fixa (`--largura-barra: 236px`,
  recolhida em `--largura-barra-recolhida: 56px`) reúne o monograma `D` + `Debeatur`, o botão
  `Novo cálculo`, a navegação principal (`Cálculo ativo`, `Cálculos salvos`, `Usuários` para admin),
  o alternador de tema, o e-mail da sessão e `Sair`. No mobile, recolhe em barra superior compacta
  com acesso direto à navegação sem overflow horizontal.
- **Telas de gestão na área principal:** `Cálculos salvos` e `Usuários` abrem como visualizações
  dedicadas na área principal (`<section role="region">`), sem perder o cálculo em edição. Diálogos
  focados (`Salvar cálculo`, `Fator de correção` mês a mês e `Entrar de novo`) permanecem em
  `<dialog>` modal com `--veu`.
- **Split-view progressivo:** a partir de `1200px`, o formulário fica à esquerda com rolagem própria
  e o botão `Calcular` fixo no pé; o demonstrativo rola à direita. As seções `Pensão` e `Execução`
  abrem em cartões limpos; `Correção e juros` abre expandida com resumo (`<details open>`);
  `Processo` começa recolhida quando vazia (e abre automaticamente se algum campo tem valor);
  `Outras parcelas` continua recolhida até o uso.
- Abaixo de 700px de largura, as listas de cálculos salvos, usuários e convites trocam a tabela por
  um cartão por linha: o rótulo vem antes de cada valor, e as ações vão embaixo, à esquerda. O
  cabeçalho da tabela continua lá para o leitor de tela.
- Grades de campos respondem à largura da própria coluna (container queries `formulario` e
  `resultado`), não à da tela.
- A memória de cálculo nunca encolhe abaixo de `--largura-coluna-tabela` (`4.85rem`) vezes o número
  de colunas visíveis. Esse mínimo se reparte por pesos fixos (`col-*`): a parcela e os valores
  curtos ficam com menos, o vencimento e a taxa de juros com mais. Abaixo dele, a memória rola de lado
  dentro de `.rolagem`, nunca a página. A `.rolagem` é posicionada, para os `.sr-only`
  das células (absolutos) ficarem dentro do recorte.
- Tudo o que fica fixo na rolagem (a faixa de situação, o pé do formulário) reserva o próprio espaço
  com `scroll-padding`, para nunca cobrir o campo que recebeu o foco (WCAG 2.4.11).

## Telas de acesso (login e convite)

As telas de entrada (`Entrar`) e ativação de convite (`Criar a senha`) usam layout dividido em duas
colunas em telas largas:

- **Painel esquerdo (`--marca-painel`):** verde-floresta escuro (`#132521`), com o monograma `D`
  invertido (fundo `--marca-painel-texto` `#f2efea` e letra `--marca-painel` `#132521`), o nome
  `Debeatur` em `Newsreader` e uma frase curta e objetiva sobre o cálculo de cumprimento de sentença
  de alimentos.
- **Painel direito (`--fundo`):** o formulário limpo em cartão sobre `--superficie`, com foco
  automático e mensagens de erro claras.

Em telas estreitas, o painel de marca vira um cabeçalho compacto acima do formulário. A reautenticação
por sessão expirada continua abrindo como janela modal (`dialog` com nome `Entrar de novo`) sobre a
tela ativa para preservar o rascunho em edição.

## Bordas, fios e raios

O demonstrativo usa a convenção do papel contábil, sem sombra decorativa — a hierarquia vem de
contraste de superfície, fio e espaço:

- `--fio-divisao` (`1px solid var(--borda)`) separa linhas e blocos.
- `--fio-subtotal` (`1px solid var(--texto)`) fica acima do subtotal.
- `--fio-total` (`3px double var(--texto)`) fica acima do total de cada tabela.
- `--fio-resultado` (`2px solid var(--texto)`) abre o demonstrativo impresso e o total da execução.
  A prévia A4 repete o fio com `--papel-texto`, fixo, porque ignora o tema da tela.
- `--fio-vazio` (`1px dashed var(--borda-forte)`) indica ausência: o resultado ainda vazio, a parcela
  já paga no gráfico.

Os raios são três, contidos e editoriais:

- `--raio-amostra` (`3px`) nas amostras e barras.
- `--raio-controle` (`5px`) em campos, botões e controles.
- `--raio-cartao` (`6px`) nos cartões, painéis e janelas.

## Estados

- **Foco:** contorno `--foco` de 2px. Campos também trocam a borda para `--foco`.
- **Campo inválido:** `aria-invalid="true"`, borda em `--erro` e a `MensagemErro` entre o rótulo e o
  campo, ligada por `aria-describedby`. Abaixo do campo, ela o desalinharia dos vizinhos da mesma
  linha, que se alinham pela base. A mensagem fica na tela até o dado ser corrigido e some assim que
  ele é.
- **Quando o erro aparece:** antes do primeiro Calcular, só o valor mal escrito acusa, ao sair do
  campo; o obrigatório ainda vazio não, porque a pessoa está preenchendo. Depois de Calcular, todo
  campo inválido mostra a mensagem. Limpar volta ao começo; um cálculo salvo aberto já foi calculado,
  e acusa como depois de Calcular.
- **Desabilitado:** `opacity: 0.6`. Só o botão que espera uma resposta (`Calcular`, `Baixar PDF`,
  `Baixar Excel`, `Salvar`, `Entrar`, `Sair`, `Criar a senha e entrar`, e as ações assíncronas de
  cálculos salvos e usuários) mostra `cursor: progress`; os outros, `not-allowed`.
- **Ação sem volta:** excluir um cálculo e desativar um usuário (que perde a sessão na hora) pedem
  confirmação na própria linha, com o fato em negrito ("**Excluir este cálculo?**") e a consequência
  logo depois. O foco vai para o Cancelar, para um Enter a mais não apagar nada. Feita a ação, o
  status diz o que mudou, e o foco vai para um controle que continua na tela. Renomear e Excluir
  ficam como links (`button.link`) sob Abrir, Atualizar e Duplicar, na célula de ações, para não
  competirem com eles; o formulário de renomear e a confirmação aparecem no lugar dos links. O
  cabeçalho da linha (`th scope="row"`) tem só o título e o regime.
- **Situação do demonstrativo** (`data-situacao`): `atual` não mostra faixa; `atualizando` apaga os
  números a `0.6` e mostra "Atualizando o demonstrativo…"; `desatualizado` apaga a `0.4` e mostra a
  faixa em `--aviso-fundo` com borda `--aviso`. A faixa acompanha a rolagem e é uma região
  `role="status"`.
- **Hover em linha de tabela:** `--superficie-hover` (ou mistura sutil sobre `--superficie`), para
  seguir a linha com o olho. Some na impressão.

## Movimento

Só um movimento com deslocamento: as barras da linha do tempo crescem de baixo para cima em 0,8s
(`cubic-bezier(0.16, 1, 0.3, 1)`) quando o gráfico aparece, e só com `prefers-reduced-motion:
no-preference`. A transição de opacidade do demonstrativo espera 0,15s ao apagar, para não piscar a
cada tecla, e leva 0,2s; a volta para `atual` não espera e leva 0,1s, porque é a resposta chegando e
não pode parecer mais lenta que o cálculo.

## Marca e iconografia

- **Monograma `D`:** quadrado arredondado (`--raio-cartao`) em verde-floresta (`#13443b`) com a
  letra `D` serifada em papel quente (`#f7f6f2`), usado no `favicon.svg` e na barra lateral. Nas
  telas de entrada, sobre o painel `--marca-painel`, ele sai invertido: fundo `--marca-painel-texto`
  e letra `--marca-painel`.
- **Ícones funcionais:** ícones SVG lineares, finos (`stroke-width` 1,5 a 1,75) e monocromáticos
  (`currentColor`) são permitidos apenas quando apoiam uma ação clara ou item de navegação (sidebar,
  alternador de tema, recolher/expandir, copiar, exportar, salvar). Nunca entram como decoração,
  sempre levam `aria-hidden="true"` quando acompanhados de texto e nunca substituem o rótulo
  acessível.
- **Marcadores de rito:** amostra quadrada de 12px (`--espaco-3`, ou 8px / `--espaco-2` nos rótulos
  compactos da faixa de KPIs) com `--raio-amostra` na cor do rito e padrão hachurado nas parcelas
  pagas.

## Impressão e PDF

- Ctrl+P aplica o tema `impressao`: A4, margens de 14 por 12mm, tabela em 9pt, barra lateral,
  formulário, abas e ações escondidos. Com mais de sete colunas visíveis, a memória sai em A4
  paisagem.
- O aviso de prescrição (parcelas vencidas mais de dois anos antes do ajuizamento, art. 206, §2º, do
  CC) aparece em `--aviso` no formulário e no demonstrativo, mas não vai ao papel nem ao PDF: é para
  quem confere, e no demonstrativo juntado aos autos trabalharia contra a parte que o junta. Ele só
  avisa; o cálculo segue com as parcelas, porque se a prescrição corre depende de fatos que o cálculo
  não tem (arts. 197, II, e 198, I, do CC).
- Toda página leva o número do processo e "Página X de Y" no rodapé, e a data e a hora do cálculo no
  cabeçalho. Uma folha solta sempre diz de onde veio.
- Um demonstrativo que não está atual leva a marca `.marca-pagina` em todas as páginas, não só na
  primeira: no navegador ela é `position: fixed`, que se repete a cada página impressa; no PDF, vai
  no cabeçalho.
- O total de cada tabela não se separa das últimas linhas (`break-inside: avoid` no `<tfoot>`), e o
  cabeçalho da tabela se repete em cada página.
- O PDF gerado pelo `debeatur-api` deve seguir os mesmos tokens e a mesma fonte (a Atkinson tem
  licença OFL e pode ser embutida). Hoje ele tem paleta e fonte próprias (Helvetica, texto `#1f2933`,
  rótulo `#5b6773`, linha `#c4cad0`), que destoam da tela.

## Sigilo

Ações de alimentos tramitam em segredo de justiça (art. 189, II, do CPC). O `CabecalhoProcesso` diz
isso na tela, e o PDF, no alto de toda página: "Segredo de justiça (art. 189, II, do CPC)". O caso
guardado no navegador fica só nele, e Limpar apaga também essa cópia. Um cálculo salvo vai para o
servidor e não some com o Limpar, só com o Excluir da lista; o pé do formulário diz isso junto da
recomendação de limpar em computador compartilhado.

## Acessibilidade

- Referência: WCAG 2.2, nível AA, a base do eMAG e da Resolução CNJ 401/2021.
- Texto com contraste de 4,5:1 ou mais sobre o fundo indicado em cada token, nos dois temas (incluindo
  `--texto-terciario` e o texto dos ritos sobre `--prisao-fundo` e `--penhora-fundo`). O contorno dos
  controles (`--borda-forte`) e as amostras e barras dos ritos atingem 3:1 ou mais; `--foco` atinge
  5:1 ou mais sobre todos os fundos de controle.
- O rito nunca é indicado só pela cor: o título da tabela e do total diz o nome, e a legenda
  acompanha o gráfico. As cores dos ritos também diferem em luminosidade (>= 1,7:1 entre pares
  adjacentes).
- Toda tabela tem `<caption>` com o rito e a unidade, `scope="col"` no cabeçalho e `scope="row"` na
  primeira coluna. A `.rolagem` em volta tem `tabIndex={0}`, `role="region"` e nome, para rolar de
  lado pelo teclado.
- Mensagens de validação ficam escritas junto do campo (`MensagemErro`), ligadas por
  `aria-describedby`. O formulário tem `noValidate`: o balão do navegador some, muda com o idioma
  dele e não é lido do mesmo jeito em todo leitor de tela. `required`, `min`, `max` e
  `setCustomValidity` continuam valendo, e o `Campo` traduz a validade deles na mensagem, com
  exemplo. Dentro do `<label>`, a mensagem leva `aria-hidden` para não entrar no nome do campo; o
  leitor de tela a lê pela descrição.
- Com um erro só depois de Calcular, o foco vai para o campo. Com dois ou mais, o resumo de erros
  (`ResumoErros`) abre o formulário, recebe o foco e liga cada erro ao campo; ele fica até o próximo
  Calcular, ou até o formulário voltar a bater com um demonstrativo.
- Alvos de clique e toque com 24 por 24px ou mais (WCAG 2.5.8).
- Ctrl+Enter (⌘+Enter no Mac) calcula de qualquer campo, salvo com uma janela modal aberta. O botão
  Calcular declara o atalho em `aria-keyshortcuts`, e o pé do formulário o mostra num `<kbd>`,
  escondido do leitor de tela para não ser lido duas vezes e da tela de toque (`pointer: coarse`),
  onde não há teclado.

## Diferenças com o código atual

Os tokens de cor, tipografia, espaços, fios, raios e larguras (incluindo os tokens `--papel-*` da
folha A4 e `--marca-painel*`), a fonte `Newsreader`, o módulo de tema (`frontend/src/tema.ts`), o
monograma no `favicon.svg`, o App Shell com barra lateral recolhível e alternador de tema, o
formulário progressivo em cartões, as telas de gestão (`Cálculos salvos` e `Usuários`) na área
principal, o demonstrativo redesenhado (faixa contínua de KPIs em `Newsreader`, abas sublinhadas
acessíveis com `Memória`, `Linha do tempo`, `Critérios (art. 524)` e `Prévia A4`, e impressão
canônica) e as telas editoriais divididas de login e convite (`Acesso.tsx`, `Convite.tsx` e
`MolduraAcesso.tsx`) já estão aplicados. O que ainda difere do alvo (fora deste redesign):

- **Componentes nomeados do demonstrativo:** `CabecalhoProcesso`, `Parametros`, `TotalRito`,
  `TabelaMemoria`, `Procedencia` e `Situacao` ainda vivem dentro do `Demonstrativo.tsx`.
- **Impressão avançada e PDF do servidor:** na impressão do navegador (`@media print`, base `10pt`),
  a tabela ainda sai em `8pt` e alguns rótulos, legendas e metadados auxiliares (`.selo-segredo`,
  `.kpi-moeda`, `.kpi-detalhe`, rótulos em `rem` abaixo de `0.9rem`) ainda ficam entre `7.2pt` e
  `8.5pt`, além de retrato fixo (sem `@page` paisagem acima de sete colunas, cabeçalho/rodapé de
  página ou `.marca-pagina` repetida); e o PDF do `debeatur-api` ainda usa Helvetica e paleta
  própria.
