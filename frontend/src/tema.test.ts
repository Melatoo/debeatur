import { describe, expect, it } from 'vitest'
import { armazenamentoEmMemoria } from './armazenamentoEmMemoria'
import { CHAVE_TEMA, alternarTema, aplicarTema, lerTema, salvarTema, temaEfetivo, type RaizTema } from './tema'

function raizFalsa(): RaizTema & { atributos: Map<string, string> } {
  const atributos = new Map<string, string>()
  return {
    atributos,
    setAttribute: (nome, valor) => void atributos.set(nome, valor),
    removeAttribute: (nome) => void atributos.delete(nome),
  }
}

describe('tema', () => {
  it('devolve sistema quando não há preferência salva, o armazenamento falta ou o valor é inválido', () => {
    const armazenamento = armazenamentoEmMemoria()
    expect(lerTema(armazenamento)).toBe('sistema')
    expect(lerTema(null)).toBe('sistema')

    armazenamento.setItem(CHAVE_TEMA, 'sepia')
    expect(lerTema(armazenamento)).toBe('sistema')

    armazenamento.setItem(CHAVE_TEMA, 'sistema')
    expect(lerTema(armazenamento)).toBe('sistema')
  })

  it('salva e lê claro e escuro, e remove a chave ao voltar para sistema', () => {
    const armazenamento = armazenamentoEmMemoria()

    salvarTema(armazenamento, 'escuro')
    expect(armazenamento.dados.get(CHAVE_TEMA)).toBe('escuro')
    expect(lerTema(armazenamento)).toBe('escuro')

    salvarTema(armazenamento, 'claro')
    expect(armazenamento.dados.get(CHAVE_TEMA)).toBe('claro')
    expect(lerTema(armazenamento)).toBe('claro')

    salvarTema(armazenamento, 'sistema')
    expect(armazenamento.dados.has(CHAVE_TEMA)).toBe(false)
    expect(lerTema(armazenamento)).toBe('sistema')
  })

  it('resolve o tema efetivo respeitando a preferência explícita ou o sistema', () => {
    expect(temaEfetivo('sistema', false)).toBe('claro')
    expect(temaEfetivo('sistema', true)).toBe('escuro')
    expect(temaEfetivo('claro', true)).toBe('claro')
    expect(temaEfetivo('escuro', false)).toBe('escuro')
  })

  it('alterna sempre para o tema oposto ao que está na tela', () => {
    expect(alternarTema('sistema', false)).toBe('escuro')
    expect(alternarTema('sistema', true)).toBe('claro')
    expect(alternarTema('claro', true)).toBe('escuro')
    expect(alternarTema('escuro', false)).toBe('claro')
  })

  it('define ou remove data-tema no elemento raiz', () => {
    const raiz = raizFalsa()

    aplicarTema('escuro', raiz)
    expect(raiz.atributos.get('data-tema')).toBe('escuro')

    aplicarTema('claro', raiz)
    expect(raiz.atributos.get('data-tema')).toBe('claro')

    aplicarTema('sistema', raiz)
    expect(raiz.atributos.has('data-tema')).toBe(false)

    expect(() => aplicarTema('escuro', null)).not.toThrow()
  })
})
