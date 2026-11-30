package br.com.debeatur.core.alimentos;

import br.com.debeatur.core.Dinheiro;
import br.com.debeatur.core.calculo.Parcela;
import br.com.debeatur.core.indice.SalarioMinimo;
import br.com.debeatur.core.indice.SalarioMinimoEmMemoria;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import static br.com.debeatur.core.alimentos.ProRata.ContagemDias.DIAS_DO_MES;
import static br.com.debeatur.core.alimentos.ProRata.ContagemDias.MES_COMERCIAL;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Primeira e última parcela proporcionais aos dias (#109). Valores conferidos à mão. */
class ProRataTest {

    private static final SalarioMinimo SALARIO_MINIMO = new SalarioMinimoEmMemoria()
            .com(YearMonth.of(2023, 12), "1320.00")
            .com(YearMonth.of(2024, 1), "1412.00")
            .com(YearMonth.of(2024, 2), "1412.00");

    private static final YearMonth DEZ_2023 = YearMonth.of(2023, 12);
    private static final YearMonth JAN_2024 = YearMonth.of(2024, 1);
    private static final YearMonth FEV_2024 = YearMonth.of(2024, 2);

    @Test
    void semProRataTodasAsParcelasSaoDoMesCheio() {
        List<Pensao.ParcelaDoMes> meses = pensao(DEZ_2023, FEV_2024, null, false).parcelasPorMes(SALARIO_MINIMO);

        assertThat(meses).extracting(m -> m.parcela().valor())
                .containsExactly(Dinheiro.de("396.00"), Dinheiro.de("423.60"), Dinheiro.de("423.60"));
        assertThat(meses).extracting(Pensao.ParcelaDoMes::fracao).containsOnlyNulls();
    }

    @Test
    void diasDoMesDividemAPrimeiraEAUltimaPeloTamanhoDoMes() {
        List<Pensao.ParcelaDoMes> meses = pensao(DEZ_2023, FEV_2024, new ProRata(15, 20, DIAS_DO_MES), false)
                .parcelasPorMes(SALARIO_MINIMO);

        // 15 a 31/12: 17/31 de R$ 396,00 = R$ 217,161… ; 1 a 20/02/2024: 20/29 de R$ 423,60 = R$ 292,137…
        assertThat(meses).extracting(m -> m.parcela().valor())
                .containsExactly(Dinheiro.de("217.16"), Dinheiro.de("423.60"), Dinheiro.de("292.14"));
        assertThat(meses).extracting(Pensao.ParcelaDoMes::fracao)
                .containsExactly(new ProRata.Fracao(17, 31), null, new ProRata.Fracao(20, 29));
        assertThat(meses).extracting(m -> m.parcela().descricao())
                .containsExactly("Alimentos 12/2023 (17/31 dias)", "Alimentos 01/2024", "Alimentos 02/2024 (20/29 dias)");
    }

    @Test
    void mesComercialDivideTudoPorTrinta() {
        List<Pensao.ParcelaDoMes> meses = pensao(DEZ_2023, FEV_2024, new ProRata(15, 20, MES_COMERCIAL), false)
                .parcelasPorMes(SALARIO_MINIMO);

        // 15 a 30/12: 16/30 de R$ 396,00; 1 a 20/02: 20/30 de R$ 423,60
        assertThat(meses).extracting(m -> m.parcela().valor())
                .containsExactly(Dinheiro.de("211.20"), Dinheiro.de("423.60"), Dinheiro.de("282.40"));
        assertThat(meses).extracting(Pensao.ParcelaDoMes::fracao)
                .containsExactly(new ProRata.Fracao(16, 30), null, new ProRata.Fracao(20, 30));
    }

    @Test
    void noMesComercialOUltimoDiaDoMesFechaOMes() {
        ProRata fevereiroInteiro = new ProRata(31, 29, MES_COMERCIAL);
        List<Pensao.ParcelaDoMes> meses = pensao(DEZ_2023, FEV_2024, fevereiroInteiro, false)
                .parcelasPorMes(SALARIO_MINIMO);

        // começa no dia 31: 1/30; termina em 29/02/2024, último dia: mês cheio
        assertThat(meses).extracting(Pensao.ParcelaDoMes::fracao)
                .containsExactly(new ProRata.Fracao(1, 30), null, null);
        assertThat(meses.getFirst().parcela().valor()).isEqualTo(Dinheiro.de("13.20"));
    }

    @Test
    void diaUmEUltimoDiaDoMesSaoOMesCheio() {
        List<Parcela> comDiasCheios = pensao(DEZ_2023, FEV_2024, new ProRata(1, 29, DIAS_DO_MES), false)
                .parcelas(SALARIO_MINIMO);

        assertThat(comDiasCheios).isEqualTo(pensao(DEZ_2023, FEV_2024, null, false).parcelas(SALARIO_MINIMO));
    }

    @Test
    void pensaoDeUmMesSoContaDoDiaInicialAoFinal() {
        // 10 a 20/01/2024: 11 dias
        assertThat(pensao(JAN_2024, JAN_2024, new ProRata(10, 20, DIAS_DO_MES), false).parcelas(SALARIO_MINIMO))
                .extracting(Parcela::valor).containsExactly(Dinheiro.de("150.31"));
        assertThat(pensao(JAN_2024, JAN_2024, new ProRata(10, 20, MES_COMERCIAL), false).parcelas(SALARIO_MINIMO))
                .extracting(Parcela::valor).containsExactly(Dinheiro.de("155.32"));
    }

    @Test
    void decimoTerceiroSomaOMesComumInteiro() {
        List<Pensao.ParcelaDoMes> meses = pensao(DEZ_2023, JAN_2024, new ProRata(15, 31, DIAS_DO_MES), true)
                .parcelasPorMes(SALARIO_MINIMO);

        // 17/31 de R$ 396,00 = R$ 217,16, mais o 13º de R$ 396,00
        assertThat(meses.getFirst().parcela().valor()).isEqualTo(Dinheiro.de("613.16"));
        assertThat(meses.getFirst().parcela().descricao()).isEqualTo("Alimentos 12/2023 (17/31 dias) e 13º salário");
        assertThat(meses.getFirst().comDecimoTerceiro()).isTrue();
    }

    @Test
    void aPrimeiraParcelaNaoVenceAntesDeAObrigacaoComecar() {
        List<Parcela> depoisDoVencimento = pensao(DEZ_2023, JAN_2024, new ProRata(15, 31, DIAS_DO_MES), false)
                .parcelas(SALARIO_MINIMO);
        List<Parcela> antesDoVencimento = pensao(DEZ_2023, JAN_2024, new ProRata(5, 31, DIAS_DO_MES), false)
                .parcelas(SALARIO_MINIMO);

        assertThat(depoisDoVencimento).extracting(Parcela::inicioCorrecao)
                .containsExactly(LocalDate.of(2023, 12, 15), LocalDate.of(2024, 1, 10));
        assertThat(depoisDoVencimento.getFirst().inicioJuros()).isEqualTo(LocalDate.of(2023, 12, 15));
        assertThat(antesDoVencimento).extracting(Parcela::inicioCorrecao)
                .containsExactly(LocalDate.of(2023, 12, 10), LocalDate.of(2024, 1, 10));
    }

    @Test
    void recusaDiasForaDosMesesDaPensao() {
        assertThatThrownBy(() -> pensao(DEZ_2023, FEV_2024, new ProRata(1, 30, DIAS_DO_MES), false))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("dia final (30) não existe");
        assertThatThrownBy(() -> pensao(JAN_2024, JAN_2024, new ProRata(20, 10, DIAS_DO_MES), false))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("anterior ao inicial");
        assertThatThrownBy(() -> new ProRata(0, 10, DIAS_DO_MES))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("dia inicial");
    }

    private static Pensao pensao(YearMonth de, YearMonth ate, ProRata proRata, boolean decimoTerceiro) {
        return new Pensao(new BasePensao.PercentualDoSalarioMinimo(new BigDecimal("30")), 10, de, ate,
                InicioJuros.VENCIMENTO, null, decimoTerceiro, proRata);
    }
}
