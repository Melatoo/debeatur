import type { Ref } from 'react'
import { Dica } from '../Dica'
import { dataHora } from '../formato'

interface Props {
  ref: Ref<HTMLDivElement>
  /** O primeiro cálculo está a caminho: depois dele, o andamento aparece no demonstrativo. */
  calculando: boolean
  atalho: { tela: string; aria: string }
  aoLimpar: () => void
  limparDesabilitado: boolean
  avisoDoRegime: string | null
  /** O "Limpar" acabou de esvaziar o formulário, e o "Desfazer" ainda o devolve. */
  limpo: boolean
  /** Há um caso para o "Desfazer" devolver (o que foi limpo ou o que estava antes de abrir um salvo). */
  podeDesfazer: boolean
  aoDesfazer: () => void
  emBranco: boolean
  /** De onde veio o caso, se veio de um cálculo salvo. */
  textoDaOrigem: string | null
  restauradoDe: Date | null
  comCalculo: boolean
}

/** O pé fixo do formulário: Calcular, Limpar e o que se sabe do caso que está na tela. */
export function PeDoFormulario({
  ref,
  calculando,
  atalho,
  aoLimpar,
  limparDesabilitado,
  avisoDoRegime,
  limpo,
  podeDesfazer,
  aoDesfazer,
  emBranco,
  textoDaOrigem,
  restauradoDe,
  comCalculo,
}: Props) {
  return (
    <div ref={ref} className="enviar">
      <div className="botoes">
        {/* Depois do primeiro cálculo, o andamento aparece no demonstrativo, e o botão não pisca a cada edição. */}
        <button type="submit" className="esperando" disabled={calculando} aria-keyshortcuts={atalho.aria}>
          {calculando ? 'Calculando…' : 'Calcular'}
        </button>
        <button type="button" className="secundario" onClick={aoLimpar} disabled={limparDesabilitado}>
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
        {limpo ? (
          <>
            Formulário limpo.{' '}
            <button type="button" className="secundario" onClick={aoDesfazer}>
              Desfazer
            </button>
          </>
        ) : (
          !emBranco && (
            <>
              {textoDaOrigem && `${textoDaOrigem} `}
              {podeDesfazer && (
                <>
                  <button type="button" className="secundario" onClick={aoDesfazer}>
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
      {(comCalculo || !emBranco) && (
        <Dica
          curta={
            comCalculo
              ? 'O demonstrativo se atualiza a cada alteração, e o formulário fica guardado neste navegador.'
              : 'O formulário fica guardado neste navegador.'
          }
        >
          Em computador compartilhado, use Limpar ao terminar. O Limpar não apaga os cálculos salvos, que ficam no
          servidor até serem excluídos na lista de Cálculos salvos.
        </Dica>
      )}
    </div>
  )
}
