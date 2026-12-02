import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  buscarRegimePadrao,
  buscarRegimeTema1368,
  calcular,
  ErroDaApi,
  reabrirCalculo,
  salvarCalculo,
  type CalculoRequest,
  type Demonstrativo as Resultado,
  type ParcelaRequest,
  type ProcessoRequest,
  type Regime,
  type ResumoCalculo,
} from './api'
import { useAlturaFixa } from './alturaFixa'
import { Demonstrativo, type AcaoDaSituacao } from './Demonstrativo'
import { data, dataHora, mes } from './formato'
import { EditorPensao } from './EditorPensao'
import { CampoDecimal } from './CampoDecimal'
import { Campo, ResumoErros } from './Campo'
import { Validacao, errosDoFormulario, type ErroDoResumo } from './validacao'
import { armazenamentoDoNavegador, gravar, ler } from './armazenamento'
import { estaVazia, fimDoMesAnterior, paraPedido, paraProcesso, parcelaVazia, rascunhoVazio } from './caso'
import { atualizarRascunho, paraRascunho, regimeSalvo, tituloPadrao, type RegimeSalvo } from './calculoSalvo'
import { ListaCalculosSalvos, SalvarCalculo, type AcaoSalvo } from './CalculosSalvos'
import { useSessao } from './sessao'
import { JanelaUsuarios } from './Usuarios'
import {
  ESPERA_RASCUNHO_MS,
  apagarRascunho,
  ehRascunhoVazio,
  lerRascunho,
  salvarRascunho,
  type Rascunho,
} from './rascunho'
import { EditorRegime } from './EditorRegime'
import { BASES } from './pensao'
import { competenciasQuitadas, parcelasAntigas, textoDoAviso } from './prescricao'
import { Dica } from './Dica'
import { ehApple, ehAtalhoDeCalcular, rotuloDoAtalho } from './atalho'
import { ESPERA_RECALCULO_MS, chaveDoPedido, formularioValido } from './recalculo'
import { paraEditavel, regraVazia, type RegraEditavel } from './regime'
import { avisoDeSerie, lerSerieIndisponivel, type AvisoDeSerie } from './serieIndisponivel'
import { alternarTema, aplicarTema, lerTema, salvarTema, temaEfetivo, type PreferenciaTema } from './tema'
import {
  IconeBarraLateral,
  IconeCalculo,
  IconeChevron,
  IconeLua,
  IconeMais,
  IconeSair,
  IconeSalvos,
  IconeSol,
  IconeUsuarios,
} from './Icones'
import './App.css'

/**
 * O regime escolhido ainda precisa vir do servidor: o do Tema 1368, ou as regras do padrão como
 * ponto de partida dos critérios do título.
 */
const faltamRegras = (r: Rascunho) => (r.tema1368 ? r.regimeTema1368 === null : r.regimeProprio && r.regras.length === 0)

/** O processo como texto comparável: mudar só ele não muda o cálculo, mas muda o PDF. */
const textoDoProcesso = (processo: ProcessoRequest) => JSON.stringify(paraProcesso(processo) ?? null)

/** Diz se algum dos quatro campos opcionais de identificação do processo está preenchido. */
const temDadosProcesso = (p: ProcessoRequest) =>
  Boolean(p.numero.trim() || p.juizo.trim() || p.exequente.trim() || p.executado.trim())

const CHAVE_BARRA_RECOLHIDA = 'debeatur:barra-recolhida'

type Visualizacao = 'calculo' | 'salvos' | 'usuarios'

interface Calculo {
  /** Muda a cada clique em Calcular, para o demonstrativo recomeçar do topo; o recálculo automático o mantém. */
  numero: number
  pedido: CalculoRequest
  /** `chaveDoPedido(pedido)`: comparada com a do formulário, diz se o demonstrativo está desatualizado. */
  chave: string
  resultado: Resultado
  /**
   * Se o resultado é o de um cálculo salvo, refeito com o snapshot: ao abri-lo ou ao salvar. O
   * recálculo automático cria outro `Calculo`, sem ele, porque usa as séries de hoje.
   */
  salvo?: { id: string; processo: string }
}

/** De onde veio o caso que está no formulário, para o pé do formulário dizer. */
interface Origem {
  modo: AcaoSalvo | 'salvo'
  /** O cálculo salvo de onde o caso veio; renomeá-lo ou excluí-lo na lista muda o que o pé diz. */
  id: string
  titulo: string
  criadoEm: Date
  /** O regime salvo diante do padrão de hoje: um padrão antigo pede aviso quando os índices são os de hoje. */
  regime: RegimeSalvo
  /** Na atualização, a última parcela da pensão em curso antes e depois de estendida; nula se não mudou. */
  ultimaParcela: { de: string; para: string } | null
}

/** O caso que o "Limpar" ou a abertura de um cálculo salvo tirou da tela, para o "Desfazer" devolver. */
interface Troca {
  motivo: 'limpar' | 'abrir'
  rascunho: Rascunho
  calculo: Calculo | null
  origem: Origem | null
  /** O formulário que entrou no lugar; editá-lo encerra o "Desfazer" de uma abertura. */
  depois: Rascunho
}

function App() {
  const sessao = useSessao()
  const [saindo, setSaindo] = useState(false)
  const [erroSair, setErroSair] = useState<string | null>(null)
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('calculo')
  const [barraRecolhida, setBarraRecolhida] = useState(
    () => ler(armazenamentoDoNavegador(), CHAVE_BARRA_RECOLHIDA) === '1',
  )
  const [preferenciaTema, setPreferenciaTema] = useState<PreferenciaTema>(() => lerTema(armazenamentoDoNavegador()))
  const [sistemaEscuro, setSistemaEscuro] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const midia = window.matchMedia('(prefers-color-scheme: dark)')
    const atualizar = () => setSistemaEscuro(midia.matches)
    midia.addEventListener('change', atualizar)
    return () => midia.removeEventListener('change', atualizar)
  }, [])

  const temaEscuro = temaEfetivo(preferenciaTema, sistemaEscuro) === 'escuro'

  function alternarBarra() {
    setBarraRecolhida((atual) => {
      const proxima = !atual
      gravar(armazenamentoDoNavegador(), CHAVE_BARRA_RECOLHIDA, proxima ? '1' : '0')
      return proxima
    })
  }

  function trocarTema() {
    const proximo = alternarTema(preferenciaTema, sistemaEscuro)
    setPreferenciaTema(proximo)
    aplicarTema(proximo)
    salvarTema(armazenamentoDoNavegador(), proximo)
  }

  /** Sem resposta do servidor, a sessão continua e o erro fica escrito na barra lateral. */
  async function sairDaSessao() {
    if (!sessao) return
    setErroSair(null)
    setSaindo(true)
    try {
      await sessao.sair()
    } catch (e) {
      setErroSair(`Não foi possível sair. ${e instanceof Error ? e.message : String(e)}`)
      setSaindo(false)
    }
  }
  // Lido uma vez, na carga: o caso em que a pessoa estava antes de recarregar ou fechar a aba.
  const [inicio] = useState(() => {
    const salvo = lerRascunho(armazenamentoDoNavegador())
    return {
      salvoEm: salvo?.salvoEm ?? null,
      rascunho: salvo?.rascunho ?? rascunhoVazio(),
      // Quem restaura o rascunho passa a responder por ele: o "Limpar" desta aba o apaga.
      aba: salvo?.aba || Math.random().toString(36).slice(2),
    }
  })
  const { aba } = inicio
  /** O formulário inteiro, num estado só: é ele que vai para o rascunho, para o "Limpar" e para o "Desfazer". */
  const [rascunho, setRascunho] = useState<Rascunho>(inicio.rascunho)
  const {
    processo,
    dataBase,
    aplicarArt523,
    honorariosSobreAMulta,
    comPensao,
    separarRitos,
    ritosPelaLei,
    pensao,
    parcelas,
    outrasAbertas,
    regimeProprio,
    nomeRegime,
    regras,
    tema1368,
    regimeTema1368,
  } = rascunho
  const alterar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) =>
    setRascunho((atual) => ({ ...atual, [campo]: valor }))
  const [mesFechado] = useState(() => mes(fimDoMesAnterior().slice(0, 7)))
  /** Quando o rascunho restaurado na carga foi salvo; some com o "Limpar". */
  const [restauradoDe, setRestauradoDe] = useState(inicio.salvoEm)
  const [troca, setTroca] = useState<Troca | null>(null)
  const [calculo, setCalculo] = useState<Calculo | null>(null)
  /** O `calculo` de agora, para quem o lê depois de esperar o servidor: um recálculo pode ter chegado no meio. */
  const calculoVigente = useRef(calculo)
  useEffect(() => {
    calculoVigente.current = calculo
  }, [calculo])
  const [origem, setOrigem] = useState<Origem | null>(null)
  const [processoAberto, setProcessoAberto] = useState(() => temDadosProcesso(inicio.rascunho.processo))
  /**
   * Os cálculos excluídos e os renomeados na lista nesta visita. Ficam à parte, e não dentro do
   * caso da tela, para valer também para o caso que o "Desfazer" devolve.
   */
  const [excluidos, setExcluidos] = useState<ReadonlySet<string>>(() => new Set())
  const [titulos, setTitulos] = useState<ReadonlyMap<string, string>>(() => new Map())
  const [salvarAberta, setSalvarAberta] = useState(false)
  /** O regime padrão, buscado uma vez para reconhecê-lo num cálculo salvo; nulo se a busca falhou. */
  const regimePadrao = useRef<Promise<Regime | null> | null>(null)
  /** O mesmo para o regime do Tema 1368, para reconhecê-lo num cálculo salvo. */
  const regimeTema = useRef<Promise<Regime | null> | null>(null)
  /** A busca do regime do Tema 1368 falhou: a opção fica marcada, e o aviso oferece tentar de novo. */
  const [falhaTema1368, setFalhaTema1368] = useState(false)
  /** Erro do último cálculo, com a chave do formulário que o provocou: editar de novo o tira da tela. */
  const [erro, setErro] = useState<{ chave: string; mensagem: string; serie: AvisoDeSerie | null } | null>(null)
  const [carregando, setCarregando] = useState(false)
  /** Chave do formulário que, depois do primeiro cálculo, ficou com campo inválido e não pôde ser recalculado. */
  const [invalidoEm, setInvalidoEm] = useState<string | null>(null)
  const formulario = useRef<HTMLFormElement>(null)
  /** Quantas vezes a pessoa tentou calcular este caso: daí em diante, todo campo inválido mostra o erro. */
  const [tentativas, setTentativas] = useState(0)
  /** Muda a cada caso que entra no formulário, para os campos esquecerem o que guardaram do anterior. */
  const [rodada, setRodada] = useState(0)
  /**
   * Os erros do último Calcular barrado com dois campos inválidos ou mais, até o próximo Calcular;
   * `vez` refaz o foco a cada clique. Cada campo diz na hora quando foi corrigido.
   */
  const [resumo, setResumo] = useState<{ erros: ErroDoResumo[]; vez: number } | null>(null)
  const resumoRef = useRef<HTMLElement>(null)
  /** O campo que recebe o foco depois de um Calcular barrado só por ele; o `Campo` o foca ao mostrar o erro. */
  const [focar, setFocar] = useState<HTMLElement | null>(null)
  const aoFocar = useCallback(() => setFocar(null), [])
  const validacao = useMemo(() => ({ tentativas, rodada, focar, aoFocar }), [tentativas, rodada, focar, aoFocar])
  const pe = useRef<HTMLDivElement>(null)
  useAlturaFixa(pe, '--altura-pe', formulario)
  const topbar = useRef<HTMLElement>(null)
  const [slotTopbar, setSlotTopbar] = useState<HTMLElement | null>(null)
  const definirTopbar = useCallback((el: HTMLElement | null) => {
    topbar.current = el
    setSlotTopbar(el)
  }, [])
  useAlturaFixa(topbar, '--altura-topbar')
  /** O cálculo que está no servidor; um mais novo cancela o anterior, que chegaria fora de ordem. */
  const emCurso = useRef<AbortController | null>(null)
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /** Chave do formulário com um recálculo esperando a pausa na digitação. */
  const agendadaPara = useRef<string | null>(null)
  const [buscandoRegime, setBuscandoRegime] = useState(() => faltamRegras(inicio.rascunho))
  /** Muda quando o formulário é trocado inteiro, para respostas que chegam depois serem descartadas. */
  const versaoDoFormulario = useRef(0)
  /**
   * Muda a cada busca de regime: trocar de opção no meio de uma busca começa outra, e só a última
   * pode entregar o regime e desligar `buscandoRegime`.
   */
  const buscaDoRegime = useRef(0)
  /**
   * O Calcular foi clicado com o regime ainda a caminho: em vez de recusar o pedido sem regime, o
   * cálculo sai quando a busca termina. Se ela falha, a espera acaba, e o aviso do regime diz por
   * que nada saiu.
   */
  const [calcularAoChegar, setCalcularAoChegar] = useState(false)

  const ritosAtivos = comPensao && separarRitos

  /**
   * Parcelas da pensão vencidas há mais de dois anos: só avisa, e o cálculo segue com elas. As
   * quitadas vêm do último demonstrativo: o formulário não sabe o salário mínimo de cada mês.
   */
  const antigas = comPensao
    ? parcelasAntigas(
        { primeiroMes: pensao.primeiroMes, ultimoMes: pensao.ultimoMes, diaVencimento: Number(pensao.diaVencimento) },
        ritosAtivos ? pensao.ajuizamento : null,
        dataBase,
        calculo ? competenciasQuitadas(calculo.resultado.linhas) : undefined,
      )
    : null
  const avisoPrescricao = antigas && textoDoAviso(antigas)

  const emBranco = useMemo(() => ehRascunhoVazio(rascunho, rascunhoVazio()), [rascunho])

  /** O que está no navegador agora; abrir a página sem mexer em nada não regrava, nem muda a hora do rascunho. */
  const ultimoSalvo = useRef(JSON.stringify(inicio.rascunho))
  /** A gravação esperando a pausa na digitação; sair da página a faz na hora. */
  const gravacaoPendente = useRef<(() => void) | null>(null)
  // Cada edição vai para o navegador, depois de uma pausa; o formulário em branco apaga o que havia.
  useEffect(() => {
    const texto = JSON.stringify(rascunho)
    if (texto === ultimoSalvo.current) {
      gravacaoPendente.current = null
      return
    }
    const gravarAgora = () => {
      gravacaoPendente.current = null
      ultimoSalvo.current = texto
      const armazenamento = armazenamentoDoNavegador()
      if (emBranco) apagarRascunho(armazenamento, aba)
      else salvarRascunho(armazenamento, rascunho, aba)
    }
    gravacaoPendente.current = gravarAgora
    const espera = setTimeout(gravarAgora, ESPERA_RASCUNHO_MS)
    return () => clearTimeout(espera)
  }, [rascunho, emBranco, aba])
  useEffect(() => {
    const descarregar = () => gravacaoPendente.current?.()
    window.addEventListener('pagehide', descarregar)
    return () => {
      window.removeEventListener('pagehide', descarregar)
      descarregar()
    }
  }, [])

  const alterarParcela = (indice: number, campo: keyof ParcelaRequest, valor: string) =>
    setRascunho((r) => ({ ...r, parcelas: r.parcelas.map((p, i) => (i === indice ? { ...p, [campo]: valor } : p)) }))

  function usarPensao(ativa: boolean) {
    setRascunho((r) => {
      if (!ativa) return { ...r, comPensao: false, parcelas: r.parcelas.length === 0 ? [parcelaVazia()] : r.parcelas }
      // Com a pensão, as parcelas avulsas são opcionais: some a parcela em branco que bloquearia o envio.
      const restantes = r.parcelas.filter((p) => !estaVazia(p))
      // As que sobraram ficam à vista: um campo obrigatório escondido trava o envio sem aviso.
      return { ...r, comPensao: true, parcelas: restantes, outrasAbertas: r.outrasAbertas || restantes.length > 0 }
    })
  }

  function adicionarParcela() {
    setRascunho((r) => ({ ...r, parcelas: [...r.parcelas, parcelaVazia()], outrasAbertas: true }))
  }

  /**
   * Traz do servidor o regime que falta (ver `faltamRegras`): o do Tema 1368, ou as regras do
   * regime padrão para o editor. Sem ele, o pedido iria sem regime: quem chama marca
   * `buscandoRegime`, e o recálculo espera a busca.
   */
  async function buscarRegras(r: Rascunho) {
    const versao = versaoDoFormulario.current
    const busca = ++buscaDoRegime.current
    // Outra busca começou depois desta, ou o formulário foi trocado inteiro: a resposta chegou tarde.
    const tarde = () => versaoDoFormulario.current !== versao || buscaDoRegime.current !== busca
    if (r.tema1368) {
      let tema: Regime
      try {
        tema = await buscarRegimeTema1368()
      } catch (e) {
        // Como abaixo: com a sessão vencida, a busca recomeça depois do login.
        if (e instanceof ErroDaApi && e.status === 401) return
        if (tarde()) return
        setFalhaTema1368(true)
        // O Calcular que esperava o regime desiste: o aviso da falha diz por que nada saiu.
        setCalcularAoChegar(false)
        setBuscandoRegime(false)
        return
      }
      if (tarde()) return
      setRascunho((atual) => (atual.tema1368 && atual.regimeTema1368 === null ? { ...atual, regimeTema1368: tema } : atual))
      setBuscandoRegime(false)
      return
    }
    let novas: RegraEditavel[]
    try {
      novas = paraEditavel((await buscarRegimePadrao()).regras)
    } catch (e) {
      // Com a sessão vencida, o login abre por cima e a busca fica pendente: o recálculo segue
      // esperando, e ela recomeça quando a pessoa entra de novo.
      if (e instanceof ErroDaApi && e.status === 401) return
      novas = [regraVazia()]
    }
    // Um "Limpar" ou "Desfazer" durante a busca trocou o formulário inteiro, ou a troca de opção
    // começou outra busca: as regras chegaram tarde, e o aviso de busca em curso é de outra busca.
    if (tarde()) return
    alterar('regras', novas)
    setBuscandoRegime(false)
  }

  /**
   * Muda o critério de correção e juros. As regras dos critérios do título ficam guardadas quando
   * se escolhe outro; sem regras, o editor começa pelas do Tema 1368, se foi dele que se veio, ou
   * pelas do regime padrão.
   */
  function usarCriterio(criterio: 'padrao' | 'tema1368' | 'titulo') {
    const r: Rascunho = { ...rascunho, tema1368: criterio === 'tema1368', regimeProprio: criterio === 'titulo' }
    if (criterio === 'titulo' && r.regras.length === 0 && rascunho.regimeTema1368) {
      r.regras = paraEditavel(rascunho.regimeTema1368.regras)
    }
    setRascunho(r)
    setFalhaTema1368(false)
    if (faltamRegras(r)) {
      setBuscandoRegime(true)
      void buscarRegras(r)
    }
  }

  /** Depois de uma falha, a opção do Tema 1368 continua marcada, e nada chamaria a busca de novo. */
  function buscarTemaDeNovo() {
    setFalhaTema1368(false)
    setBuscandoRegime(true)
    void buscarRegras(rascunho)
  }

  // O rascunho restaurado pode ter ficado sem as regras, se a aba fechou no meio da busca.
  const buscarRegrasDoInicio = useEffectEvent(() => {
    if (faltamRegras(inicio.rascunho)) void buscarRegras(inicio.rascunho)
  })
  useEffect(() => buscarRegrasDoInicio(), [])

  // De volta depois de a sessão expirar: a busca das regras que levou 401 recomeça.
  const retomarRegras = useEffectEvent(() => {
    if (buscandoRegime && faltamRegras(rascunho)) void buscarRegras(rascunho)
  })
  const geracao = sessao?.geracao ?? 0
  useEffect(() => {
    if (geracao > 0) retomarRegras()
  }, [geracao])

  /**
   * O formulário como pedido de cálculo, sem o processo, que só identifica o PDF. Refeito só quando
   * um dado do cálculo muda; se algum valor nem pode ser lido, fica a mensagem, e a chave vazia.
   */
  const atual = useMemo(() => {
    try {
      const pedido = paraPedido({
        dataBase,
        aplicarArt523,
        honorariosSobreAMulta,
        parcelas,
        comPensao,
        pensao,
        separarRitos,
        ritosPelaLei,
        regimeProprio,
        nomeRegime,
        regras,
        tema1368,
        regimeTema1368,
      })
      return { pedido, chave: chaveDoPedido(pedido), falha: null }
    } catch (e) {
      return { pedido: null, chave: '', falha: e instanceof Error ? e.message : String(e) }
    }
  }, [dataBase, aplicarArt523, honorariosSobreAMulta, parcelas, comPensao, pensao, separarRitos, ritosPelaLei, regimeProprio, nomeRegime, regras, tema1368, regimeTema1368])
  const chaveAtual = atual.chave
  const chaveCalculada = calculo?.chave ?? null

  const desatualizado = calculo !== null && chaveAtual !== calculo.chave
  const invalido = desatualizado && invalidoEm === chaveAtual
  // Antes do primeiro cálculo, o erro fica até o próximo clique; depois, só enquanto o formulário não muda.
  const erroAtual = erro && (calculo === null || erro.chave === chaveAtual) ? erro : null
  const mensagemDeErro = erroAtual?.mensagem ?? null
  /** Falta o valor de uma série no mês: em vez da mensagem do servidor, o aviso diz se só não saiu ainda. */
  const avisoSerie = erroAtual?.serie ?? null

  /** @param manual pelo botão Calcular: leva até o resultado; o recálculo automático deixa a tela onde está */
  async function executar(manual: boolean) {
    emCurso.current?.abort()
    const controle = new AbortController()
    emCurso.current = controle
    const { pedido, chave, falha } = atual
    // Uma nova tentativa tira o erro anterior da tela, e a faixa passa a dizer que está atualizando.
    setErro(null)
    setCarregando(true)
    try {
      if (!pedido) throw new Error(falha ?? 'Há campos a corrigir no formulário.')
      const resultado = await calcular({ ...pedido, processo: paraProcesso(processo) }, controle.signal)
      if (controle.signal.aborted) return
      setInvalidoEm(null)
      // O recálculo automático também fecha o resumo: com o cálculo feito, não sobrou o que corrigir.
      setResumo(null)
      setCalculo((anterior) => ({
        numero: manual || !anterior ? (anterior?.numero ?? 0) + 1 : anterior.numero,
        pedido,
        chave,
        resultado,
      }))
    } catch (e) {
      if (controle.signal.aborted) return
      // O demonstrativo anterior fica, marcado como desatualizado, em vez de sumir com o erro.
      const serie = e instanceof ErroDaApi ? lerSerieIndisponivel(e.problema) : null
      setErro({
        chave,
        mensagem: e instanceof Error ? e.message : String(e),
        serie: serie && pedido ? avisoDeSerie(serie, pedido.dataBase) : null,
      })
    } finally {
      if (emCurso.current === controle) {
        emCurso.current = null
        setCarregando(false)
      }
    }
  }

  const recalcular = useEffectEvent(() => {
    if (!chaveAtual || !formularioValido(formulario.current)) {
      emCurso.current?.abort()
      setInvalidoEm(chaveAtual)
      return
    }
    void executar(false)
  })

  function cancelarEspera() {
    clearTimeout(espera.current)
    agendadaPara.current = null
  }

  // Depois do primeiro cálculo, cada edição recalcula sozinha, assim que o formulário fica válido.
  useEffect(() => {
    if (chaveCalculada === null) return
    if (chaveAtual === chaveCalculada) {
      cancelarEspera()
      // Voltou ao que já está na tela: o cálculo em curso, de um valor intermediário, ficou velho.
      emCurso.current?.abort()
      return
    }
    if (buscandoRegime) {
      cancelarEspera()
      return
    }
    // Uma resposta que chega durante a espera muda o demonstrativo, não o formulário: a espera segue.
    if (agendadaPara.current === chaveAtual) return
    clearTimeout(espera.current)
    agendadaPara.current = chaveAtual
    espera.current = setTimeout(() => {
      agendadaPara.current = null
      recalcular()
    }, ESPERA_RECALCULO_MS)
  }, [chaveAtual, chaveCalculada, buscandoRegime])

  useEffect(() => () => clearTimeout(espera.current), [])

  const [apple] = useState(() => ehApple(navigator.platform))
  const atalho = rotuloDoAtalho(apple)
  // Ctrl+Enter calcula de qualquer ponto do cálculo ativo, como o botão: o requestSubmit valida o
  // formulário antes. Com uma janela modal ou tela de gestão aberta, o atalho não dispara.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (!ehAtalhoDeCalcular(evento, apple) || visualizacao !== 'calculo' || document.querySelector('dialog[open]')) {
        return
      }
      evento.preventDefault()
      formulario.current?.requestSubmit()
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [apple, visualizacao])

  /**
   * O formulário tem `noValidate`: em vez do balão do navegador, um erro por vez, cada campo mostra
   * a `MensagemErro`, e com dois ou mais o resumo lista todos e recebe o foco.
   */
  function enviar(evento: FormEvent) {
    evento.preventDefault()
    cancelarEspera()
    setCalcularAoChegar(false)
    setTentativas((n) => n + 1)
    const form = formulario.current
    // O checkValidity dispara o `invalid`, que abre as seções fechadas onde há campo a corrigir.
    if (form && !form.checkValidity()) {
      const erros = errosDoFormulario(form)
      if (erros.length > 1) {
        setResumo((anterior) => ({ erros, vez: (anterior?.vez ?? 0) + 1 }))
        setFocar(null)
      } else {
        setResumo(null)
        const campo = erros[0]?.controle
        if (campo?.closest('[data-campo]')) {
          // O `Campo` o foca quando a mensagem estiver à vista, para o leitor de tela lê-la junto.
          setFocar(campo)
        } else {
          // Fora de um `Campo` (a caixa de colagem), a mensagem sai na própria renderização do
          // clique, que o React aplica antes do timeout.
          setTimeout(() => (campo ?? form).focus())
        }
      }
      return
    }
    setResumo(null)
    if (buscandoRegime) {
      setCalcularAoChegar(true)
      return
    }
    void executar(true)
  }

  // Terminada a busca do regime, o Calcular que esperava por ela envia o formulário de novo, para
  // validar também as regras que chegaram. O `enviar` desliga a espera.
  useEffect(() => {
    if (calcularAoChegar && !buscandoRegime) formulario.current?.requestSubmit()
  }, [calcularAoChegar, buscandoRegime])

  // Corrigido de volta ao caso do demonstrativo na tela, o formulário não recalcula, e nada fecharia
  // o resumo: ele some porque não há mais o que corrigir.
  const resumoAberto = calculo !== null && !desatualizado ? null : resumo
  const vezDoResumo = resumo?.vez
  useEffect(() => {
    if (vezDoResumo) resumoRef.current?.focus()
  }, [vezDoResumo])

  /** Depois de uma falha, o formulário não muda sozinho, e nada chamaria outro recálculo. */
  function tentarDeNovo() {
    cancelarEspera()
    void executar(false)
  }

  /**
   * Recua a data-base para a que não depende do índice que falta e calcula. O requestSubmit espera
   * o React aplicar a data nova: o clique é um evento discreto, que o React aplica antes do timeout.
   */
  function usarDataBase(novaData: string) {
    alterar('dataBase', novaData)
    setTimeout(() => formulario.current?.requestSubmit())
  }

  /** O botão que acompanha o erro, na faixa do demonstrativo ou abaixo do formulário. */
  const sugerida = avisoSerie?.dataBaseSugerida
  const acaoDoErro: AcaoDaSituacao | undefined = sugerida
    ? { rotulo: `Usar a data-base ${data(sugerida)}`, aoClicar: () => usarDataBase(sugerida) }
    : mensagemDeErro
      ? { rotulo: 'Tentar de novo', aoClicar: tentarDeNovo }
      : undefined

  /** Troca o formulário inteiro e o demonstrativo, sem deixar cálculo em curso nem erro do caso anterior. */
  function trocarCaso(r: Rascunho, novoCalculo: Calculo | null) {
    versaoDoFormulario.current++
    cancelarEspera()
    emCurso.current?.abort()
    emCurso.current = null
    setCarregando(false)
    setErro(null)
    setInvalidoEm(null)
    // O caso que entra começa do zero: os campos em branco de um formulário limpo não acusam nada.
    // Com um demonstrativo na tela (um cálculo salvo aberto, um Desfazer), o caso já foi calculado e
    // se recalcula a cada edição: o campo que ficar inválido diz na hora o que corrigir.
    setTentativas(novoCalculo ? 1 : 0)
    setRodada((n) => n + 1)
    setResumo(null)
    setFocar(null)
    setRascunho(r)
    setProcessoAberto(temDadosProcesso(r.processo))
    setCalculo(novoCalculo)
    setFalhaTema1368(false)
    setCalcularAoChegar(false)
    // O caso desfeito pode ter sido limpo no meio da busca das regras: ela recomeça para ele.
    setBuscandoRegime(faltamRegras(r))
    if (faltamRegras(r)) void buscarRegras(r)
  }

  /** Sem confirmação: o "Desfazer" devolve o caso enquanto o formulário não for preenchido de novo. */
  function limpar() {
    setTroca({ motivo: 'limpar', rascunho, calculo, origem, depois: rascunhoVazio() })
    setRestauradoDe(null)
    setOrigem(null)
    trocarCaso(rascunhoVazio(), null)
    apagarRascunho(armazenamentoDoNavegador(), aba)
  }

  function desfazer() {
    if (!troca) return
    trocarCaso(troca.rascunho, troca.calculo)
    setOrigem(troca.origem)
    setTroca(null)
  }

  // O "Desfazer" só vale enquanto o caso que entrou segue intocado: depois, sobrescreveria o caso novo.
  const podeDesfazer =
    troca !== null && (troca.motivo === 'limpar' ? emBranco && calculo === null : rascunho === troca.depois)

  function buscarPadrao(): Promise<Regime | null> {
    regimePadrao.current ??= buscarRegimePadrao().catch(() => {
      // Sem o padrão, o cálculo salvo abre com as regras por extenso; a próxima abertura tenta de novo.
      regimePadrao.current = null
      return null
    })
    return regimePadrao.current
  }

  /** O regime do Tema 1368 de hoje, para reconhecê-lo num cálculo salvo; nulo se a busca falhou. */
  function buscarTema(): Promise<Regime | null> {
    regimeTema.current ??= buscarRegimeTema1368().catch(() => {
      regimeTema.current = null
      return null
    })
    return regimeTema.current
  }

  /**
   * Traz um cálculo salvo para o formulário, no lugar do caso que estava nele, com "Desfazer".
   * Abrir mostra o demonstrativo do snapshot; atualizar também, mas com a data-base avançada, e o
   * recálculo automático refaz o demonstrativo com as séries de hoje; duplicar traz só o formulário.
   *
   * @param sinal abortado quando a janela fecha antes da resposta: quem desistiu não perde o caso da tela
   * @throws Error se o cálculo não pôde ser buscado; a janela mostra a mensagem
   */
  async function escolherSalvo(acao: AcaoSalvo, resumo: ResumoCalculo, sinal: AbortSignal) {
    const [salvo, padrao, tema] = await Promise.all([reabrirCalculo(resumo.id, sinal), buscarPadrao(), buscarTema()])
    if (sinal.aborted) return
    // O formulário não muda com a janela aberta, mas o demonstrativo pode: um recálculo chega durante a espera.
    const calculo = calculoVigente.current
    const aberto = paraRascunho(salvo.calculo, padrao, tema)
    let novoCalculo: Calculo | null = null
    if (acao !== 'duplicar') {
      // O pedido sai do formulário, e não do servidor, para a chave bater com a do formulário aberto.
      const pedido = paraPedido(aberto)
      novoCalculo = {
        numero: (calculo?.numero ?? 0) + 1,
        pedido,
        chave: chaveDoPedido(pedido),
        resultado: salvo.demonstrativo,
        salvo: { id: salvo.id, processo: textoDoProcesso(aberto.processo) },
      }
    }
    const atualizacao = acao === 'atualizar' ? atualizarRascunho(aberto) : null
    const depois = atualizacao?.rascunho ?? aberto
    // Logo depois de um "Limpar", o caso a devolver é o que ele tirou da tela, e não o formulário em branco.
    const anterior =
      podeDesfazer && troca.motivo === 'limpar' ? troca : !emBranco || calculo ? { rascunho, calculo, origem } : null
    setTroca(anterior && { motivo: 'abrir', rascunho: anterior.rascunho, calculo: anterior.calculo, origem: anterior.origem, depois })
    setRestauradoDe(null)
    trocarCaso(depois, novoCalculo)
    setOrigem({
      modo: acao,
      id: salvo.id,
      titulo: salvo.titulo,
      criadoEm: new Date(salvo.criadoEm),
      regime: regimeSalvo(salvo.calculo, padrao),
      ultimaParcela: atualizacao?.ultimaParcela ?? null,
    })
    setVisualizacao('calculo')
  }

  /**
   * Salva o cálculo que está na tela. O servidor refaz o cálculo com as séries de hoje, as mesmas
   * do demonstrativo, e devolve o refeito com o snapshot, que passa a ser o da tela.
   *
   * @throws Error se não deu para salvar; a janela mostra a mensagem
   */
  async function salvar(titulo: string) {
    if (!calculo) return
    const enviado = calculo
    const salvo = await salvarCalculo(titulo, { ...enviado.pedido, processo: paraProcesso(processo) })
    const deste = { id: salvo.id, processo: textoDoProcesso(processo) }
    // Se o demonstrativo mudou durante o salvamento, o salvo é o anterior, e o da tela não é ele.
    setCalculo((atual) => (atual === enviado ? { ...atual, resultado: salvo.demonstrativo, salvo: deste } : atual))
    // Um regime antigo que veio de outro salvo continua antigo neste: o aviso segue com ele.
    setOrigem({ modo: 'salvo', id: salvo.id, titulo: salvo.titulo, criadoEm: new Date(salvo.criadoEm), regime: origem?.regime ?? 'padrao', ultimaParcela: null })
    setRestauradoDe(null)
    setSalvarAberta(false)
  }

  /**
   * O snapshot de um cálculo excluído não existe mais: se ele está na tela, seja porque estava
   * aberto, seja porque o Desfazer o devolveu, os números são refeitos com os índices de hoje, os
   * mesmos que o PDF e um novo Salvar vão usar. O cálculo refeito não tem mais `salvo`; se o
   * recálculo falhar, o pé diz que os números ainda são os do dia em que ele foi salvo.
   */
  const comSnapshotExcluido = calculo?.salvo !== undefined && excluidos.has(calculo.salvo.id)
  const refazerSemSnapshot = useEffectEvent(() => {
    // Com o formulário editado, o recálculo automático já vem; com um cálculo em curso, ele chega.
    if (!desatualizado && emCurso.current === null) void executar(false)
  })
  useEffect(() => {
    if (comSnapshotExcluido) refazerSemSnapshot()
  }, [comSnapshotExcluido, calculo])

  function excluiuSalvo(id: string) {
    setExcluidos((e) => new Set(e).add(id))
  }

  /**
   * O cálculo salvo na tela, se nada mudou desde que foi aberto ou salvo, nem o processo. Excluído,
   * ele deixa de ser salvo: o Salvar volta, e o PDF sai do formulário, sem pedir um id que não existe.
   */
  const idSalvo =
    calculo?.salvo &&
    !desatualizado &&
    !excluidos.has(calculo.salvo.id) &&
    calculo.salvo.processo === textoDoProcesso(processo)
      ? calculo.salvo.id
      : undefined

  const descricaoDaOrigem = (o: Origem) => {
    const nome = `“${titulos.get(o.id) ?? o.titulo}”, de ${dataHora(o.criadoEm)}`
    if (excluidos.has(o.id)) {
      if (o.modo === 'duplicar') return `Cópia do cálculo salvo ${nome}, que foi excluído.`
      return comSnapshotExcluido
        ? `Veio do cálculo salvo ${nome}, que foi excluído. Os números ainda são os do dia em que ele foi salvo; calcule de novo para usar os índices de hoje.`
        : `Veio do cálculo salvo ${nome}, que foi excluído: os números usam os índices de hoje. Salve para guardá-los.`
    }
    if (idSalvo) return `Cálculo salvo ${nome}, com os índices daquele dia.`
    if (o.modo === 'duplicar') return `Cópia do cálculo salvo ${nome}.`
    if (o.modo === 'atualizar') {
      const estendida = o.ultimaParcela
        ? ` A última parcela passou de ${mes(o.ultimaParcela.de)} para ${mes(o.ultimaParcela.para)}, com as que venceram desde então; se a pensão terminou antes, corrija a última parcela.`
        : ''
      return `Atualização do cálculo salvo ${nome}, com os índices de hoje.${estendida} Salve para guardá-la.`
    }
    return `Alterado a partir do cálculo salvo ${nome}: os números usam os índices de hoje. Salve para guardar esta versão.`
  }

  /**
   * Com os índices de hoje, as regras de um regime padrão antigo deixam de fora o que mudou depois
   * do salvamento. O formulário as mantém (é o regime do cálculo que foi aos autos), mas avisa.
   */
  const avisoDoRegime =
    origem && regimeProprio && !idSalvo
      ? origem.regime === 'padrao-anterior'
        ? 'O regime padrão do TJMG mudou desde que este cálculo foi salvo, e o formulário segue as regras daquela época como critérios do título. Confira o regime antes de levar estes números aos autos.'
        : origem.regime === 'desconhecido'
          ? 'Não foi possível buscar o regime padrão de hoje, e o formulário segue as regras salvas como critérios do título. Confira o regime antes de levar estes números aos autos.'
          : null
      : null

  const situacao = !desatualizado
    ? carregando
      ? 'atualizando'
      : 'atual'
    : invalido || mensagemDeErro
      ? 'desatualizado'
      : 'atualizando'

  const camposDaParcela = (p: ParcelaRequest, i: number) => (
    <fieldset key={i} className="parcela">
      <legend className="sr-only">Parcela {i + 1}</legend>
      <Campo rotulo="Descrição" seVazio="Descreva a parcela (ex.: despesa escolar de março).">
        <input required value={p.descricao} onChange={(e) => alterarParcela(i, 'descricao', e.target.value)} />
      </Campo>
      <Campo rotulo="Valor (R$)" seVazio="Informe o valor (ex.: 1.234,56).">
        <CampoDecimal casas={2} required value={p.valor} onValor={(v) => alterarParcela(i, 'valor', v)} />
      </Campo>
      <Campo rotulo="Início da correção">
        <input
          type="date"
          required
          value={p.inicioCorrecao}
          onChange={(e) => alterarParcela(i, 'inicioCorrecao', e.target.value)}
        />
      </Campo>
      <Campo rotulo="Início dos juros">
        <input type="date" value={p.inicioJuros ?? ''} onChange={(e) => alterarParcela(i, 'inicioJuros', e.target.value)} />
      </Campo>
      {(parcelas.length > 1 || comPensao) && (
        <button
          type="button"
          className="secundario"
          aria-label={`Remover a parcela ${p.descricao || i + 1}`}
          onClick={() => alterar('parcelas', parcelas.filter((_, j) => j !== i))}
        >
          Remover
        </button>
      )}
    </fieldset>
  )

  const resumoPensao = !comPensao
    ? 'Parcelas avulsas'
    : /^\d{4}-\d{2}$/.test(pensao.primeiroMes) && /^\d{4}-\d{2}$/.test(pensao.ultimoMes)
      ? `${mes(pensao.primeiroMes)} a ${mes(pensao.ultimoMes)}`
      : BASES[pensao.base]

  const resumoExecucao = [
    /^\d{4}-\d{2}-\d{2}$/.test(dataBase) ? `Até ${data(dataBase)}` : null,
    comPensao ? (separarRitos ? 'ritos separados' : 'débito único') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const resumoRegime = tema1368
    ? 'Tema 1368/STJ'
    : regimeProprio
      ? nomeRegime.trim() || 'Critérios do título'
      : 'Padrão TJMG'

  const resumoProcesso =
    processo.numero.trim() || processo.juizo.trim() || processo.exequente.trim() || processo.executado.trim()

  const resumoOutras =
    parcelas.length > 0 ? `${parcelas.length} ${parcelas.length === 1 ? 'parcela' : 'parcelas'}` : ''

  function novoCalculo() {
    setVisualizacao('calculo')
    if (!emBranco || calculo) limpar()
  }

  return (
    <div className={barraRecolhida ? 'app-shell recolhida' : 'app-shell'}>
      <aside className="barra-lateral" aria-label="Menu do aplicativo">
        <div className="topo-barra">
          <div className="marca">
            <span className="monograma" aria-hidden="true">
              D
            </span>
            <h1 className="marca-nome">Debeatur</h1>
          </div>
          <button
            type="button"
            className="botao-recolher"
            aria-expanded={!barraRecolhida}
            aria-label={barraRecolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            title={barraRecolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            onClick={alternarBarra}
          >
            <IconeBarraLateral />
          </button>
        </div>

        <button
          type="button"
          className="nav-item botao-novo-calculo"
          title={barraRecolhida ? 'Novo cálculo' : undefined}
          onClick={novoCalculo}
        >
          <IconeMais />
          <span className="nav-rotulo">Novo cálculo</span>
        </button>

        <nav className="nav-principal" aria-label="Navegação principal">
          <button
            type="button"
            className={visualizacao === 'calculo' ? 'nav-item ativo' : 'nav-item'}
            aria-current={visualizacao === 'calculo' ? 'page' : undefined}
            title={barraRecolhida ? 'Cálculo ativo' : undefined}
            onClick={() => setVisualizacao('calculo')}
          >
            <IconeCalculo />
            <span className="nav-rotulo">Cálculo ativo</span>
          </button>
          <button
            type="button"
            className={visualizacao === 'salvos' ? 'nav-item ativo' : 'nav-item'}
            aria-current={visualizacao === 'salvos' ? 'page' : undefined}
            title={barraRecolhida ? 'Cálculos salvos' : undefined}
            onClick={() => setVisualizacao('salvos')}
          >
            <IconeSalvos />
            <span className="nav-rotulo">Cálculos salvos</span>
          </button>
          {sessao?.papel === 'ADMIN' && (
            <button
              type="button"
              className={visualizacao === 'usuarios' ? 'nav-item ativo' : 'nav-item'}
              aria-current={visualizacao === 'usuarios' ? 'page' : undefined}
              title={barraRecolhida ? 'Usuários' : undefined}
              onClick={() => setVisualizacao('usuarios')}
            >
              <IconeUsuarios />
              <span className="nav-rotulo">Usuários</span>
            </button>
          )}
        </nav>

        <div className="rodape-barra">
          <button
            type="button"
            className="nav-item botao-tema"
            title={barraRecolhida ? (temaEscuro ? 'Tema claro' : 'Tema escuro') : undefined}
            onClick={trocarTema}
          >
            {temaEscuro ? <IconeSol /> : <IconeLua />}
            <span className="nav-rotulo">{temaEscuro ? 'Tema claro' : 'Tema escuro'}</span>
          </button>

          {sessao && (
            <div className="sessao-barra">
              <p className="sessao-email" id="sessao-email">
                {sessao.email}
              </p>
              <button
                type="button"
                className={saindo ? 'nav-item botao-sair esperando' : 'nav-item botao-sair'}
                aria-describedby="sessao-email"
                disabled={saindo}
                title={barraRecolhida ? 'Sair' : undefined}
                onClick={() => void sairDaSessao()}
              >
                <IconeSair />
                <span className="nav-rotulo">{saindo ? 'Saindo…' : 'Sair'}</span>
              </button>
            </div>
          )}

          {erroSair && (
            <p className="erro erro-sair" role="alert">
              {erroSair}
            </p>
          )}
        </div>
      </aside>

      <main className="area-principal">
        <div className="area-calculo" hidden={visualizacao !== 'calculo'}>
          <div className="coluna-parametros">
            <Validacao value={validacao}>
              <form ref={formulario} className="formulario-calculo" noValidate onSubmit={enviar}>
                {resumoAberto && <ResumoErros ref={resumoRef} erros={resumoAberto.erros} />}
                <section className="bloco" aria-labelledby="bloco-pensao">
                  <div className="bloco-cabecalho">
                    <h2 id="bloco-pensao">Pensão</h2>
                    <span className="bloco-resumo">{resumoPensao}</span>
                  </div>
                  <label className="checkbox">
                    <input type="checkbox" checked={comPensao} onChange={(e) => usarPensao(e.target.checked)} />
                    Pensão alimentícia mensal
                  </label>
                  {comPensao && <EditorPensao pensao={pensao} onPensao={(p) => alterar('pensao', p)} />}
                  {/* A região fica sempre na página, para o leitor de tela anunciar o aviso quando ele aparece. */}
                  <div role="status">
                    {avisoPrescricao && (
                      <p className="aviso aviso-prescricao">
                        <strong>{avisoPrescricao.fato}</strong> {avisoPrescricao.detalhe}
                      </p>
                    )}
                  </div>
                </section>

                {/* A data-base e o ajuizamento mudam o valor: ficam fora de "Processo", cujos campos são opcionais e só identificam o PDF e a planilha. */}
                <section className="bloco" aria-labelledby="bloco-execucao">
                  <div className="bloco-cabecalho">
                    <h2 id="bloco-execucao">Execução</h2>
                    {resumoExecucao && <span className="bloco-resumo">{resumoExecucao}</span>}
                  </div>
                  <div className="campos quatro">
                    <Campo rotulo="Data-base do cálculo">
                      <input
                        type="date"
                        required
                        aria-describedby="dica-data-base"
                        value={dataBase}
                        onChange={(e) => alterar('dataBase', e.target.value)}
                      />
                    </Campo>
                    {ritosAtivos && (
                      <Campo rotulo="Ajuizamento da execução">
                        <input
                          type="date"
                          required
                          value={pensao.ajuizamento}
                          onChange={(e) => alterar('pensao', { ...pensao, ajuizamento: e.target.value })}
                        />
                      </Campo>
                    )}
                  </div>
                  {/* O que fica de fora muda o valor, então fica à vista; só o porquê vai para o "Saiba mais". */}
                  <Dica
                    id="dica-data-base"
                    curta="O débito é atualizado até esta data: parada no fim do mês anterior, ela deixa de fora a correção e os juros do mês corrente."
                  >
                    Ela começa no fim do mês anterior porque o índice de {mesFechado} só sai por volta do dia 10. Depois
                    que ele sair, avance a data-base.
                  </Dica>

                  {comPensao && (
                    <>
                      <label className="checkbox">
                        <input
                          type="checkbox"
                          checked={separarRitos}
                          onChange={(e) => alterar('separarRitos', e.target.checked)}
                        />
                        Separar os ritos da prisão e da penhora (art. 528 do CPC)
                      </label>
                      {separarRitos ? (
                        <div className="opcoes-recuadas" role="radiogroup" aria-labelledby="pergunta-ritos">
                          <p id="pergunta-ritos" className="dica">
                            Quais parcelas vão para a prisão? As demais vão para a penhora.
                          </p>
                          <label className="checkbox">
                            <input
                              type="radio"
                              name="regraRitos"
                              checked={!ritosPelaLei}
                              onChange={() => alterar('ritosPelaLei', false)}
                            />
                            As três últimas do cálculo (DPMG)
                          </label>
                          <label className="checkbox">
                            <input
                              type="radio"
                              name="regraRitos"
                              checked={ritosPelaLei}
                              onChange={() => alterar('ritosPelaLei', true)}
                            />
                            As três até o ajuizamento e as que vencem depois dele (art. 528, §7º, do CPC)
                          </label>
                          <Dica curta="As duas regras coincidem quando o cálculo termina no ajuizamento.">
                            A planilha da DPMG põe na prisão os três últimos meses do cálculo. A lei e a Súmula 309 do
                            STJ põem as três parcelas anteriores ao ajuizamento e todas as que vencem no curso do
                            processo. Num cálculo atualizado depois do ajuizamento, a regra da DPMG manda para a penhora
                            parcelas que a lei põe na prisão.
                          </Dica>
                        </div>
                      ) : (
                        <p className="dica recuo">Sem a separação, todas as parcelas formam um débito só.</p>
                      )}
                    </>
                  )}

                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={aplicarArt523}
                      onChange={(e) => alterar('aplicarArt523', e.target.checked)}
                    />
                    {ritosAtivos
                      ? 'Multa e honorários do art. 523, §1º, do CPC (10% + 10%) sobre a penhora'
                      : 'Multa e honorários do art. 523, §1º, do CPC (10% + 10%)'}
                  </label>
                  {aplicarArt523 && (
                    <div className="opcoes-recuadas" role="radiogroup" aria-labelledby="pergunta-honorarios">
                      <p id="pergunta-honorarios" className="dica">
                        Sobre o que incidem os honorários?
                      </p>
                      <label className="checkbox">
                        <input
                          type="radio"
                          name="baseHonorarios"
                          checked={!honorariosSobreAMulta}
                          onChange={() => alterar('honorariosSobreAMulta', false)}
                        />
                        Sobre o débito, sem a multa (DPMG)
                      </label>
                      <label className="checkbox">
                        <input
                          type="radio"
                          name="baseHonorarios"
                          checked={honorariosSobreAMulta}
                          onChange={() => alterar('honorariosSobreAMulta', true)}
                        />
                        Sobre o débito com a multa (CADEJ)
                      </label>
                      <Dica curta="As fontes divergem; o padrão é o da planilha da Defensoria.">
                        A planilha da DPMG calcula multa e honorários, cada um, sobre o débito, como o STJ (REsp
                        1.757.033/DF). O CADEJ do TJMG, usado pelas contadorias, calcula os honorários sobre o débito já
                        acrescido da multa.
                      </Dica>
                    </div>
                  )}
                </section>

                <details
                  open
                  className="bloco bloco-colapsavel"
                  onInvalidCapture={(e) => {
                    e.currentTarget.open = true
                  }}
                >
                  <summary className="bloco-sumario">
                    <h2 id="bloco-regime">Correção e juros</h2>
                    <span className="bloco-sumario-meta">
                      <span className="bloco-resumo">{resumoRegime}</span>
                      <IconeChevron className="icone-chevron" />
                    </span>
                  </summary>
                  <div className="bloco-corpo">
                    <p id="pergunta-regime" className="dica">
                      O que o título fixou?
                    </p>
                    <div className="opcoes-regime" role="radiogroup" aria-labelledby="bloco-regime pergunta-regime">
                      <label className="checkbox">
                        <input
                          type="radio"
                          name="regime"
                          checked={!tema1368 && !regimeProprio}
                          onChange={() => usarCriterio('padrao')}
                        />
                        Regime padrão do TJMG (tabela da CGJ + 1% a.m.; desde a Lei 14.905/2024, IPCA + taxa legal)
                      </label>
                      <label className="checkbox">
                        <input type="radio" name="regime" checked={tema1368} onChange={() => usarCriterio('tema1368')} />
                        Título omisso ou “juros legais”: Tema 1368/STJ (SELIC até 07/2024; desde 08/2024, IPCA + taxa
                        legal)
                      </label>
                      <label className="checkbox">
                        <input
                          type="radio"
                          name="regime"
                          checked={!tema1368 && regimeProprio}
                          onChange={() => usarCriterio('titulo')}
                        />
                        Outros critérios fixados no título
                      </label>
                    </div>
                    {tema1368 && (
                      <Dica curta="SELIC de 01/2003 a 07/2024, sem outros juros; agosto/2024 inteiro já com IPCA + taxa legal, como no CADEJ do TJMG. Parcela anterior a 01/2003 vai em “Outros critérios fixados no título”.">
                        A SELIC engloba correção e juros (Tema 1368/STJ, REsp 2.199.164/PR) e vale desde o CC/2002, em
                        vigor em 11/01/2003. Antes disso, a taxa do art. 406 seguia o CC/1916, e os critérios vêm do
                        título.
                      </Dica>
                    )}
                    {tema1368 && falhaTema1368 && regimeTema1368 === null && (
                      <p className="aviso" role="alert">
                        <strong>O regime do Tema 1368 não carregou.</strong> Sem ele, o cálculo não sai; confira a
                        conexão e tente de novo.{' '}
                        <button type="button" className="secundario" onClick={buscarTemaDeNovo}>
                          Tentar de novo
                        </button>
                      </p>
                    )}
                    {!tema1368 && regimeProprio && (
                      <EditorRegime
                        nome={nomeRegime}
                        onNome={(n) => alterar('nomeRegime', n)}
                        regras={regras}
                        onRegras={(r) => alterar('regras', r)}
                      />
                    )}
                  </div>
                </details>

                <details
                  className="bloco bloco-colapsavel bloco-processo"
                  open={processoAberto}
                  onToggle={(e) => setProcessoAberto(e.currentTarget.open)}
                >
                  <summary className="bloco-sumario">
                    <h2 id="bloco-processo">Processo</h2>
                    <span className="badge-opcional">Opcional</span>
                    <span className="bloco-sumario-meta">
                      {resumoProcesso && <span className="bloco-resumo">{resumoProcesso}</span>}
                      <IconeChevron className="icone-chevron" />
                    </span>
                  </summary>
                  <div className="bloco-corpo">
                    <div className="campos quatro">
                      <label>
                        Número do processo
                        <input
                          maxLength={50}
                          placeholder="0000000-00.0000.8.13.0000"
                          value={processo.numero}
                          onChange={(e) => alterar('processo', { ...processo, numero: e.target.value })}
                        />
                      </label>
                      <label>
                        Juízo
                        <input
                          maxLength={200}
                          value={processo.juizo}
                          onChange={(e) => alterar('processo', { ...processo, juizo: e.target.value })}
                        />
                      </label>
                      <label>
                        Exequente
                        <input
                          maxLength={200}
                          value={processo.exequente}
                          onChange={(e) => alterar('processo', { ...processo, exequente: e.target.value })}
                        />
                      </label>
                      <label>
                        Executado
                        <input
                          maxLength={200}
                          value={processo.executado}
                          onChange={(e) => alterar('processo', { ...processo, executado: e.target.value })}
                        />
                      </label>
                    </div>
                    <p className="dica">Opcionais: só identificam o processo no cabeçalho do PDF e da planilha.</p>
                  </div>
                </details>

                {comPensao ? (
                  <details
                    className="bloco bloco-colapsavel"
                    open={outrasAbertas}
                    onToggle={(e) => alterar('outrasAbertas', e.currentTarget.open)}
                    // Fechado, o campo inválido não recebe foco e o navegador barra o envio sem mensagem;
                    // abre na hora, antes de o navegador procurar o campo para avisar.
                    onInvalidCapture={(e) => {
                      e.currentTarget.open = true
                    }}
                  >
                    <summary className="bloco-sumario">
                      <h2>Outras parcelas{parcelas.length > 0 && ` (${parcelas.length})`}</h2>
                      {parcelas.length === 0 && <span className="badge-opcional">Opcional</span>}
                      <span className="bloco-sumario-meta">
                        {resumoOutras && <span className="bloco-resumo">{resumoOutras}</span>}
                        <IconeChevron className="icone-chevron" />
                      </span>
                    </summary>
                    <div className="bloco-corpo">
                      <p className="dica">
                        Valores fora da pensão, como despesas extraordinárias, com a própria data de correção e de
                        juros.
                      </p>
                      {parcelas.map(camposDaParcela)}
                      <button type="button" className="secundario" onClick={adicionarParcela}>
                        Adicionar parcela
                      </button>
                    </div>
                  </details>
                ) : (
                  <section className="bloco" aria-labelledby="bloco-parcelas">
                    <div className="bloco-cabecalho">
                      <h2 id="bloco-parcelas">Parcelas</h2>
                      {resumoOutras && <span className="bloco-resumo">{resumoOutras}</span>}
                    </div>
                    {parcelas.map(camposDaParcela)}
                    <button type="button" className="secundario" onClick={adicionarParcela}>
                      Adicionar parcela
                    </button>
                  </section>
                )}

                <div ref={pe} className="enviar">
                  <div className="botoes">
                    {/* Depois do primeiro cálculo, o andamento aparece no demonstrativo, e o botão não pisca a cada edição. */}
                    <button
                      type="submit"
                      className="esperando"
                      disabled={(carregando || calcularAoChegar) && !calculo}
                      aria-keyshortcuts={atalho.aria}
                    >
                      {(carregando || calcularAoChegar) && !calculo ? 'Calculando…' : 'Calcular'}
                    </button>
                    <button type="button" className="secundario" onClick={limpar} disabled={emBranco && !calculo}>
                      Limpar
                    </button>
                    {/* O leitor de tela já anuncia o atalho pelo aria-keyshortcuts do Calcular. */}
                    <span className="atalho" aria-hidden="true">
                      <kbd>{atalho.tela}</kbd> calcula de qualquer campo
                    </span>
                  </div>
                  <p className="aviso" role="status">
                    {avisoDoRegime}
                  </p>
                  {/* Só o que muda vai no status; o texto fixo abaixo seria relido a cada troca. */}
                  <p className="dica rascunho" role="status">
                    {podeDesfazer && troca.motivo === 'limpar' ? (
                      <>
                        Formulário limpo.{' '}
                        <button type="button" className="secundario" onClick={desfazer}>
                          Desfazer
                        </button>
                      </>
                    ) : (
                      !emBranco && (
                        <>
                          {origem && `${descricaoDaOrigem(origem)} `}
                          {podeDesfazer && (
                            <>
                              <button type="button" className="secundario" onClick={desfazer}>
                                Desfazer
                              </button>{' '}
                            </>
                          )}
                          {restauradoDe && `Caso restaurado do rascunho de ${dataHora(restauradoDe)}.`}
                        </>
                      )
                    )}
                  </p>
                  {/* Uma frase à vista, para o pé fixo não tomar a coluna em tela de notebook; o resto, no "Saiba mais". */}
                  {(calculo || !emBranco) && (
                    <Dica
                      curta={
                        calculo
                          ? 'O demonstrativo se atualiza a cada alteração, e o formulário fica guardado neste navegador.'
                          : 'O formulário fica guardado neste navegador.'
                      }
                    >
                      Em computador compartilhado, use Limpar ao terminar. O Limpar não apaga os cálculos salvos, que
                      ficam no servidor até serem excluídos na lista de Cálculos salvos.
                    </Dica>
                  )}
                </div>
              </form>
            </Validacao>
          </div>

          <header
            ref={definirTopbar}
            className={calculo ? 'topbar-workspace' : 'topbar-workspace topbar-vazio'}
          >
            {!calculo && (
              <div className="cabecalho-resultado cabecalho-vazio">
                <div className="cabecalho-titulo">
                  <p className="cabecalho-meta">
                    <span>{comPensao ? 'Alimentos · Art. 524 do CPC' : 'Cumprimento de sentença · Art. 524 do CPC'}</span>
                    <span className="meta-separador" aria-hidden="true">
                      ·
                    </span>
                    <span className="selo-segredo">Segredo de justiça (art. 189, II, do CPC)</span>
                  </p>
                  <p className="topbar-titulo-vazio">Novo cálculo</p>
                </div>
              </div>
            )}
          </header>

          <div className="resultado">
            {/*
              Com demonstrativo desatualizado, o erro vai na faixa dele, que acompanha a rolagem. Se o
              formulário ainda bate com o demonstrativo, os números valem, e o erro fica aqui.
            */}
            {mensagemDeErro && !desatualizado && (
              <p className={avisoSerie?.recente ? 'erro pendente' : 'erro'} role="alert">
                {avisoSerie ? (
                  <>
                    <strong>{avisoSerie.fato}</strong> {avisoSerie.detalhe}
                    {sugerida && (
                      <>
                        {' '}
                        <button type="button" className="secundario" onClick={() => usarDataBase(sugerida)}>
                          Usar a data-base {data(sugerida)}
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  mensagemDeErro
                )}
              </p>
            )}

            {!calculo && (
              <div className="resultado-vazio">
                <div className="resultado-vazio-cartao">
                  <p className="resultado-vazio-titulo">Demonstrativo de cálculo</p>
                  <p className="resultado-vazio-texto">
                    O demonstrativo aparece aqui depois do primeiro cálculo e acompanha cada alteração no formulário.
                  </p>
                </div>
              </div>
            )}

            {calculo && (
              <Demonstrativo
                key={calculo.numero}
                pedido={calculo.pedido}
                resultado={calculo.resultado}
                processo={paraProcesso(processo)}
                situacao={situacao}
                motivo={
                  invalido
                    ? 'Há campos a corrigir no formulário. Os valores abaixo são do cálculo anterior.'
                    : avisoSerie
                      ? `${avisoSerie.fato} ${avisoSerie.detalhe} Os valores abaixo são do cálculo anterior.`
                      : mensagemDeErro
                        ? `O cálculo com os dados atuais falhou: ${mensagemDeErro.replace(/\.$/, '')}. Os valores abaixo são do cálculo anterior.`
                        : null
                }
                acao={invalido ? undefined : acaoDoErro}
                idSalvo={idSalvo}
                aoSalvar={() => setSalvarAberta(true)}
                aoSalvoSumir={excluiuSalvo}
                alvoCabecalho={slotTopbar}
              />
            )}
          </div>
        </div>

        {sessao?.papel === 'ADMIN' && (
          <JanelaUsuarios aberta={visualizacao === 'usuarios'} aoFechar={() => setVisualizacao('calculo')} />
        )}
        <ListaCalculosSalvos
          aberta={visualizacao === 'salvos'}
          aoFechar={() => setVisualizacao('calculo')}
          aoEscolher={escolherSalvo}
          aoRenomear={(r) => setTitulos((t) => new Map(t).set(r.id, r.titulo))}
          aoExcluir={excluiuSalvo}
        />
        {calculo && (
          <SalvarCalculo
            aberta={salvarAberta}
            sugestao={tituloPadrao({ dataBase: calculo.pedido.dataBase, processo: paraProcesso(processo) })}
            aoFechar={() => setSalvarAberta(false)}
            aoSalvar={salvar}
          />
        )}
      </main>
    </div>
  )
}

export default App
