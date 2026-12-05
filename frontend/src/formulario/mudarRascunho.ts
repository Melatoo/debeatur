import type { Dispatch, SetStateAction } from 'react'
import type { Rascunho } from '../rascunho'

/** O `setRascunho` do `App`: os blocos do formulário mudam o caso inteiro, num estado só. */
export type MudarRascunho = Dispatch<SetStateAction<Rascunho>>

/** Troca um campo do rascunho, partindo do estado mais recente. */
export const alterarCampo =
  (mudar: MudarRascunho) =>
  <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) =>
    mudar((atual) => ({ ...atual, [campo]: valor }))
