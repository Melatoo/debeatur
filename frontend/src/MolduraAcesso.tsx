import type { ReactNode } from 'react'

/**
 * Moldura editorial dividida das telas de entrada (login e aceite de convite): painel de marca
 * em verde-floresta escuro à esquerda (cabeçalho compacto no celular) e cartão do formulário sobre
 * o fundo claro/escuro à direita.
 */
export function MolduraAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="acesso">
      <header className="acesso-marca">
        <div className="acesso-identidade">
          <span className="acesso-monograma" aria-hidden="true">
            D
          </span>
          <h1 className="acesso-nome">Debeatur</h1>
        </div>
        <div className="acesso-editorial">
          <p className="acesso-chamada">Execução de alimentos, do título ao demonstrativo pronto para os autos.</p>
          <p className="acesso-apoio">
            Séries oficiais do IBGE e do Banco Central, separação de ritos do art. 528 do CPC e memória de cálculo
            conferível mês a mês.
          </p>
        </div>
        <p className="acesso-rodape">TJMG · Art. 524 do CPC</p>
      </header>
      <main className="acesso-conteudo">
        <div className="acesso-cartao">{children}</div>
      </main>
    </div>
  )
}
