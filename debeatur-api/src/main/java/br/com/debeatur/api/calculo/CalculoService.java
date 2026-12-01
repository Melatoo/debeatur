package br.com.debeatur.api.calculo;

import br.com.debeatur.core.Dinheiro;
import br.com.debeatur.core.alimentos.DemonstrativoPorRito;
import br.com.debeatur.core.alimentos.Pensao;
import br.com.debeatur.core.alimentos.ProRata;
import br.com.debeatur.core.alimentos.TotalComAbatimentos;
import br.com.debeatur.core.calculo.Demonstrativo;
import br.com.debeatur.core.calculo.MotorCalculo;
import br.com.debeatur.core.calculo.Parcela;
import br.com.debeatur.core.calculo.ParametrosCalculo;
import br.com.debeatur.core.indice.Indice;
import br.com.debeatur.core.indice.SalarioMinimo;
import br.com.debeatur.core.indice.SerieIndicesEmMemoria;
import br.com.debeatur.core.regime.RegraPeriodo;
import br.com.debeatur.api.serie.FonteSeries;
import br.com.debeatur.api.serie.SnapshotSeries;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collections;
import java.util.EnumSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

@Service
public class CalculoService {

    private final FonteSeries series;

    public CalculoService(FonteSeries series) {
        this.series = series;
    }

    /**
     * Calcula o demonstrativo com as séries do cache do SGS.
     *
     * @throws IllegalArgumentException se o pedido for inconsistente
     */
    public DemonstrativoResponse calcular(CalculoRequest request) {
        return calcular(request, series);
    }

    /**
     * Calcula o demonstrativo com as séries da fonte informada; com o snapshot de um cálculo
     * salvo, refaz o demonstrativo daquele dia.
     */
    public DemonstrativoResponse calcular(CalculoRequest request, FonteSeries fonte) {
        // Anota o que o motor leu, para o demonstrativo mostrar a série de cada fator.
        SnapshotSeries.Gravacao lidas = SnapshotSeries.gravando(fonte);
        ParcelasDaPensao pensao = request.pensao() == null
                ? ParcelasDaPensao.vazia()
                : parcelas(request.pensao(), request.dataBase(), lidas);
        ParametrosCalculo parametros = request.paraDominio(pensao.parcelas());
        Demonstrativo demonstrativo = calcular(parametros, lidas);
        if (demonstrativo.debitoAtualizado().compareTo(Dinheiro.ZERO) < 0) {
            // só acontece com o pagamento a maior como crédito no mês (ExcedentePagamento.CREDITO_NO_MES)
            throw new IllegalArgumentException("Os pagamentos a maior superam o devido: o débito atualizado ficou em "
                    + demonstrativo.debitoAtualizado());
        }
        List<DemonstrativoResponse.SerieUsada> series = DemonstrativoResponse.SerieUsada.de(lidas.snapshot(), fonte);
        if (request.separaPorRito()) {
            DemonstrativoPorRito porRito = DemonstrativoPorRito.separar(demonstrativo,
                    request.pensao().ajuizamento(), request.pensao().regraDosRitos(), request.aplicarArt523(),
                    request.pensao().abatimentosParaDominio(), parametros.baseHonorarios());
            return DemonstrativoResponse.de(demonstrativo, parametros.regime(), pensao.memoria(), porRito, series);
        }
        if (request.temAbatimentos()) {
            TotalComAbatimentos fechamento = TotalComAbatimentos.de(demonstrativo,
                    request.pensao().abatimentosParaDominio(), request.aplicarArt523(), parametros.baseHonorarios());
            return DemonstrativoResponse.de(demonstrativo, parametros.regime(), pensao.memoria(), fechamento, series);
        }
        return DemonstrativoResponse.de(demonstrativo, parametros.regime(), pensao.memoria(), series);
    }

    /**
     * Saldos da pensão e a memória de cada um.
     *
     * @param parcelas saldos que vão ao motor, na ordem dos meses
     * @param memoria  de onde veio cada saldo, indexada pela própria {@link Parcela} (por
     *                 identidade), que o motor repassa às linhas do demonstrativo; só leitura
     */
    record ParcelasDaPensao(List<Parcela> parcelas, Map<Parcela, DemonstrativoResponse.MesPensao> memoria) {

        public ParcelasDaPensao {
            parcelas = List.copyOf(parcelas);
            memoria = Collections.unmodifiableMap(memoria);
        }

        static ParcelasDaPensao vazia() {
            return new ParcelasDaPensao(List.of(), Map.of());
        }
    }

    /**
     * Parcelas da pensão, com o salário mínimo da fonte (se a base usa) e os pagamentos já abatidos.
     *
     * @throws IllegalArgumentException se a última parcela vencer depois da data-base
     */
    private static ParcelasDaPensao parcelas(PensaoRequest pensao, LocalDate dataBase, FonteSeries fonte) {
        Pensao dominio = pensao.paraDominio();
        if (dominio.ultimoVencimento().isAfter(dataBase)) {
            throw new IllegalArgumentException("A última parcela da pensão vence em " + dominio.ultimoVencimento()
                    + ", depois da data-base (" + dataBase + ")");
        }
        SalarioMinimo salarioMinimo = dominio.base().usaSalarioMinimo()
                ? fonte.carregarSalarioMinimo(dominio.primeiroMes(), dominio.ultimoMes())
                : null;
        List<Pensao.ParcelaDoMes> devidas = dominio.parcelasPorMes(salarioMinimo);
        List<Parcela> saldos = pensao.pagamentosParaDominio()
                .abater(devidas.stream().map(Pensao.ParcelaDoMes::parcela).toList());
        if (saldos.size() != devidas.size()) {
            throw new IllegalStateException("O abatimento dos pagamentos deve manter uma parcela por mês");
        }
        Map<Parcela, DemonstrativoResponse.MesPensao> memoria = new IdentityHashMap<>();
        for (int i = 0; i < devidas.size(); i++) {
            Pensao.ParcelaDoMes devida = devidas.get(i);
            Dinheiro devido = devida.parcela().valor();
            Parcela saldo = saldos.get(i);
            // Com a base que muda, só os meses em salário mínimo mostram o salário.
            BigDecimal salario = dominio.base().vigente(devida.mes()).usaSalarioMinimo() ? devida.base().valor() : null;
            ProRata.Fracao fracao = devida.fracao();
            memoria.put(saldo, new DemonstrativoResponse.MesPensao(devida.mes(), salario, devido.valor(),
                    devido.menos(saldo.valor()).valor(), devida.comDecimoTerceiro(),
                    fracao == null ? null : fracao.dias(), fracao == null ? null : fracao.diasDoMes()));
        }
        return new ParcelasDaPensao(saldos, memoria);
    }

    private static Demonstrativo calcular(ParametrosCalculo parametros, FonteSeries fonte) {
        YearMonth ultimoMes = YearMonth.from(parametros.dataBase()).minusMonths(1);
        YearMonth primeiroMes = parametros.parcelas().stream()
                .flatMap(p -> Stream.of(p.inicioCorrecao(), p.inicioJuros()))
                .filter(Objects::nonNull)
                .map(YearMonth::from)
                .min(YearMonth::compareTo)
                .orElseThrow();

        SerieIndicesEmMemoria serie = primeiroMes.isAfter(ultimoMes)
                ? new SerieIndicesEmMemoria()
                : fonte.carregar(indicesNecessarios(parametros), primeiroMes, ultimoMes);

        return new MotorCalculo(serie).calcular(parametros);
    }

    private static Set<Indice> indicesNecessarios(ParametrosCalculo parametros) {
        Set<Indice> indices = EnumSet.noneOf(Indice.class);
        for (RegraPeriodo regra : parametros.regime().regras()) {
            indices.add(regra.correcao());
            if (regra.juros().usaTaxaLegal()) {
                indices.add(Indice.TAXA_LEGAL);
            }
        }
        return indices;
    }
}
