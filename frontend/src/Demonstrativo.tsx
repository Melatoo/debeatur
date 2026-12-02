import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  ErroDaApi,
  O_ARQUIVO,
  gerarArquivo,
  gerarArquivoSalvo,
  type CalculoRequest,
  type FormatoDoArquivo,
  type Demonstrativo as Resultado,
  type LinhaDemonstrativo,
  type ProcessoRequest,
  type Rito,
  type SerieUsada,
  type SubtotalRito,
} from './api'
import { lerColunasOcultas, salvarColunasOcultas, type ColunaOpcional } from './colunas'
import { contar, data, dataHora, decimal, fator, mes, moeda, percentual } from './formato'
import { competenciasQuitadas, parcelasAntigas, textoDoAviso } from './prescricao'
import { chaveDoPedido } from './recalculo'
import { FatorMesAMes } from './FatorMesAMes'
import { LinhaDoTempo } from './LinhaDoTempo'
import { useAlturaFixa } from './alturaFixa'
import { descreverPensao } from './pensao'
import { armazenamentoDoNavegador } from './armazenamento'
import { INDICES, descreverPeriodo, regrasDoPeriodo } from './regime'
import { IconeCopiar, IconeDownload, IconeImprimir, IconePlanilha, IconeSalvar } from './Icones'

interface Props {
  /** O pedido que gerou o resultado: o demonstrativo descreve o que foi calculado, não o formulário atual. */
  pedido: CalculoRequest
  resultado: Resultado
  /**
   * O processo como está no formulário agora, e não no último cálculo: ele só identifica o PDF,
   * então quem o preenche depois de calcular não precisa calcular de novo.
   */
  processo?: ProcessoRequest
  /** Se o demonstrativo bate com o formulário, está sendo recalculado ou ficou para trás. */
  situacao: Situacao
  /** Por que ficou desatualizado, quando não dá para recalcular. */
  motivo: string | null
  /** O que a faixa de desatualizado oferece para sair dele: "Tentar de novo", "Usar a data-base…". */
  acao?: AcaoDaSituacao
  /**
   * Id do cálculo salvo que está na tela, sem nenhuma alteração desde que foi aberto ou salvo. O PDF
   * sai dele, com o snapshot das séries, e não de um cálculo refeito com as séries de hoje.
   */
  idSalvo?: string
  /** Abre a janela de salvar; sem ele, o botão nem aparece. */
  aoSalvar?: () => void
  /** O servidor não acha mais o cálculo salvo (excluído em outra aba ou por outra pessoa). */
  aoSalvoSumir?: (id: string) => void
  /** Contêiner da barra superior unificada do workspace; sem ele, o cabeçalho fica dentro do demonstrativo. */
  alvoCabecalho?: HTMLElement | null
}

export type Situacao = 'atual' | 'atualizando' | 'desatualizado'

export interface AcaoDaSituacao {
  rotulo: string
  aoClicar: () => void
}

type AbaDemonstrativo = 'memoria' | 'linha-do-tempo' | 'criterios' | 'previa-a4'

const ORDEM_ABAS: AbaDemonstrativo[] = ['memoria', 'linha-do-tempo', 'criterios', 'previa-a4']

const SEGREDO_DE_JUSTICA = 'Segredo de justiça (art. 189, II, do CPC)'

const RITOS: Record<Rito, { titulo: string; regra: string }> = {
  PRISAO: {
    titulo: 'Rito da prisão',
    regra: 'Art. 528, §3º, do CPC: as três parcelas vencidas até o ajuizamento e as que vencem depois dele.',
  },
  PENHORA: {
    titulo: 'Rito da penhora',
    regra: 'Art. 528, §8º, do CPC: as parcelas mais antigas, com multa e honorários do art. 523, §1º.',
  },
}

/** A regra da prisão quando o cálculo segue a planilha da DPMG, igual à do PDF. */
const PRISAO_PELA_DPMG = 'As três últimas parcelas do cálculo, como a planilha da DPMG.'

/** O que o aviso diz de cada arquivo, com o gênero certo: "o PDF … gerado", "a planilha … gerada". */
const TEXTOS_DO_ARQUIVO: Record<FormatoDoArquivo, { gerando: string; baixado: string; mudou: string }> = {
  pdf: { gerando: 'Gerando PDF…', baixado: 'PDF baixado', mudou: 'o PDF era gerado' },
  xlsx: { gerando: 'Gerando planilha…', baixado: 'Planilha baixada', mudou: 'a planilha era gerada' },
}

const porVencimento = (a: LinhaDemonstrativo, b: LinhaDemonstrativo) => a.inicioCorrecao.localeCompare(b.inicioCorrecao)

/** Totais de um grupo de linhas, sempre os somados no servidor, em `Dinheiro`. */
type Totais = Pick<SubtotalRito, 'totalCorrigido' | 'totalJuros' | 'debitoAtualizado'>

/** Uma coluna da memória: a mesma definição monta a tabela na tela e a copiada. */
interface Coluna {
  /** Nulo nas colunas que não se escondem: a Parcela identifica a linha, e o Atualizado é o resultado dela. */
  id: ColunaOpcional | null
  classe: string
  titulo: string
  celula: (l: LinhaDemonstrativo) => ReactNode
  celulaPapel?: (l: LinhaDemonstrativo) => ReactNode
  texto: (l: LinhaDemonstrativo) => string
  /** Total do rodapé nesta coluna, se houver. */
  total?: keyof Totais
}

const nomeDaParcela = (l: LinhaDemonstrativo) => {
  if (!l.pensao) return l.descricao
  // com o pagamento a maior como crédito no mês, o saldo fica negativo, e o mês também está pago
  const quitada = l.pensao.valorPago > 0 && l.valorOriginal <= 0
  return `${mes(l.pensao.mes)}${l.pensao.decimoTerceiro ? ' e 13º' : ''}${quitada ? ' (quitada)' : ''}`
}

/** Anotação dos juros no vencimento, igual na tela e no texto copiado. */
const notaDosJuros = (l: LinhaDemonstrativo) =>
  l.inicioJuros == null ? 'sem juros' : l.inicioJuros !== l.inicioCorrecao ? `juros desde ${data(l.inicioJuros)}` : null

const deQuando = (s: SerieUsada) =>
  !s.capturadaEm
    ? ''
    : s.snapshot
      ? `, valores guardados com o cálculo salvo em ${dataHora(new Date(s.capturadaEm))}`
      : `, consultada em ${dataHora(new Date(s.capturadaEm))}`

/** Valor em reais nos KPIs: suaviza o símbolo "R$" sem alterar a leitura nem a formatação de `formato.ts`. */
function ValorKpi({ valor }: { valor: number }) {
  const negativo = valor < 0
  return (
    <span className="kpi-valor">
      {negativo && '-'}
      <span className="kpi-moeda">R$</span>{' '}
      <span className="kpi-numero">{decimal(Math.abs(valor))}</span>
    </span>
  )
}

export function Demonstrativo({
  pedido,
  resultado,
  processo,
  situacao,
  motivo,
  acao,
  idSalvo,
  aoSalvar,
  aoSalvoSumir,
  alvoCabecalho,
}: Props) {
  const titulo = useRef<HTMLHeadingElement>(null)
  const faixa = useRef<HTMLParagraphElement>(null)
  const botoesAba = useRef<Partial<Record<AbaDemonstrativo, HTMLButtonElement | null>>>({})
  useAlturaFixa(faixa, '--altura-situacao')

  const [aba, setAba] = useState<AbaDemonstrativo>('memoria')

  /**
   * Aviso de PDF ou cópia, preso ao pedido de que fala: o recálculo automático troca os números sem
   * remontar, e "PDF baixado" não pode ficar ao lado de números que não estão nele.
   */
  const [aviso, setAviso] = useState<{ de: CalculoRequest | string; texto: string } | null>(null)
  const avisar = (texto: string) => setAviso({ de: pedido, texto })
  /**
   * Um aviso que não fala dos números, preso à chave do pedido: ele continua depois do recálculo
   * do mesmo pedido (que traz outro objeto) e some quando a pessoa muda o formulário.
   */
  const avisarSobreOPedido = (texto: string) => setAviso({ de: chaveDoPedido(pedido), texto })
  const avisoNaTela =
    aviso && (aviso.de === pedido || (typeof aviso.de === 'string' && aviso.de === chaveDoPedido(pedido)))
      ? aviso.texto
      : null
  /** O pedido na tela agora, para um PDF que fica pronto depois de um recálculo não baixar o antigo. */
  const pedidoNaTela = useRef(pedido)
  useEffect(() => {
    pedidoNaTela.current = pedido
  }, [pedido])
  /** O arquivo sendo gerado; um de cada vez. */
  const [gerando, setGerando] = useState<FormatoDoArquivo | null>(null)
  /** A linha cujo fator está aberto na janela da série mês a mês. */
  const [fatorAberto, setFatorAberto] = useState<{ de: Resultado; linha: LinhaDemonstrativo } | null>(null)
  // O recálculo automático troca o resultado sem remontar: a janela fecha, em vez de misturar os dois.
  const fatorDe = fatorAberto?.de === resultado ? fatorAberto.linha : null
  const { linhas, ritos } = resultado
  const pensao = pedido.pensao
  const antigas =
    pensao && parcelasAntigas(pensao, pensao.ajuizamento, pedido.dataBase, competenciasQuitadas(resultado.linhas))
  const avisoPrescricao = antigas && textoDoAviso(antigas)
  const comSalarioMinimo = linhas.some((l) => l.pensao?.salarioMinimo != null)
  const mesesPensao = linhas.filter((l) => l.pensao)
  // o valor abatido pelo servidor, o mesmo da coluna "Pago", e não o digitado no pedido
  const pagos = linhas
    .flatMap((l) => (l.pensao && l.pensao.valorPago > 0 ? [l.pensao] : []))
    .sort((a, b) => a.mes.localeCompare(b.mes))
  const comPagamento = pagos.length > 0
  const comAcrescimos = resultado.multaArt523 > 0 || resultado.honorariosArt523 > 0
  const totalArt523 = Math.round((resultado.multaArt523 + resultado.honorariosArt523) * 100) / 100
  const honorariosSobreAMulta = pedido.baseHonorarios === 'DEBITO_COM_MULTA'
  const rotuloHonorarios = honorariosSobreAMulta
    ? 'Honorários de 10%, com a multa na base (art. 523, §1º)'
    : 'Honorários de 10% (art. 523, §1º)'
  // Respostas de antes dos abatimentos não trazem estes campos.
  const abatimentos = resultado.abatimentos ?? []
  const totalAbatido = resultado.totalAbatido ?? 0
  const baseDoArt523 =
    totalAbatido > 0 ? `o saldo, já abatido, ${ritos ? 'da penhora' : 'do débito'}` : ritos ? 'a penhora' : 'o débito'
  const abatidoPenhora = ritos?.abatidoPenhora ?? 0
  const abatidoPrisao = ritos?.abatidoPrisao ?? 0
  const totalPrisao = ritos ? (ritos.totalPrisao ?? ritos.prisao.debitoAtualizado) : 0
  const nomeDoAbatimento = (a: (typeof abatimentos)[number]) =>
    `Abatimento de ${data(a.data)}${a.origem ? ` (${a.origem})` : ''}`
  const seriesUsadas = resultado.series ?? []

  const camposProcesso = processo
    ? (
        [
          ['Processo', processo.numero.trim()],
          ['Juízo', processo.juizo.trim()],
          ['Exequente', processo.exequente.trim()],
          ['Executado', processo.executado.trim()],
        ] as const
      ).filter(([, valor]) => valor !== '')
    : []
  const numeroProcesso = processo?.numero.trim() || null

  useEffect(() => {
    // Leva quem calculou até o resultado, que na tela estreita fica abaixo do formulário. Só ao montar:
    // o clique em Calcular troca a `key` e remonta; o recálculo automático mantém a tela onde a pessoa
    // está editando. Em duas colunas, o título costuma já estar à vista, ao lado do formulário.
    const elemento = titulo.current
    if (!elemento) return
    const { top } = elemento.getBoundingClientRect()
    if (top < 0 || top > window.innerHeight * 0.5) {
      const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      elemento.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' })
    }
    elemento.focus({ preventScroll: true })
  }, [])

  // Um demonstrativo que não bate com o formulário não sai da tela: nem PDF, nem cópia, nem impressão.
  const travado = situacao !== 'atual'

  /** Preferência do navegador, e não do cálculo: sobrevive ao clique em Calcular, que remonta o demonstrativo. */
  const [ocultas, setOcultas] = useState<ColunaOpcional[]>(() => lerColunasOcultas(armazenamentoDoNavegador()))
  function mostrarColuna(id: ColunaOpcional, mostrar: boolean) {
    const novas = mostrar ? ocultas.filter((c) => c !== id) : [...ocultas, id]
    setOcultas(novas)
    salvarColunasOcultas(armazenamentoDoNavegador(), novas)
  }

  function navegarAbas(e: KeyboardEvent<HTMLButtonElement>, atual: AbaDemonstrativo) {
    const indice = ORDEM_ABAS.indexOf(atual)
    let proximo: AbaDemonstrativo | null = null
    if (e.key === 'ArrowRight') proximo = ORDEM_ABAS[(indice + 1) % ORDEM_ABAS.length]
    else if (e.key === 'ArrowLeft') proximo = ORDEM_ABAS[(indice - 1 + ORDEM_ABAS.length) % ORDEM_ABAS.length]
    else if (e.key === 'Home') proximo = ORDEM_ABAS[0]
    else if (e.key === 'End') proximo = ORDEM_ABAS[ORDEM_ABAS.length - 1]
    if (!proximo) return
    e.preventDefault()
    setAba(proximo)
    botoesAba.current[proximo]?.focus()
  }

  const todas: Coluna[] = [
    { id: null, classe: 'col-parcela', titulo: 'Parcela', celula: nomeDaParcela, texto: nomeDaParcela },
    {
      id: 'vencimento',
      classe: 'col-vencimento',
      titulo: 'Vencimento',
      celula: (l) => {
        const nota = notaDosJuros(l)
        return (
          <>
            {data(l.inicioCorrecao)}
            {nota && <span className="nota">{nota}</span>}
          </>
        )
      },
      texto: (l) => {
        const nota = notaDosJuros(l)
        return nota ? `${data(l.inicioCorrecao)} (${nota})` : data(l.inicioCorrecao)
      },
    },
    ...(comSalarioMinimo
      ? [
          {
            id: 'salarioMinimo' as const,
            classe: 'col-salario',
            titulo: 'Salário mínimo',
            celula: (l: LinhaDemonstrativo) => (l.pensao?.salarioMinimo != null ? decimal(l.pensao.salarioMinimo) : '—'),
            texto: (l: LinhaDemonstrativo) => (l.pensao?.salarioMinimo != null ? decimal(l.pensao.salarioMinimo) : ''),
          },
        ]
      : []),
    {
      id: 'devido',
      classe: 'col-devido',
      titulo: 'Devido',
      celula: (l) => decimal(l.pensao ? l.pensao.valorDevido : l.valorOriginal),
      texto: (l) => decimal(l.pensao ? l.pensao.valorDevido : l.valorOriginal),
    },
    ...(comPagamento
      ? [
          {
            id: 'pago' as const,
            classe: 'col-pago',
            titulo: 'Pago',
            celula: (l: LinhaDemonstrativo) => (l.pensao?.valorPago ? decimal(l.pensao.valorPago) : '—'),
            texto: (l: LinhaDemonstrativo) => (l.pensao?.valorPago ? decimal(l.pensao.valorPago) : ''),
          },
        ]
      : []),
    {
      id: 'fator',
      classe: 'col-fator',
      titulo: 'Fator',
      // Na tela, o fator abre a série mês a mês; impresso ou na prévia A4, é só o número.
      celula: (l) => (
        <button type="button" className="ver-fator" aria-haspopup="dialog" onClick={() => setFatorAberto({ de: resultado, linha: l })}>
          {fator(l.fatorCorrecao)}
          <span className="sr-only">, ver a série mês a mês de {nomeDaParcela(l)}</span>
        </button>
      ),
      celulaPapel: (l) => fator(l.fatorCorrecao),
      texto: (l) => fator(l.fatorCorrecao),
    },
    {
      id: 'corrigido',
      classe: 'col-corrigido',
      titulo: 'Saldo corrigido',
      celula: (l) => decimal(l.valorCorrigido),
      texto: (l) => decimal(l.valorCorrigido),
      total: 'totalCorrigido',
    },
    {
      id: 'percentualJuros',
      classe: 'col-juros-pct',
      titulo: 'Juros (%)',
      celula: (l) => percentual(l.percentualJuros),
      texto: (l) => percentual(l.percentualJuros),
    },
    {
      id: 'juros',
      classe: 'col-juros',
      titulo: 'Juros',
      celula: (l) => decimal(l.valorJuros),
      texto: (l) => decimal(l.valorJuros),
      total: 'totalJuros',
    },
    {
      id: null,
      classe: 'col-atualizado',
      titulo: 'Atualizado',
      celula: (l) => decimal(l.subtotal),
      texto: (l) => decimal(l.subtotal),
      total: 'debitoAtualizado',
    },
  ]
  const visivel = (c: Coluna) => c.id === null || !ocultas.includes(c.id)
  /** As colunas na tela, que são também as da cópia e da impressão; o PDF e a prévia A4 saem com todas. */
  const colunas = todas.filter(visivel)
  // O Atualizado nunca se esconde, então sempre há uma coluna com total, e o rótulo do subtotal cabe antes dela.
  const primeiraComTotal = colunas.findIndex((c) => c.total)
  const primeiraComTotalTodas = todas.findIndex((c) => c.total)

  async function copiar() {
    const cabecalho = [...(ritos ? ['Rito'] : []), ...colunas.map((c) => c.titulo)]
    const ordenadas = [...linhas].sort(porVencimento)
    const corpo = ordenadas.map((l) => [
      ...(ritos ? [l.rito ? RITOS[l.rito].titulo : ''] : []),
      ...colunas.map((c) => c.texto(l)),
    ])
    const totais = [
      ...(ritos
        ? [
            ['Rito da prisão', decimal(ritos.prisao.debitoAtualizado)],
            ['Rito da penhora', decimal(ritos.penhora.debitoAtualizado)],
          ]
        : []),
      ['Débito atualizado', decimal(resultado.debitoAtualizado)],
      ...abatimentos.map((a) => [nomeDoAbatimento(a), decimal(-a.valor)]),
      ...(totalAbatido > 0 ? [['Saldo', decimal(resultado.debitoAtualizado - totalAbatido)]] : []),
      ...(comAcrescimos
        ? [
            ['Multa (art. 523, §1º)', decimal(resultado.multaArt523)],
            ['Honorários (art. 523, §1º)', decimal(resultado.honorariosArt523)],
            ...(ritos ? [['Total da penhora', decimal(ritos.totalPenhora)]] : []),
          ]
        : []),
      ['Total da execução', decimal(resultado.total)],
    ]
    const texto = [cabecalho, ...corpo, [], ...totais].map((linha) => linha.join('\t')).join('\n')
    try {
      await navigator.clipboard.writeText(texto)
      avisar('Tabela copiada. Cole no Word ou numa planilha.')
    } catch {
      avisar('O navegador não deixou copiar. Use Imprimir ou selecione a tabela com o mouse.')
    }
  }

  /**
   * Refaz o cálculo do pedido no servidor, que monta o PDF com os mesmos critérios e índices da
   * tela, com as séries do cache (salvo revisão de alguma série no SGS entre um e outro). O PDF de
   * um cálculo salvo e intacto vem do snapshot, como os números que ele mostra. A planilha sai
   * do mesmo jeito, com os mesmos dados.
   */
  async function baixar(formato: FormatoDoArquivo) {
    const textos = TEXTOS_DO_ARQUIVO[formato]
    setGerando(formato)
    avisar(textos.gerando)
    try {
      const { conteudo, nome } = await (idSalvo
        ? gerarArquivoSalvo(idSalvo, formato)
        : gerarArquivo({ ...pedido, processo }, formato))
      if (pedidoNaTela.current !== pedido) {
        setAviso({ de: pedidoNaTela.current, texto: `O demonstrativo mudou enquanto ${textos.mudou}. Baixe de novo.` })
        return
      }
      const url = URL.createObjectURL(conteudo)
      const link = document.createElement('a')
      link.href = url
      link.download = nome
      link.click()
      // o navegador já copiou o arquivo ao iniciar o download; liberar na hora cancela no Firefox
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      avisar(`${textos.baixado}: ${nome}`)
    } catch (e) {
      if (idSalvo && e instanceof ErroDaApi && e.status === 404) {
        // Excluído em outra aba ou por outra pessoa: o snapshot não existe mais, e a tela deixa de
        // tratá-lo como salvo, como na exclusão feita aqui. O recálculo que vem a seguir troca o
        // objeto do pedido, e o aviso precisa continuar na tela.
        aoSalvoSumir?.(idSalvo)
        avisarSobreOPedido(
          `Este cálculo salvo foi excluído em outra janela. Os números são refeitos com os índices de hoje; baixe ${O_ARQUIVO[formato]} de novo.`,
        )
        return
      }
      avisar(`Não foi possível gerar ${O_ARQUIVO[formato]}. ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setGerando(null)
    }
  }

  function tabela(
    id: string,
    rotulo: ReactNode,
    descricao: string | null,
    das: LinhaDemonstrativo[],
    totais: Totais,
    rodape: ReactNode,
  ) {
    const ordenadas = [...das].sort(porVencimento)
    return (
      <section className="memoria" aria-labelledby={id}>
        <h3 id={id}>{rotulo}</h3>
        {descricao && <p className="regra-rito">{descricao}</p>}
        <div className="rolagem" tabIndex={0} role="region" aria-labelledby={id}>
          <table style={{ '--colunas': colunas.length } as CSSProperties}>
            {/* O título já está no h3 acima; na tela, o caption só diz a unidade que as células não repetem. */}
            <caption>
              <span className="sr-only">{rotulo}. </span>Valores em R$
            </caption>
            <thead>
              <tr>
                {colunas.map((c) => (
                  <th key={c.titulo} scope="col" className={c.classe}>
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ordenadas.map((l, i) => (
                <tr key={i}>
                  {colunas.map((c, j) =>
                    j === 0 ? (
                      <th key={c.titulo} scope="row">
                        {c.celula(l)}
                      </th>
                    ) : (
                      <td key={c.titulo}>{c.celula(l)}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="subtotal">
                <th scope="row" colSpan={primeiraComTotal}>
                  Subtotal, {contar(ordenadas.length, 'parcela', 'parcelas')}
                </th>
                {colunas.slice(primeiraComTotal).map((c) => (
                  <td key={c.titulo}>{c.total && decimal(totais[c.total])}</td>
                ))}
              </tr>
              {rodape}
            </tfoot>
          </table>
        </div>
      </section>
    )
  }

  function tabelaPapel(
    id: string,
    rotulo: string,
    classeRito: 'prisao' | 'penhora' | null,
    descricao: string | null,
    das: LinhaDemonstrativo[],
    totais: Totais,
    rodape: ReactNode,
  ) {
    const ordenadas = [...das].sort(porVencimento)
    return (
      <section className="a4-memoria" aria-labelledby={id}>
        <h5 id={id} className={classeRito ? `a4-titulo-rito ${classeRito}` : undefined}>
          {classeRito && <i className={`a4-amostra ${classeRito}`} aria-hidden="true" />}
          {rotulo}
        </h5>
        {descricao && <p className="a4-regra-rito">{descricao}</p>}
        <div className="rolagem" tabIndex={0} role="region" aria-labelledby={id}>
          <table className="a4-tabela" style={{ '--colunas': todas.length } as CSSProperties}>
            <caption>
              <span className="sr-only">{rotulo} na prévia A4. </span>Valores em R$
            </caption>
            <thead>
              <tr>
                {todas.map((c) => (
                  <th key={c.titulo} scope="col" className={c.classe}>
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ordenadas.map((l, i) => (
                <tr key={i}>
                  {todas.map((c, j) => {
                    const conteudo = c.celulaPapel ? c.celulaPapel(l) : c.celula(l)
                    return j === 0 ? (
                      <th key={c.titulo} scope="row">
                        {conteudo}
                      </th>
                    ) : (
                      <td key={c.titulo}>{conteudo}</td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="subtotal">
                <th scope="row" colSpan={primeiraComTotalTodas}>
                  Subtotal, {contar(ordenadas.length, 'parcela', 'parcelas')}
                </th>
                {todas.slice(primeiraComTotalTodas).map((c) => (
                  <td key={c.titulo}>{c.total && decimal(totais[c.total])}</td>
                ))}
              </tr>
              {rodape}
            </tfoot>
          </table>
        </div>
      </section>
    )
  }

  const linhaDeTotal = (rotulo: string, valor: number, classe?: string, quantidadeColunas = colunas.length) => (
    <tr className={classe}>
      <th scope="row" colSpan={quantidadeColunas - 1}>
        {rotulo}
      </th>
      <td>{decimal(valor)}</td>
    </tr>
  )

  const regras = regrasDoPeriodo(resultado.regime.regras, linhas, resultado.dataBase)
  const avulsas = pedido.parcelas.length

  const itensParametros = (
    <>
      {pensao && (
        <>
          <div>
            <dt>Pensão</dt>
            <dd>
              {descreverPensao(pensao)}, com vencimento no dia {pensao.diaVencimento}
            </dd>
          </div>
          <div>
            <dt>13º salário</dt>
            <dd>{pensao.decimoTerceiro ? 'Incluído: a parcela de dezembro vale o dobro' : 'Não incluído'}</dd>
          </div>
          <div>
            <dt>Parcelas</dt>
            <dd>
              {mes(pensao.primeiroMes)} a {mes(pensao.ultimoMes)}
              {avulsas > 0 && `, mais ${contar(avulsas, 'parcela avulsa', 'parcelas avulsas')}`}
            </dd>
          </div>
          <div>
            <dt>Juros</dt>
            <dd>
              {pensao.inicioJuros === 'CITACAO'
                ? `Desde a citação (${data(pensao.citacao)}) para as parcelas vencidas antes dela; as seguintes, desde o vencimento`
                : 'Desde o vencimento de cada parcela'}
            </dd>
          </div>
          <div>
            <dt>Pagamentos parciais</dt>
            <dd>
              {pagos.length === 0
                ? 'Nenhum'
                : pagos.map((p) => `${mes(p.mes)}: ${moeda(p.valorPago)}`).join('; ') +
                  (pagos.some((p) => p.valorPago > p.valorDevido)
                    ? '. O que passou da parcela do mês ficou como crédito no próprio mês, corrigido e com juros, como na planilha da DPMG'
                    : '')}
            </dd>
          </div>
          <div>
            <dt>Abatimentos</dt>
            <dd>
              {abatimentos.length === 0
                ? 'Nenhum'
                : `Pelo valor nominal, sem correção, ${ritos ? 'do débito da penhora' : 'do débito atualizado'}: ${abatimentos
                    .map((a) => `${data(a.data)}${a.origem ? ` (${a.origem})` : ''}: ${moeda(a.valor)}`)
                    .join('; ')}`}
            </dd>
          </div>
          <div>
            <dt>Ajuizamento</dt>
            <dd>{ritos ? data(ritos.ajuizamento) : 'Ritos não separados'}</dd>
          </div>
        </>
      )}
      <div>
        <dt>Art. 523, §1º</dt>
        <dd>
          {comAcrescimos
            ? honorariosSobreAMulta
              ? `Multa de 10% sobre ${baseDoArt523} e honorários de 10% sobre esse valor com a multa, como o CADEJ`
              : `Multa de 10% e honorários de 10% sobre ${baseDoArt523}`
            : pedido.aplicarArt523
              ? `Multa e honorários de 10%, sem débito ${ritos ? 'na penhora' : 'a acrescer'}`
              : 'Não aplicados'}
        </dd>
      </div>
      <div className="largo">
        <dt>Correção e juros</dt>
        <dd>
          {resultado.regime.nome}
          <ul className="regras">
            {regras.map((r, i) => (
              <li key={i}>
                {descreverPeriodo(r)}: {INDICES[r.correcao]} + {r.descricaoJuros}
              </li>
            ))}
          </ul>
        </dd>
      </div>
    </>
  )

  const renderProcedencia = (classeExtra?: string) => (
    <section className={classeExtra ? `procedencia ${classeExtra}` : 'procedencia'}>
      <h3>Procedência das séries e arredondamento</h3>
      {seriesUsadas.length > 0 && (
        <ul className="lista-procedencia">
          {seriesUsadas.map((s) => (
            <li key={s.serie}>
              {s.descricao}: {s.fonte}
              {deQuando(s)}.
            </li>
          ))}
          {comSalarioMinimo && <li>Salário mínimo nacional: valor vigente em cada mês (SGS/BCB, série 1619).</li>}
        </ul>
      )}
      <p className="nota-procedencia">
        Data-base do cálculo: {data(resultado.dataBase)}. Cada valor monetário é arredondado a duas casas decimais
        (meio para cima) antes de entrar nas somas; os fatores acumulam as variações mensais sem arredondamento
        intermediário.
      </p>
    </section>
  )

  const rodapePrisao = (qtdColunas: number) =>
    abatidoPrisao > 0 && (
      <>
        {linhaDeTotal('Abatimentos que passaram do débito da penhora', -abatidoPrisao, undefined, qtdColunas)}
        {linhaDeTotal('Total da prisão', totalPrisao, 'total', qtdColunas)}
      </>
    )

  const rodapePenhora = (qtdColunas: number) => (
    <>
      {abatimentos.map((a, i) => (
        <Fragment key={i}>{linhaDeTotal(nomeDoAbatimento(a), -a.valor, undefined, qtdColunas)}</Fragment>
      ))}
      {abatidoPrisao > 0 && linhaDeTotal('Parte dos abatimentos que sai da prisão', abatidoPrisao, undefined, qtdColunas)}
      {abatidoPenhora > 0 &&
        linhaDeTotal('Saldo', ritos!.penhora.debitoAtualizado - abatidoPenhora, 'total', qtdColunas)}
      {comAcrescimos && (
        <>
          {linhaDeTotal('Multa de 10% (art. 523, §1º)', resultado.multaArt523, undefined, qtdColunas)}
          {linhaDeTotal(rotuloHonorarios, resultado.honorariosArt523, undefined, qtdColunas)}
          {linhaDeTotal('Total da penhora', ritos!.totalPenhora, 'total', qtdColunas)}
        </>
      )}
    </>
  )

  const rodapeSemRitos = (qtdColunas: number) => (
    <>
      {abatimentos.map((a, i) => (
        <Fragment key={i}>{linhaDeTotal(nomeDoAbatimento(a), -a.valor, undefined, qtdColunas)}</Fragment>
      ))}
      {totalAbatido > 0 && linhaDeTotal('Saldo', resultado.debitoAtualizado - totalAbatido, 'total', qtdColunas)}
      {comAcrescimos && (
        <>
          {linhaDeTotal('Multa de 10% (art. 523, §1º)', resultado.multaArt523, undefined, qtdColunas)}
          {linhaDeTotal(rotuloHonorarios, resultado.honorariosArt523, undefined, qtdColunas)}
        </>
      )}
    </>
  )

  const totalColunasKpi = ritos
    ? comAcrescimos
      ? 4
      : 3
    : 2 + (totalAbatido > 0 ? 1 : 0) + (comAcrescimos ? 1 : 0)

  const renderResumo = (classeExtra: string) =>
    ritos ? (
      <div className={`resumo ${classeExtra}`}>
        <div className="total-rito prisao">
          <h3>Rito da prisão</h3>
          <p className="valor">{moeda(totalPrisao)}</p>
          <dl>
            <dt>{contar(ritos.prisao.parcelas, 'parcela', 'parcelas')}, corrigidas</dt>
            <dd>{moeda(ritos.prisao.totalCorrigido)}</dd>
            <dt>Juros</dt>
            <dd>{moeda(ritos.prisao.totalJuros)}</dd>
            {abatidoPrisao > 0 && (
              <>
                <dt>Abatimentos que passaram da penhora</dt>
                <dd>{moeda(-abatidoPrisao)}</dd>
              </>
            )}
          </dl>
        </div>
        <div className="total-rito penhora">
          <h3>Rito da penhora</h3>
          <p className="valor">{moeda(ritos.totalPenhora)}</p>
          <dl>
            <dt>{contar(ritos.penhora.parcelas, 'parcela', 'parcelas')}, atualizadas</dt>
            <dd>{moeda(ritos.penhora.debitoAtualizado)}</dd>
            {abatidoPenhora > 0 && (
              <>
                <dt>Abatimentos</dt>
                <dd>{moeda(-abatidoPenhora)}</dd>
              </>
            )}
            <dt>Multa de 10%</dt>
            <dd>{moeda(resultado.multaArt523)}</dd>
            <dt>Honorários de 10%</dt>
            <dd>{moeda(resultado.honorariosArt523)}</dd>
          </dl>
        </div>
        <div className="total-rito geral">
          <h3>Total da execução</h3>
          <p className="valor">{moeda(resultado.total)}</p>
          <dl>
            <dt>Corrigido</dt>
            <dd>{moeda(resultado.totalCorrigido)}</dd>
            <dt>Juros</dt>
            <dd>{moeda(resultado.totalJuros)}</dd>
            {totalAbatido > 0 && (
              <>
                <dt>Abatimentos</dt>
                <dd>{moeda(-totalAbatido)}</dd>
              </>
            )}
            {comAcrescimos && (
              <>
                <dt>Multa de 10%</dt>
                <dd>{moeda(resultado.multaArt523)}</dd>
                <dt>Honorários de 10%</dt>
                <dd>{moeda(resultado.honorariosArt523)}</dd>
              </>
            )}
          </dl>
        </div>
      </div>
    ) : (
      <div className={`resumo um ${classeExtra}`}>
        <div className="total-rito geral">
          <h3>Total da execução</h3>
          <p className="valor">{moeda(resultado.total)}</p>
          <dl>
            <dt>Débito atualizado</dt>
            <dd>{moeda(resultado.debitoAtualizado)}</dd>
            {totalAbatido > 0 && (
              <>
                <dt>Abatimentos</dt>
                <dd>{moeda(-totalAbatido)}</dd>
                <dt>Saldo</dt>
                <dd>{moeda(resultado.debitoAtualizado - totalAbatido)}</dd>
              </>
            )}
            {comAcrescimos && (
              <>
                <dt>Multa de 10%</dt>
                <dd>{moeda(resultado.multaArt523)}</dd>
                <dt>Honorários de 10%</dt>
                <dd>{moeda(resultado.honorariosArt523)}</dd>
              </>
            )}
          </dl>
        </div>
      </div>
    )

  const cabecalhoResultado = (
    <div className="cabecalho-resultado">
      <div className="cabecalho-titulo">
        <p className="cabecalho-meta">
          {numeroProcesso && (
            <>
              <span className="meta-processo">Processo {numeroProcesso}</span>
              <span className="meta-separador" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span className="selo-segredo">{SEGREDO_DE_JUSTICA}</span>
        </p>
        <h2 id="titulo-demonstrativo" ref={titulo} tabIndex={-1}>
          Demonstrativo atualizado até {data(resultado.dataBase)}
        </h2>
      </div>
      <div className="acoes-resultado">
        <button type="button" className="secundario botao-acao" onClick={copiar} disabled={travado}>
          <IconeCopiar />
          <span>Copiar tabela</span>
        </button>
        <button
          type="button"
          className={gerando === 'xlsx' ? 'secundario botao-acao esperando' : 'secundario botao-acao'}
          onClick={() => baixar('xlsx')}
          disabled={gerando !== null || travado}
        >
          <IconePlanilha />
          <span>{gerando === 'xlsx' ? TEXTOS_DO_ARQUIVO.xlsx.gerando : 'Baixar Excel'}</span>
        </button>
        <button type="button" className="secundario botao-acao" onClick={() => window.print()} disabled={travado}>
          <IconeImprimir />
          <span>Imprimir</span>
        </button>
        {aoSalvar && (
          // Salvo e intacto, salvar de novo só faria uma cópia, com os índices de hoje no lugar dos dele.
          <button
            type="button"
            className="secundario botao-acao"
            onClick={aoSalvar}
            disabled={travado || idSalvo !== undefined}
          >
            <IconeSalvar />
            <span>{idSalvo ? 'Salvo' : 'Salvar'}</span>
          </button>
        )}
        <button
          type="button"
          className={gerando === 'pdf' ? 'botao-acao esperando' : 'botao-acao'}
          onClick={() => baixar('pdf')}
          disabled={gerando !== null || travado}
        >
          <IconeDownload />
          <span>{gerando === 'pdf' ? TEXTOS_DO_ARQUIVO.pdf.gerando : 'Baixar PDF'}</span>
        </button>
      </div>
      <p className="status" role="status">
        {avisoNaTela}
      </p>
    </div>
  )

  return (
    <section
      className="demonstrativo"
      data-situacao={situacao}
      aria-labelledby="titulo-demonstrativo"
    >
      {/* Sem aria-busy na seção: dentro de uma região ocupada, o leitor de tela cala esta faixa. */}
      <p ref={faixa} className="situacao" role="status">
        {situacao === 'atualizando' && 'Atualizando o demonstrativo…'}
        {situacao === 'desatualizado' && (
          <>
            <strong>Demonstrativo desatualizado.</strong> {motivo}
            {acao && (
              <>
                {' '}
                <button type="button" className="secundario" onClick={acao.aoClicar}>
                  {acao.rotulo}
                </button>
              </>
            )}
          </>
        )}
      </p>

      {alvoCabecalho ? createPortal(cabecalhoResultado, alvoCabecalho) : cabecalhoResultado}

      {/*
        Na impressão (ordem canônica A4), o cabeçalho do processo com a marca de segredo de justiça
        vem logo antes da faixa de totais. Na tela, ele vive na aba Critérios (art. 524).
      */}
      <div className="cabecalho-processo-impressao">
        <p className="selo-segredo">{SEGREDO_DE_JUSTICA}</p>
        {camposProcesso.length > 0 && (
          <dl className="grade-processo">
            {camposProcesso.map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/*
        Faixa contínua de KPIs dividida por fios verticais. Fora do cabeçalho, que não se apaga:
        desatualizado, os números se apagam com o resto do demonstrativo.
      */}
      <div className="faixa-kpis total-topo" data-colunas={totalColunasKpi}>
        <div className="kpi kpi-principal">
          <span className="kpi-rotulo">Total da execução</span>
          <strong className="kpi-destaque">
            <ValorKpi valor={resultado.total} />
          </strong>
          <span className="kpi-detalhe">
            {contar(linhas.length, 'parcela', 'parcelas')} até {data(resultado.dataBase)}
          </span>
        </div>

        {ritos ? (
          <>
            <div className="kpi kpi-prisao">
              <span className="kpi-rotulo">
                <i className="amostra prisao" aria-hidden="true" />
                Rito da prisão
              </span>
              <strong className="kpi-numero-bloco">
                <ValorKpi valor={totalPrisao} />
              </strong>
              <span className="kpi-detalhe">
                {contar(ritos.prisao.parcelas, 'parcela', 'parcelas')}
                {abatidoPrisao > 0 && ', já abatido'}
              </span>
            </div>
            <div className="kpi kpi-penhora">
              <span className="kpi-rotulo">
                <i className="amostra penhora" aria-hidden="true" />
                Rito da penhora
              </span>
              <strong className="kpi-numero-bloco">
                <ValorKpi valor={ritos.totalPenhora} />
              </strong>
              <span className="kpi-detalhe">
                {contar(ritos.penhora.parcelas, 'parcela', 'parcelas')}
                {comAcrescimos && ', com art. 523'}
                {abatidoPenhora > 0 && ', já abatida'}
              </span>
            </div>
            {comAcrescimos && (
              <div className="kpi">
                <span className="kpi-rotulo">Art. 523 (10% + 10%)</span>
                <strong className="kpi-numero-bloco">
                  <ValorKpi valor={totalArt523} />
                </strong>
                <span className="kpi-detalhe">
                  Multa {moeda(resultado.multaArt523)} + honorários {moeda(resultado.honorariosArt523)}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="kpi">
              <span className="kpi-rotulo">Débito atualizado</span>
              <strong className="kpi-numero-bloco">
                <ValorKpi valor={resultado.debitoAtualizado} />
              </strong>
              <span className="kpi-detalhe">
                Corrigido {moeda(resultado.totalCorrigido)} · juros {moeda(resultado.totalJuros)}
              </span>
            </div>
            {totalAbatido > 0 && (
              <div className="kpi">
                <span className="kpi-rotulo">Abatimentos</span>
                <strong className="kpi-numero-bloco">
                  <ValorKpi valor={-totalAbatido} />
                </strong>
                <span className="kpi-detalhe">Saldo {moeda(resultado.debitoAtualizado - totalAbatido)}</span>
              </div>
            )}
            {comAcrescimos && (
              <div className="kpi">
                <span className="kpi-rotulo">Art. 523 (10% + 10%)</span>
                <strong className="kpi-numero-bloco">
                  <ValorKpi valor={totalArt523} />
                </strong>
                <span className="kpi-detalhe">
                  Multa {moeda(resultado.multaArt523)} + honorários {moeda(resultado.honorariosArt523)}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Abas sublinhadas acessíveis (escondidas na impressão, onde todos os blocos canônicos aparecem). */}
      <div className="barra-abas" role="tablist" aria-label="Seções do demonstrativo">
        <button
          ref={(el) => {
            botoesAba.current.memoria = el
          }}
          id="aba-memoria"
          type="button"
          role="tab"
          className="aba"
          aria-selected={aba === 'memoria'}
          aria-controls="painel-memoria"
          tabIndex={aba === 'memoria' ? 0 : -1}
          onClick={() => setAba('memoria')}
          onKeyDown={(e) => navegarAbas(e, 'memoria')}
        >
          Memória <span className="aba-contagem">{linhas.length}</span>
        </button>
        <button
          ref={(el) => {
            botoesAba.current['linha-do-tempo'] = el
          }}
          id="aba-linha-do-tempo"
          type="button"
          role="tab"
          className="aba"
          aria-selected={aba === 'linha-do-tempo'}
          aria-controls="painel-linha-do-tempo"
          tabIndex={aba === 'linha-do-tempo' ? 0 : -1}
          onClick={() => setAba('linha-do-tempo')}
          onKeyDown={(e) => navegarAbas(e, 'linha-do-tempo')}
        >
          Linha do tempo
        </button>
        <button
          ref={(el) => {
            botoesAba.current.criterios = el
          }}
          id="aba-criterios"
          type="button"
          role="tab"
          className="aba"
          aria-selected={aba === 'criterios'}
          aria-controls="painel-criterios"
          tabIndex={aba === 'criterios' ? 0 : -1}
          onClick={() => setAba('criterios')}
          onKeyDown={(e) => navegarAbas(e, 'criterios')}
        >
          Critérios (art. 524)
        </button>
        <button
          ref={(el) => {
            botoesAba.current['previa-a4'] = el
          }}
          id="aba-previa-a4"
          type="button"
          role="tab"
          className="aba"
          aria-selected={aba === 'previa-a4'}
          aria-controls="painel-previa-a4"
          tabIndex={aba === 'previa-a4' ? 0 : -1}
          onClick={() => setAba('previa-a4')}
          onKeyDown={(e) => navegarAbas(e, 'previa-a4')}
        >
          Prévia A4
        </button>
      </div>

      {/*
        A ordem dos três painéis canônicos no DOM segue a ordem fixa da impressão A4:
        1. Critérios (Parametros), 2. Linha do tempo, 3. Memória (TotalRito, TabelaMemoria, Total final, Procedencia).
        Na tela, apenas o painel da aba ativa aparece; em @media print, os três saem juntos nessa ordem.
      */}
      <div
        id="painel-criterios"
        className="painel-aba painel-canonico"
        role="tabpanel"
        aria-labelledby="aba-criterios"
        hidden={aba !== 'criterios'}
      >
        <section className="cabecalho-processo so-tela" aria-labelledby="titulo-processo-demonstrativo">
          <div className="cabecalho-processo-topo">
            <h3 id="titulo-processo-demonstrativo">Identificação do processo</h3>
            <span className="selo-segredo">{SEGREDO_DE_JUSTICA}</span>
          </div>
          {camposProcesso.length > 0 ? (
            <dl className="grade-processo">
              {camposProcesso.map(([rotulo, valor]) => (
                <div key={rotulo}>
                  <dt>{rotulo}</dt>
                  <dd>{valor}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="dica">
              Nenhum dado do processo informado. Preencha a seção Processo no formulário para incluí-lo no cabeçalho do
              PDF e da planilha.
            </p>
          )}
        </section>

        <section className="bloco-parametros" aria-labelledby="titulo-criterios">
          <h3 id="titulo-criterios" className="so-tela">
            Critérios do cálculo (art. 524 do CPC)
          </h3>
          <dl className="parametros">{itensParametros}</dl>
        </section>

        {renderResumo('so-tela resumo-criterios')}

        {renderProcedencia('so-tela')}
      </div>

      <div
        id="painel-linha-do-tempo"
        className="painel-aba painel-canonico"
        role="tabpanel"
        aria-labelledby="aba-linha-do-tempo"
        hidden={aba !== 'linha-do-tempo'}
      >
        {mesesPensao.length >= 2 ? (
          <div className="cartao-grafico">
            <div className="cartao-grafico-topo so-tela">
              <h3>Evolução mensal das parcelas</h3>
              <p className="dica">
                {mes(mesesPensao[0].pensao!.mes)} a {mes(mesesPensao[mesesPensao.length - 1].pensao!.mes)}
                {ritos ? ` · ajuizamento em ${data(ritos.ajuizamento)}` : ''}
              </p>
            </div>
            <LinhaDoTempo linhas={linhas} ajuizamento={ritos?.ajuizamento ?? null} />
          </div>
        ) : (
          <p className="linha-do-tempo-vazia so-tela">
            A linha do tempo aparece quando o cálculo tem duas ou mais parcelas mensais de pensão.
          </p>
        )}
      </div>

      <div
        id="painel-memoria"
        className="painel-aba painel-canonico"
        role="tabpanel"
        aria-labelledby="aba-memoria"
        hidden={aba !== 'memoria'}
      >
        {/* Só na tela: no papel que vai aos autos, o aviso trabalharia contra quem o junta. */}
        {avisoPrescricao && (
          <p className="aviso aviso-prescricao">
            <strong>{avisoPrescricao.fato}</strong> {avisoPrescricao.detalhe}
          </p>
        )}

        {/* Na tela, a faixa de KPIs já resume os totais; a composição detalhada fica em Critérios e na impressão A4. */}
        {renderResumo('so-impressao')}

        <div className="cabecalho-memoria">
          <h3 className="titulo-memoria">Memória de cálculo</h3>
          <details className="seletor-colunas">
            <summary>
              Colunas ({colunas.length} de {todas.length})
            </summary>
            <fieldset>
              <legend className="sr-only">Colunas exibidas na memória de cálculo</legend>
              <div className="opcoes-colunas">
                {todas.map((c) => (
                  <label key={c.titulo} className="checkbox">
                    <input
                      type="checkbox"
                      checked={visivel(c)}
                      disabled={c.id === null}
                      onChange={(e) => c.id && mostrarColuna(c.id, e.target.checked)}
                    />
                    {c.titulo}
                  </label>
                ))}
              </div>
              <p className="dica">
                Vale também para a cópia e a impressão. O PDF sai sempre com todas as colunas. Parcela e Atualizado não
                se escondem.
              </p>
            </fieldset>
          </details>
        </div>
        <p className="explica-colunas">
          O devido é o valor da pensão no mês{pensao?.decimoTerceiro ? ', em dobro em dezembro com o 13º' : ''}; o pago
          é abatido antes da correção. O fator acumula a correção do vencimento até a data-base, e os juros incidem
          sobre o saldo corrigido.
        </p>

        {ritos ? (
          <>
            {tabela(
              'tabela-prisao',
              RITOS.PRISAO.titulo,
              pedido.pensao?.regraRitos === 'ULTIMOS_MESES_DO_CALCULO' ? PRISAO_PELA_DPMG : RITOS.PRISAO.regra,
              linhas.filter((l) => l.rito === 'PRISAO'),
              ritos.prisao,
              rodapePrisao(colunas.length),
            )}
            {tabela(
              'tabela-penhora',
              RITOS.PENHORA.titulo,
              RITOS.PENHORA.regra,
              linhas.filter((l) => l.rito === 'PENHORA'),
              ritos.penhora,
              rodapePenhora(colunas.length),
            )}
          </>
        ) : (
          tabela('tabela-parcelas', 'Parcelas', null, linhas, resultado, rodapeSemRitos(colunas.length))
        )}

        <p className="total-final">
          <span>Total da execução</span>
          <strong>{moeda(resultado.total)}</strong>
        </p>

        {renderProcedencia()}
      </div>

      {/* Prévia A4 formal sobre --poco: sempre em papel branco (tokens --papel-*), escondida na impressão. */}
      <div
        id="painel-previa-a4"
        className="painel-aba painel-previa-a4"
        role="tabpanel"
        aria-labelledby="aba-previa-a4"
        hidden={aba !== 'previa-a4'}
      >
        <p className="previa-a4-legenda">
          Folha A4 de conferência · O PDF baixado para os autos usa a mesma ordem de blocos, com cabeçalho e paginação
          em todas as páginas.
        </p>
        <div className="previa-a4-fundo">
          <article className="folha-a4" aria-label="Prévia do demonstrativo em folha A4">
            <header className="a4-topo">
              <div>
                <span className="a4-marca">Debeatur</span>
                <p className="a4-subtitulo">
                  {pensao ? 'Execução de alimentos (arts. 524 e 528 do CPC)' : 'Cumprimento de sentença (art. 524 do CPC)'}
                </p>
              </div>
              <p className="a4-segredo">{SEGREDO_DE_JUSTICA}</p>
            </header>

            <div className="a4-titulo">
              <h3>Demonstrativo discriminado e atualizado do débito</h3>
              <p>Atualizado até {data(resultado.dataBase)}</p>
            </div>

            {camposProcesso.length > 0 && (
              <dl className="a4-processo">
                {camposProcesso.map(([rotulo, valor]) => (
                  <div key={rotulo}>
                    <dt>{rotulo}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
            )}

            <section className="a4-resumo" aria-labelledby="a4-titulo-resumo">
              <h4 id="a4-titulo-resumo">Quadro-resumo</h4>
              <dl className="a4-resumo-lista">
                {ritos ? (
                  <>
                    <div>
                      <dt>
                        <i className="a4-amostra prisao" aria-hidden="true" />
                        Rito da prisão ({contar(ritos.prisao.parcelas, 'parcela', 'parcelas')})
                      </dt>
                      <dd>{moeda(ritos.prisao.debitoAtualizado)}</dd>
                    </div>
                    {abatidoPrisao > 0 && (
                      <div>
                        <dt>Rito da prisão: abatimentos que passaram da penhora</dt>
                        <dd>{moeda(-abatidoPrisao)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>
                        <i className="a4-amostra penhora" aria-hidden="true" />
                        Rito da penhora ({contar(ritos.penhora.parcelas, 'parcela', 'parcelas')})
                      </dt>
                      <dd>{moeda(ritos.penhora.debitoAtualizado)}</dd>
                    </div>
                    {abatidoPenhora > 0 && (
                      <div>
                        <dt>Rito da penhora: abatimentos (valor nominal)</dt>
                        <dd>{moeda(-abatidoPenhora)}</dd>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <dt>Valor corrigido</dt>
                      <dd>{moeda(resultado.totalCorrigido)}</dd>
                    </div>
                    <div>
                      <dt>Juros de mora</dt>
                      <dd>{moeda(resultado.totalJuros)}</dd>
                    </div>
                    <div>
                      <dt>Débito atualizado</dt>
                      <dd>{moeda(resultado.debitoAtualizado)}</dd>
                    </div>
                    {totalAbatido > 0 && (
                      <>
                        <div>
                          <dt>Abatimentos (valor nominal)</dt>
                          <dd>{moeda(-totalAbatido)}</dd>
                        </div>
                        <div>
                          <dt>Saldo</dt>
                          <dd>{moeda(resultado.debitoAtualizado - totalAbatido)}</dd>
                        </div>
                      </>
                    )}
                  </>
                )}
                {comAcrescimos && (
                  <>
                    <div>
                      <dt>Multa de 10% (art. 523, §1º, do CPC)</dt>
                      <dd>{moeda(resultado.multaArt523)}</dd>
                    </div>
                    <div>
                      <dt>{rotuloHonorarios}</dt>
                      <dd>{moeda(resultado.honorariosArt523)}</dd>
                    </div>
                    {ritos && (
                      <div>
                        <dt>Rito da penhora: total com os acréscimos</dt>
                        <dd>{moeda(ritos.totalPenhora)}</dd>
                      </div>
                    )}
                  </>
                )}
                <div className="a4-resumo-total">
                  <dt>Total da execução</dt>
                  <dd>{moeda(resultado.total)}</dd>
                </div>
              </dl>
            </section>

            <section className="a4-secao" aria-labelledby="a4-titulo-criterios">
              <h4 id="a4-titulo-criterios">Critérios do cálculo (art. 524 do CPC)</h4>
              <dl className="a4-parametros">{itensParametros}</dl>
            </section>

            <section className="a4-secao" aria-labelledby="a4-titulo-memoria">
              <h4 id="a4-titulo-memoria">Memória de cálculo</h4>
              {ritos ? (
                <>
                  {tabelaPapel(
                    'a4-tabela-prisao',
                    RITOS.PRISAO.titulo,
                    'prisao',
                    pedido.pensao?.regraRitos === 'ULTIMOS_MESES_DO_CALCULO' ? PRISAO_PELA_DPMG : RITOS.PRISAO.regra,
                    linhas.filter((l) => l.rito === 'PRISAO'),
                    ritos.prisao,
                    rodapePrisao(todas.length),
                  )}
                  {tabelaPapel(
                    'a4-tabela-penhora',
                    RITOS.PENHORA.titulo,
                    'penhora',
                    RITOS.PENHORA.regra,
                    linhas.filter((l) => l.rito === 'PENHORA'),
                    ritos.penhora,
                    rodapePenhora(todas.length),
                  )}
                </>
              ) : (
                tabelaPapel('a4-tabela-parcelas', 'Parcelas', null, null, linhas, resultado, rodapeSemRitos(todas.length))
              )}
            </section>

            <p className="a4-total-final">
              <span>Total da execução</span>
              <strong>{moeda(resultado.total)}</strong>
            </p>

            <section className="a4-procedencia" aria-labelledby="a4-titulo-procedencia">
              <h4 id="a4-titulo-procedencia">Procedência das séries e arredondamento</h4>
              {seriesUsadas.length > 0 && (
                <ul>
                  {seriesUsadas.map((s) => (
                    <li key={s.serie}>
                      {s.descricao}: {s.fonte}
                      {deQuando(s)}.
                    </li>
                  ))}
                  {comSalarioMinimo && <li>Salário mínimo nacional: valor vigente em cada mês (SGS/BCB, série 1619).</li>}
                </ul>
              )}
              <p>
                Data-base do cálculo: {data(resultado.dataBase)}. Cada valor monetário é arredondado a duas casas
                decimais (meio para cima) antes de entrar nas somas; os fatores acumulam as variações mensais sem
                arredondamento intermediário.
              </p>
            </section>

            <footer className="a4-rodape">
              <span>
                {numeroProcesso
                  ? `Processo ${numeroProcesso}`
                  : `Demonstrativo atualizado até ${data(resultado.dataBase)}`}
              </span>
              <span>{SEGREDO_DE_JUSTICA}</span>
            </footer>
          </article>
        </div>
      </div>

      <FatorMesAMes
        linha={fatorDe}
        nome={fatorDe ? nomeDaParcela(fatorDe) : ''}
        resultado={resultado}
        aoFechar={() => setFatorAberto(null)}
      />
    </section>
  )
}
