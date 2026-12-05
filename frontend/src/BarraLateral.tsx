import { useEffect, useState, type ReactNode } from 'react'
import { armazenamentoDoNavegador } from './armazenamento'
import { useSessao } from './sessao'
import { alternarTema, aplicarTema, lerTema, salvarTema, temaEfetivo, type PreferenciaTema } from './tema'
import {
  IconeBarraLateral,
  IconeCalculo,
  IconeLua,
  IconeMais,
  IconeSair,
  IconeSalvos,
  IconeSol,
  IconeUsuarios,
} from './Icones'

export type Visualizacao = 'calculo' | 'salvos' | 'usuarios'

interface Props {
  recolhida: boolean
  aoAlternar: () => void
  visualizacao: Visualizacao
  aoNavegar: (visualizacao: Visualizacao) => void
  aoNovoCalculo: () => void
}

/** A marca, a navegação entre as telas, o tema e a sessão. */
export function BarraLateral({ recolhida, aoAlternar, visualizacao, aoNavegar, aoNovoCalculo }: Props) {
  const sessao = useSessao()
  const [saindo, setSaindo] = useState(false)
  const [erroSair, setErroSair] = useState<string | null>(null)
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

  const itemDeNavegacao = (destino: Visualizacao, rotulo: string, icone: ReactNode) => (
    <button
      type="button"
      className={visualizacao === destino ? 'nav-item ativo' : 'nav-item'}
      aria-current={visualizacao === destino ? 'page' : undefined}
      title={recolhida ? rotulo : undefined}
      onClick={() => aoNavegar(destino)}
    >
      {icone}
      <span className="nav-rotulo">{rotulo}</span>
    </button>
  )

  return (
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
          aria-expanded={!recolhida}
          aria-label={recolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          title={recolhida ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          onClick={aoAlternar}
        >
          <IconeBarraLateral />
        </button>
      </div>

      <button
        type="button"
        className="nav-item botao-novo-calculo"
        title={recolhida ? 'Novo cálculo' : undefined}
        onClick={aoNovoCalculo}
      >
        <IconeMais />
        <span className="nav-rotulo">Novo cálculo</span>
      </button>

      <nav className="nav-principal" aria-label="Navegação principal">
        {itemDeNavegacao('calculo', 'Cálculo ativo', <IconeCalculo />)}
        {itemDeNavegacao('salvos', 'Cálculos salvos', <IconeSalvos />)}
        {sessao?.papel === 'ADMIN' && itemDeNavegacao('usuarios', 'Usuários', <IconeUsuarios />)}
      </nav>

      <div className="rodape-barra">
        <button
          type="button"
          className="nav-item botao-tema"
          title={recolhida ? (temaEscuro ? 'Tema claro' : 'Tema escuro') : undefined}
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
              title={recolhida ? 'Sair' : undefined}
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
  )
}
