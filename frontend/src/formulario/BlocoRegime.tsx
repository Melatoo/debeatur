import { Dica } from '../Dica'
import { EditorRegime } from '../EditorRegime'
import { IconeChevron } from '../Icones'
import type { Rascunho } from '../rascunho'
import { alterarCampo, type MudarRascunho } from './mudarRascunho'

export type Criterio = 'padrao' | 'tema1368' | 'titulo'

interface Props {
  rascunho: Rascunho
  mudar: MudarRascunho
  /** Troca o critério; quem chama busca no servidor o regime que faltar. */
  aoCriterio: (criterio: Criterio) => void
  /** A busca do regime do Tema 1368 falhou, e o aviso oferece tentar de novo. */
  falhaTema1368: boolean
  aoBuscarTemaDeNovo: () => void
}

/** "Correção e juros": o regime padrão do TJMG, o do Tema 1368 ou os critérios fixados no título. */
export function BlocoRegime({ rascunho, mudar, aoCriterio, falhaTema1368, aoBuscarTemaDeNovo }: Props) {
  const { tema1368, regimeProprio, nomeRegime, regras, regimeTema1368 } = rascunho
  const alterar = alterarCampo(mudar)

  const resumo = tema1368 ? 'Tema 1368/STJ' : regimeProprio ? nomeRegime.trim() || 'Critérios do título' : 'Padrão TJMG'

  return (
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
          <span className="bloco-resumo">{resumo}</span>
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
              onChange={() => aoCriterio('padrao')}
            />
            Regime padrão do TJMG (tabela da CGJ + 1% a.m.; desde a Lei 14.905/2024, IPCA + taxa legal)
          </label>
          <label className="checkbox">
            <input type="radio" name="regime" checked={tema1368} onChange={() => aoCriterio('tema1368')} />
            Título omisso ou “juros legais”: Tema 1368/STJ (SELIC até 07/2024; desde 08/2024, IPCA + taxa legal)
          </label>
          <label className="checkbox">
            <input
              type="radio"
              name="regime"
              checked={!tema1368 && regimeProprio}
              onChange={() => aoCriterio('titulo')}
            />
            Outros critérios fixados no título
          </label>
        </div>
        {tema1368 && (
          <Dica curta="SELIC de 01/2003 a 07/2024, sem outros juros; agosto/2024 inteiro já com IPCA + taxa legal, como no CADEJ do TJMG. Parcela anterior a 01/2003 vai em “Outros critérios fixados no título”.">
            A SELIC engloba correção e juros (Tema 1368/STJ, REsp 2.199.164/PR) e vale desde o CC/2002, em vigor em
            11/01/2003. Antes disso, a taxa do art. 406 seguia o CC/1916, e os critérios vêm do título.
          </Dica>
        )}
        {tema1368 && falhaTema1368 && regimeTema1368 === null && (
          <p className="aviso" role="alert">
            <strong>O regime do Tema 1368 não carregou.</strong> Sem ele, o cálculo não sai; confira a conexão e tente
            de novo.{' '}
            <button type="button" className="secundario" onClick={aoBuscarTemaDeNovo}>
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
  )
}
