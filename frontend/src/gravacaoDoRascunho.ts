import { useEffect, useRef } from 'react'
import { armazenamentoDoNavegador } from './armazenamento'
import { ESPERA_RASCUNHO_MS, apagarRascunho, salvarRascunho, type Rascunho } from './rascunho'

/**
 * Leva cada edição do formulário para o navegador, depois de uma pausa na digitação; o formulário
 * em branco apaga o que havia. Sair da página grava na hora o que estava esperando a pausa.
 *
 * @param inicial o rascunho lido na carga: abrir a página sem mexer em nada não regrava, nem muda a hora dele
 */
export function useGravacaoDoRascunho(rascunho: Rascunho, emBranco: boolean, aba: string, inicial: Rascunho) {
  /** O que está no navegador agora. */
  const ultimoSalvo = useRef(JSON.stringify(inicial))
  /** A gravação esperando a pausa na digitação; sair da página a faz na hora. */
  const gravacaoPendente = useRef<(() => void) | null>(null)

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
}
