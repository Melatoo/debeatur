import type { ProcessoRequest } from '../api'
import { IconeChevron } from '../Icones'

interface Props {
  processo: ProcessoRequest
  aoProcesso: (processo: ProcessoRequest) => void
  aberto: boolean
  aoAbrir: (aberto: boolean) => void
}

/** Os campos que só identificam o processo no PDF e na planilha; não mudam o cálculo. */
export function BlocoProcesso({ processo, aoProcesso, aberto, aoAbrir }: Props) {
  const resumo =
    processo.numero.trim() || processo.juizo.trim() || processo.exequente.trim() || processo.executado.trim()

  return (
    <details
      className="bloco bloco-colapsavel bloco-processo"
      open={aberto}
      onToggle={(e) => aoAbrir(e.currentTarget.open)}
    >
      <summary className="bloco-sumario">
        <h2 id="bloco-processo">Processo</h2>
        <span className="badge-opcional">Opcional</span>
        <span className="bloco-sumario-meta">
          {resumo && <span className="bloco-resumo">{resumo}</span>}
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
              onChange={(e) => aoProcesso({ ...processo, numero: e.target.value })}
            />
          </label>
          <label>
            Juízo
            <input
              maxLength={200}
              value={processo.juizo}
              onChange={(e) => aoProcesso({ ...processo, juizo: e.target.value })}
            />
          </label>
          <label>
            Exequente
            <input
              maxLength={200}
              value={processo.exequente}
              onChange={(e) => aoProcesso({ ...processo, exequente: e.target.value })}
            />
          </label>
          <label>
            Executado
            <input
              maxLength={200}
              value={processo.executado}
              onChange={(e) => aoProcesso({ ...processo, executado: e.target.value })}
            />
          </label>
        </div>
        <p className="dica">Opcionais: só identificam o processo no cabeçalho do PDF e da planilha.</p>
      </div>
    </details>
  )
}
