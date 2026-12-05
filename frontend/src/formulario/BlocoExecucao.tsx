import { Campo } from '../Campo'
import { Dica } from '../Dica'
import { data } from '../formato'
import type { Rascunho } from '../rascunho'
import { alterarCampo, type MudarRascunho } from './mudarRascunho'

interface Props {
  rascunho: Rascunho
  mudar: MudarRascunho
  /** O mês cujo índice ainda não saiu, para a dica da data-base. */
  mesFechado: string
}

/**
 * A data-base, os ritos e o art. 523. A data-base e o ajuizamento mudam o valor: ficam aqui, e não em
 * "Processo", cujos campos são opcionais e só identificam o PDF e a planilha.
 */
export function BlocoExecucao({ rascunho, mudar, mesFechado }: Props) {
  const { dataBase, comPensao, separarRitos, ritosPelaLei, aplicarArt523, honorariosSobreAMulta, pensao } = rascunho
  const alterar = alterarCampo(mudar)
  const ritosAtivos = comPensao && separarRitos

  const resumo = [
    /^\d{4}-\d{2}-\d{2}$/.test(dataBase) ? `Até ${data(dataBase)}` : null,
    comPensao ? (separarRitos ? 'ritos separados' : 'débito único') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section className="bloco" aria-labelledby="bloco-execucao">
      <div className="bloco-cabecalho">
        <h2 id="bloco-execucao">Execução</h2>
        {resumo && <span className="bloco-resumo">{resumo}</span>}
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
        Ela começa no fim do mês anterior porque o índice de {mesFechado} só sai por volta do dia 10. Depois que ele
        sair, avance a data-base.
      </Dica>

      {comPensao && (
        <>
          <label className="checkbox">
            <input type="checkbox" checked={separarRitos} onChange={(e) => alterar('separarRitos', e.target.checked)} />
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
                A planilha da DPMG põe na prisão os três últimos meses do cálculo. A lei e a Súmula 309 do STJ põem as
                três parcelas anteriores ao ajuizamento e todas as que vencem no curso do processo. Num cálculo
                atualizado depois do ajuizamento, a regra da DPMG manda para a penhora parcelas que a lei põe na prisão.
              </Dica>
            </div>
          ) : (
            <p className="dica recuo">Sem a separação, todas as parcelas formam um débito só.</p>
          )}
        </>
      )}

      <label className="checkbox">
        <input type="checkbox" checked={aplicarArt523} onChange={(e) => alterar('aplicarArt523', e.target.checked)} />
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
            A planilha da DPMG calcula multa e honorários, cada um, sobre o débito, como o STJ (REsp 1.757.033/DF). O
            CADEJ do TJMG, usado pelas contadorias, calcula os honorários sobre o débito já acrescido da multa.
          </Dica>
        </div>
      )}
    </section>
  )
}
