import { apagar, gravar, ler, type Armazenamento } from './armazenamento'

/** Preferência de tema guardada no navegador. `'sistema'` acompanha `prefers-color-scheme`. */
export type PreferenciaTema = 'sistema' | 'claro' | 'escuro'

/** Tema efetivamente exibido na tela depois de resolver a preferência do sistema. */
export type TemaEfetivo = 'claro' | 'escuro'

/** O pedaço do elemento raiz (`<html>`) que recebe o atributo `data-tema`. */
export type RaizTema = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>

export const CHAVE_TEMA = 'debeatur:tema'

function sistemaPrefereEscuro(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

/**
 * A preferência de tema salva no navegador. É uma preferência da tela e não do caso: vale para
 * todos os cálculos e não some com "Limpar". Valor ausente ou desconhecido volta para `'sistema'`.
 */
export function lerTema(armazenamento: Armazenamento | null): PreferenciaTema {
  const salvo = ler(armazenamento, CHAVE_TEMA)
  return salvo === 'claro' || salvo === 'escuro' ? salvo : 'sistema'
}

/** Grava a escolha explícita; voltar para `'sistema'` remove a chave para não sujar o armazenamento. */
export function salvarTema(armazenamento: Armazenamento | null, preferencia: PreferenciaTema): void {
  if (preferencia === 'sistema') {
    apagar(armazenamento, CHAVE_TEMA)
  } else {
    gravar(armazenamento, CHAVE_TEMA, preferencia)
  }
}

/** Resolve `'sistema'` para `'claro'` ou `'escuro'` conforme a preferência do sistema operacional. */
export function temaEfetivo(preferencia: PreferenciaTema, sistemaEscuro = sistemaPrefereEscuro()): TemaEfetivo {
  if (preferencia === 'claro' || preferencia === 'escuro') return preferencia
  return sistemaEscuro ? 'escuro' : 'claro'
}

/** Devolve o tema oposto ao que está efetivamente na tela, para o botão de alternância manual. */
export function alternarTema(preferencia: PreferenciaTema, sistemaEscuro = sistemaPrefereEscuro()): TemaEfetivo {
  return temaEfetivo(preferencia, sistemaEscuro) === 'escuro' ? 'claro' : 'escuro'
}

/** Aplica a preferência no `<html>` via `data-tema`, ou remove o atributo quando segue o sistema. */
export function aplicarTema(
  preferencia: PreferenciaTema,
  raiz: RaizTema | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!raiz) return
  if (preferencia === 'sistema') {
    raiz.removeAttribute('data-tema')
  } else {
    raiz.setAttribute('data-tema', preferencia)
  }
}
