import type { ParcelaRequest } from '../api'
import { Campo } from '../Campo'
import { CampoDecimal } from '../CampoDecimal'
import { parcelaVazia } from '../caso'
import { IconeChevron } from '../Icones'
import type { Rascunho } from '../rascunho'
import { alterarCampo, type MudarRascunho } from './mudarRascunho'

interface Props {
  rascunho: Rascunho
  mudar: MudarRascunho
}

/**
 * As parcelas avulsas: sem a pensão, são o cálculo inteiro; com ela, "Outras parcelas", opcionais,
 * num bloco que se fecha.
 */
export function BlocoParcelas({ rascunho, mudar }: Props) {
  const { comPensao, parcelas, outrasAbertas } = rascunho
  const alterar = alterarCampo(mudar)

  const alterarParcela = (indice: number, campo: keyof ParcelaRequest, valor: string) =>
    mudar((r) => ({ ...r, parcelas: r.parcelas.map((p, i) => (i === indice ? { ...p, [campo]: valor } : p)) }))

  function adicionarParcela() {
    mudar((r) => ({ ...r, parcelas: [...r.parcelas, parcelaVazia()], outrasAbertas: true }))
  }

  const resumo = parcelas.length > 0 ? `${parcelas.length} ${parcelas.length === 1 ? 'parcela' : 'parcelas'}` : ''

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

  if (!comPensao) {
    return (
      <section className="bloco" aria-labelledby="bloco-parcelas">
        <div className="bloco-cabecalho">
          <h2 id="bloco-parcelas">Parcelas</h2>
          {resumo && <span className="bloco-resumo">{resumo}</span>}
        </div>
        {parcelas.map(camposDaParcela)}
        <button type="button" className="secundario" onClick={adicionarParcela}>
          Adicionar parcela
        </button>
      </section>
    )
  }

  return (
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
          {resumo && <span className="bloco-resumo">{resumo}</span>}
          <IconeChevron className="icone-chevron" />
        </span>
      </summary>
      <div className="bloco-corpo">
        <p className="dica">
          Valores fora da pensão, como despesas extraordinárias, com a própria data de correção e de juros.
        </p>
        {parcelas.map(camposDaParcela)}
        <button type="button" className="secundario" onClick={adicionarParcela}>
          Adicionar parcela
        </button>
      </div>
    </details>
  )
}
