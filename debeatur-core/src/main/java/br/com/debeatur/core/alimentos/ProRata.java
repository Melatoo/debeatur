package br.com.debeatur.core.alimentos;

import java.time.YearMonth;
import java.util.Objects;

/**
 * Primeira e última parcela da pensão proporcionais aos dias: alimentos fixados no meio do mês,
 * exoneração ou maioridade no meio do mês. A planilha da DPMG não tem pro rata (o gerador só aceita
 * mês e ano), então o mês cheio é o padrão, e esta é a opção do cálculo (#109).
 * <p>
 * A parcela de cada mês cobre o mês do calendário. A primeira vale do {@code diaInicial} ao fim do
 * mês, a última do dia 1 ao {@code diaFinal}, ambos inclusive, e, se a pensão tem um mês só, do
 * {@code diaInicial} ao {@code diaFinal}. Os meses do meio são cheios.
 *
 * @param diaInicial dia em que a obrigação começa, no primeiro mês da pensão; 1 é o mês cheio
 * @param diaFinal   último dia devido, no último mês da pensão; o último dia do mês é o mês cheio
 * @param contagem   como contar os dias
 */
public record ProRata(int diaInicial, int diaFinal, ContagemDias contagem) {

    /** Como contar os dias do mês parcial. */
    public enum ContagemDias {
        /** Dias corridos sobre os dias do mês (ex.: 17/31 de março). */
        DIAS_DO_MES,
        /**
         * Mês comercial de 30 dias, como a planilha da DPMG divide os juros de 1% em agosto/2024
         * (29/30): o dia 31 e o último dia do mês contam como 30, então o último dia de
         * fevereiro fecha o mês, e a pensão que começa nele leva 1/30.
         */
        MES_COMERCIAL
    }

    /**
     * Dias devidos sobre os dias do mês, para a memória de cálculo.
     *
     * @param dias     dias devidos
     * @param diasDoMes divisor: os dias do mês ou 30
     */
    public record Fracao(int dias, int diasDoMes) {

        @Override
        public String toString() {
            return dias + "/" + diasDoMes + " dias";
        }
    }

    public ProRata {
        Objects.requireNonNull(contagem, "contagem");
        if (diaInicial < 1 || diaInicial > 31) {
            throw new IllegalArgumentException("O dia inicial deve estar entre 1 e 31");
        }
        if (diaFinal < 1 || diaFinal > 31) {
            throw new IllegalArgumentException("O dia final deve estar entre 1 e 31");
        }
    }

    /** Confere os dias contra os meses da pensão. */
    void exigirDentro(YearMonth primeiroMes, YearMonth ultimoMes) {
        if (diaInicial > primeiroMes.lengthOfMonth()) {
            throw new IllegalArgumentException("O dia inicial (" + diaInicial + ") não existe em " + primeiroMes);
        }
        if (diaFinal > ultimoMes.lengthOfMonth()) {
            throw new IllegalArgumentException("O dia final (" + diaFinal + ") não existe em " + ultimoMes);
        }
        if (primeiroMes.equals(ultimoMes) && diaFinal < diaInicial) {
            throw new IllegalArgumentException("O dia final (" + diaFinal + ") não pode ser anterior ao inicial ("
                    + diaInicial + ") na pensão de um mês só");
        }
    }

    /**
     * A fração do mês devida, ou nula se o mês é cheio.
     *
     * @param mes um mês da pensão, de {@code primeiroMes} a {@code ultimoMes}
     */
    Fracao fracao(YearMonth mes, YearMonth primeiroMes, YearMonth ultimoMes) {
        int de = mes.equals(primeiroMes) ? diaInicial : 1;
        int ate = mes.equals(ultimoMes) ? diaFinal : mes.lengthOfMonth();
        int dias;
        int diasDoMes;
        if (contagem == ContagemDias.DIAS_DO_MES) {
            diasDoMes = mes.lengthOfMonth();
            dias = ate - de + 1;
        } else {
            diasDoMes = 30;
            dias = noMesComercial(ate, mes) - noMesComercial(de, mes) + 1;
        }
        return dias == diasDoMes ? null : new Fracao(dias, diasDoMes);
    }

    /** O dia no mês de 30 dias: o 31 e o último dia do mês (fevereiro) contam como 30. */
    private static int noMesComercial(int dia, YearMonth mes) {
        return dia == mes.lengthOfMonth() ? 30 : Math.min(dia, 30);
    }
}
