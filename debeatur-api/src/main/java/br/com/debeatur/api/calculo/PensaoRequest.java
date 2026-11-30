package br.com.debeatur.api.calculo;

import br.com.debeatur.core.Dinheiro;
import br.com.debeatur.core.alimentos.Abatimento;
import br.com.debeatur.core.alimentos.BasePensao;
import br.com.debeatur.core.alimentos.ExcedentePagamento;
import br.com.debeatur.core.alimentos.InicioJuros;
import br.com.debeatur.core.alimentos.PagamentosParciais;
import br.com.debeatur.core.alimentos.Pensao;
import br.com.debeatur.core.alimentos.ProRata;
import br.com.debeatur.core.alimentos.RegraRitos;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.TreeMap;

/**
 * Pensão alimentícia com uma parcela por mês de {@code primeiroMes} a {@code ultimoMes}.
 *
 * @param base           como o título fixou o valor; nulo vale {@link TipoBase#SALARIO_MINIMO},
 *                       o único tipo dos cálculos salvos antes dos outros
 * @param percentual     percentual do salário mínimo ou dos rendimentos, em pontos (ex.:
 *                       {@code 30} para 30%); obrigatório nessas bases
 * @param rendimentos    rendimentos mensais do início da pensão até a primeira mudança;
 *                       obrigatório na base {@link TipoBase#RENDIMENTOS}
 * @param mudancasRendimentos rendimentos a partir de cada mês, se mudaram depois do início; só
 *                       na base {@link TipoBase#RENDIMENTOS}
 * @param valoresFixos   valor mensal a partir de cada mês; obrigatório na base
 *                       {@link TipoBase#VALOR_FIXO}, com o primeiro no início da pensão ou antes
 * @param mudancasBase   base a partir de cada mês, se ela mudou depois do início (revisional,
 *                       acordo, definitivos); a base dos campos acima vale até a primeira, e as
 *                       mudanças dos rendimentos e os valores fixos dela ficam antes da primeira
 * @param decimoTerceiro se a pensão alcança o 13º salário, que dobra a parcela de dezembro
 * @param proRata        dias da primeira e da última parcela, proporcionais; nulo é o mês cheio,
 *                       como na planilha da DPMG e nos cálculos salvos antes da opção
 * @param citacao        obrigatória se {@code inicioJuros} for {@link InicioJuros#CITACAO}
 * @param pagamentos     valores pagos, abatidos da parcela do mesmo mês antes da correção
 * @param excedentePagamento o que fazer com o pagamento maior que a parcela do mês; nulo vale
 *                       {@link ExcedentePagamento#RECUSAR}, o comportamento dos cálculos salvos
 *                       antes da opção. A tela manda sempre a escolha, com a da DPMG como padrão
 * @param abatimentos    valores recebidos em qualquer data (bloqueio, depósito), que saem do
 *                       débito atualizado pelo valor nominal; com os ritos separados, saem da
 *                       penhora
 * @param ajuizamento    data do ajuizamento da execução; se informada, as linhas do
 *                       demonstrativo, inclusive as avulsas, são separadas entre o rito da prisão
 *                       e o da penhora pelo vencimento, e o art. 523 incide só sobre a penhora;
 *                       exige no máximo uma parcela, da pensão ou avulsa, por mês de vencimento
 * @param regraRitos     quais parcelas vão para a prisão ao separar os ritos; nula vale
 *                       {@link RegraRitos#LEI}, a regra dos cálculos salvos antes da opção, para
 *                       que eles não mudem ao reabrir. A tela manda sempre a regra escolhida, com
 *                       a da DPMG como padrão
 * <p>
 * Os campos da base, das mudanças dos rendimentos e da base, do 13º, do pro rata, dos abatimentos, da regra dos ritos e do
 * excedente dos pagamentos são omitidos do JSON quando nulos: uma pensão em salário mínimo sem eles continua gravada no formato 1 dos cálculos salvos,
 * e os pedidos já gravados, que não os têm, são lidos com os padrões acima.
 */
public record PensaoRequest(
        @JsonInclude(JsonInclude.Include.NON_NULL) TipoBase base,
        @Positive BigDecimal percentual,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Positive BigDecimal rendimentos,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<@Valid MudancaRendimentosRequest> mudancasRendimentos,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<@Valid ValorFixoRequest> valoresFixos,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<@Valid MudancaBaseRequest> mudancasBase,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean decimoTerceiro,
        @NotNull @Min(1) @Max(31) Integer diaVencimento,
        @NotNull YearMonth primeiroMes,
        @NotNull YearMonth ultimoMes,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Valid ProRataRequest proRata,
        @NotNull InicioJuros inicioJuros,
        LocalDate citacao,
        List<@Valid PagamentoRequest> pagamentos,
        @JsonInclude(JsonInclude.Include.NON_NULL) ExcedentePagamento excedentePagamento,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<@Valid AbatimentoRequest> abatimentos,
        LocalDate ajuizamento,
        @JsonInclude(JsonInclude.Include.NON_NULL) RegraRitos regraRitos) {

    /** Como o título fixou o valor mensal da pensão. */
    public enum TipoBase {
        /** Percentual do salário mínimo vigente em cada mês. */
        SALARIO_MINIMO,
        /** Percentual de um valor de rendimentos informado, que pode mudar por período. */
        RENDIMENTOS,
        /** Valores fixos por período, sem reajuste. */
        VALOR_FIXO
    }

    /**
     * Primeira e última parcela proporcionais aos dias.
     *
     * @param diaInicial dia em que a obrigação começa, no primeiro mês; 1 é o mês cheio
     * @param diaFinal   último dia devido, no último mês; o último dia do mês é o mês cheio
     * @param contagem   dias corridos sobre os dias do mês, ou mês comercial de 30 dias
     */
    public record ProRataRequest(@NotNull @Min(1) @Max(31) Integer diaInicial,
                                 @NotNull @Min(1) @Max(31) Integer diaFinal,
                                 @NotNull ProRata.ContagemDias contagem) {

        ProRata paraDominio() {
            return new ProRata(diaInicial, diaFinal, contagem);
        }
    }

    public record PagamentoRequest(@NotNull YearMonth mes, @NotNull @Positive BigDecimal valor) {
    }

    public record ValorFixoRequest(@NotNull YearMonth aPartirDe, @NotNull @Positive BigDecimal valor) {
    }

    public record MudancaRendimentosRequest(@NotNull YearMonth aPartirDe, @NotNull @Positive BigDecimal valor) {
    }

    /**
     * Base da pensão a partir de um mês, até a próxima mudança (revisional, acordo, definitivos).
     *
     * @param percentual  do salário mínimo ou dos rendimentos; obrigatório nessas bases
     * @param rendimentos obrigatório na base {@link TipoBase#RENDIMENTOS}
     * @param valor       valor mensal; obrigatório na base {@link TipoBase#VALOR_FIXO}
     */
    public record MudancaBaseRequest(@NotNull YearMonth aPartirDe, @NotNull TipoBase base,
                                     @JsonInclude(JsonInclude.Include.NON_NULL) @Positive BigDecimal percentual,
                                     @JsonInclude(JsonInclude.Include.NON_NULL) @Positive BigDecimal rendimentos,
                                     @JsonInclude(JsonInclude.Include.NON_NULL) @Positive BigDecimal valor) {

        BasePensao paraDominio() {
            return switch (base) {
                case SALARIO_MINIMO -> new BasePensao.PercentualDoSalarioMinimo(exigir(percentual,
                        "Informe o percentual do salário mínimo a partir de " + aPartirDe));
                case RENDIMENTOS -> new BasePensao.PercentualDosRendimentos(
                        exigir(percentual, "Informe o percentual dos rendimentos a partir de " + aPartirDe),
                        new Dinheiro(exigir(rendimentos, "Informe os rendimentos a partir de " + aPartirDe)));
                case VALOR_FIXO -> {
                    TreeMap<YearMonth, Dinheiro> valores = new TreeMap<>();
                    valores.put(aPartirDe, new Dinheiro(exigir(valor, "Informe o valor fixo a partir de " + aPartirDe)));
                    yield new BasePensao.ValorFixo(valores);
                }
            };
        }
    }

    public record AbatimentoRequest(@NotNull LocalDate data, @NotNull @Positive BigDecimal valor,
                                    @Size(max = 200) String origem) {
    }

    /** A base, com o padrão dos cálculos salvos antes de haver outras. */
    public TipoBase tipoBase() {
        return base == null ? TipoBase.SALARIO_MINIMO : base;
    }

    /** A regra dos ritos, com a dos cálculos salvos antes da opção. */
    public RegraRitos regraDosRitos() {
        return regraRitos == null ? RegraRitos.LEI : regraRitos;
    }

    /** O que fazer com o pagamento a maior, com o padrão dos cálculos salvos antes da opção. */
    public ExcedentePagamento excedenteDosPagamentos() {
        return excedentePagamento == null ? ExcedentePagamento.RECUSAR : excedentePagamento;
    }

    public boolean comDecimoTerceiro() {
        return Boolean.TRUE.equals(decimoTerceiro);
    }

    public List<MudancaRendimentosRequest> mudancasDosRendimentos() {
        return mudancasRendimentos == null ? List.of() : mudancasRendimentos;
    }

    public List<AbatimentoRequest> abatimentosInformados() {
        return abatimentos == null ? List.of() : abatimentos;
    }

    public List<MudancaBaseRequest> mudancasDaBase() {
        return mudancasBase == null ? List.of() : mudancasBase;
    }

    /** @throws IllegalArgumentException se faltar o dado que a base exige */
    Pensao paraDominio() {
        BasePensao inicial = baseParaDominio();
        ProRata dias = proRata == null ? null : proRata.paraDominio();
        if (mudancasDaBase().isEmpty()) {
            return new Pensao(inicial, diaVencimento, primeiroMes, ultimoMes, inicioJuros, citacao,
                    comDecimoTerceiro(), dias);
        }
        TreeMap<YearMonth, BasePensao> mudancas = new TreeMap<>();
        for (MudancaBaseRequest m : mudancasDaBase()) {
            if (mudancas.put(m.aPartirDe(), m.paraDominio()) != null) {
                throw new IllegalArgumentException("Base a partir de " + m.aPartirDe() + " informada mais de uma vez");
            }
        }
        return new Pensao(new BasePensao.PorPeriodos(inicial, mudancas), diaVencimento, primeiroMes, ultimoMes,
                inicioJuros, citacao, comDecimoTerceiro(), dias);
    }

    private BasePensao baseParaDominio() {
        return switch (tipoBase()) {
            case SALARIO_MINIMO -> new BasePensao.PercentualDoSalarioMinimo(exigir(percentual,
                    "Informe o percentual do salário mínimo"));
            case RENDIMENTOS -> {
                TreeMap<YearMonth, Dinheiro> mudancas = new TreeMap<>();
                for (MudancaRendimentosRequest m : mudancasDosRendimentos()) {
                    if (mudancas.put(m.aPartirDe(), new Dinheiro(m.valor())) != null) {
                        throw new IllegalArgumentException("Rendimentos a partir de " + m.aPartirDe()
                                + " informados mais de uma vez");
                    }
                }
                yield new BasePensao.PercentualDosRendimentos(
                        exigir(percentual, "Informe o percentual dos rendimentos"),
                        new Dinheiro(exigir(rendimentos, "Informe os rendimentos mensais")), mudancas);
            }
            case VALOR_FIXO -> {
                if (valoresFixos == null || valoresFixos.isEmpty()) {
                    throw new IllegalArgumentException("Informe ao menos um valor fixo");
                }
                TreeMap<YearMonth, Dinheiro> valores = new TreeMap<>();
                for (ValorFixoRequest v : valoresFixos) {
                    if (valores.put(v.aPartirDe(), new Dinheiro(v.valor())) != null) {
                        throw new IllegalArgumentException("Valor fixo a partir de " + v.aPartirDe()
                                + " informado mais de uma vez");
                    }
                }
                yield new BasePensao.ValorFixo(valores);
            }
        };
    }

    PagamentosParciais pagamentosParaDominio() {
        PagamentosParciais pagos = new PagamentosParciais(excedenteDosPagamentos());
        if (pagamentos != null) {
            pagamentos.forEach(p -> pagos.com(p.mes(), new Dinheiro(p.valor())));
        }
        return pagos;
    }

    List<Abatimento> abatimentosParaDominio() {
        return abatimentosInformados().stream()
                .map(a -> new Abatimento(a.data(), new Dinheiro(a.valor()), a.origem()))
                .toList();
    }

    private static <T> T exigir(T valor, String mensagem) {
        if (valor == null) {
            throw new IllegalArgumentException(mensagem);
        }
        return valor;
    }
}
