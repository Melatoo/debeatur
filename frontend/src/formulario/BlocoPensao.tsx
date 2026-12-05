import { EditorPensao } from '../EditorPensao'
import { mes } from '../formato'
import { BASES, type PensaoEditavel } from '../pensao'

interface Props {
  comPensao: boolean
  pensao: PensaoEditavel
  aoUsarPensao: (ativa: boolean) => void
  aoPensao: (pensao: PensaoEditavel) => void
  avisoPrescricao: { fato: string; detalhe: string } | null
}

export function BlocoPensao({ comPensao, pensao, aoUsarPensao, aoPensao, avisoPrescricao }: Props) {
  const resumo = !comPensao
    ? 'Parcelas avulsas'
    : /^\d{4}-\d{2}$/.test(pensao.primeiroMes) && /^\d{4}-\d{2}$/.test(pensao.ultimoMes)
      ? `${mes(pensao.primeiroMes)} a ${mes(pensao.ultimoMes)}`
      : BASES[pensao.base]

  return (
    <section className="bloco" aria-labelledby="bloco-pensao">
      <div className="bloco-cabecalho">
        <h2 id="bloco-pensao">Pensão</h2>
        <span className="bloco-resumo">{resumo}</span>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={comPensao} onChange={(e) => aoUsarPensao(e.target.checked)} />
        Pensão alimentícia mensal
      </label>
      {comPensao && <EditorPensao pensao={pensao} onPensao={aoPensao} />}
      {/* A região fica sempre na página, para o leitor de tela anunciar o aviso quando ele aparece. */}
      <div role="status">
        {avisoPrescricao && (
          <p className="aviso aviso-prescricao">
            <strong>{avisoPrescricao.fato}</strong> {avisoPrescricao.detalhe}
          </p>
        )}
      </div>
    </section>
  )
}
