import { data } from './formato'
import type { AvisoDeSerie } from './serieIndisponivel'

/** O cabeçalho da área do resultado antes do primeiro cálculo; depois, o `Demonstrativo` ocupa o lugar. */
export function CabecalhoVazio({ comPensao }: { comPensao: boolean }) {
  return (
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
  )
}

/** O lugar do demonstrativo antes do primeiro cálculo. */
export function ResultadoVazio() {
  return (
    <div className="resultado-vazio">
      <div className="resultado-vazio-cartao">
        <p className="resultado-vazio-titulo">Demonstrativo de cálculo</p>
        <p className="resultado-vazio-texto">
          O demonstrativo aparece aqui depois do primeiro cálculo e acompanha cada alteração no formulário.
        </p>
      </div>
    </div>
  )
}

interface PropsErro {
  mensagem: string
  /** Falta o valor de uma série no mês: o aviso diz se só não saiu ainda, em vez da mensagem do servidor. */
  serie: AvisoDeSerie | null
  aoUsarDataBase: (data: string) => void
}

/**
 * O erro do cálculo quando o formulário ainda bate com o demonstrativo na tela, cujos números valem.
 * Com o demonstrativo desatualizado, o erro vai na faixa dele.
 */
export function ErroDoCalculo({ mensagem, serie, aoUsarDataBase }: PropsErro) {
  const sugerida = serie?.dataBaseSugerida
  return (
    <p className={serie?.recente ? 'erro pendente' : 'erro'} role="alert">
      {serie ? (
        <>
          <strong>{serie.fato}</strong> {serie.detalhe}
          {sugerida && (
            <>
              {' '}
              <button type="button" className="secundario" onClick={() => aoUsarDataBase(sugerida)}>
                Usar a data-base {data(sugerida)}
              </button>
            </>
          )}
        </>
      ) : (
        mensagem
      )}
    </p>
  )
}
