package br.com.debeatur.api.calculo;

import br.com.debeatur.core.indice.Indice;
import br.com.debeatur.core.indice.SalarioMinimoEmMemoria;
import br.com.debeatur.core.indice.SerieIndicesEmMemoria;
import br.com.debeatur.api.acesso.ComUsuarioLogado;
import br.com.debeatur.api.serie.FonteSeries;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import java.time.YearMonth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Pensão em percentual do salário mínimo pela API. Índices fictícios e sem juros: o que se
 * testa é a geração das parcelas e o abatimento chegarem ao motor, que têm gabarito no core.
 */
@WebMvcTest(CalculoController.class)
@Import({CalculoService.class, ComUsuarioLogado.class})
class CalculoPensaoControllerTest {

    private static final String SEM_JUROS = """
            {"regras": [{"inicio": "2023-01", "correcao": "INPC", "juros": "SEM_JUROS"}]}
            """;

    @Autowired
    private MockMvcTester mvc;

    @MockitoBean
    private FonteSeries series;

    @BeforeEach
    void indicesZerados() {
        SerieIndicesEmMemoria serie = new SerieIndicesEmMemoria();
        for (YearMonth mes = YearMonth.of(2023, 12); mes.isBefore(YearMonth.of(2024, 4)); mes = mes.plusMonths(1)) {
            serie.com(Indice.INPC, mes, "0");
        }
        when(series.carregar(any(), any(), any())).thenReturn(serie);
    }

    private MockMvcTester.MockMvcRequestBuilder calcular(String json) {
        return mvc.post().uri("/api/calculos").contentType(MediaType.APPLICATION_JSON).content(json);
    }

    private static String requisicao(String pensao, String parcelas) {
        return """
                {"dataBase": "2024-03-15", "aplicarArt523": false, "regime": %s,
                 "pensao": %s%s}
                """.formatted(SEM_JUROS, pensao, parcelas == null ? "" : ", \"parcelas\": " + parcelas);
    }

    @Test
    void geraAsParcelasDaPensaoEAbateOsPagamentos() {
        when(series.carregarSalarioMinimo(YearMonth.of(2023, 12), YearMonth.of(2024, 2)))
                .thenReturn(new SalarioMinimoEmMemoria()
                        .com(YearMonth.of(2023, 12), "1320.00")
                        .com(YearMonth.of(2024, 1), "1412.00")
                        .com(YearMonth.of(2024, 2), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-02",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-02", "valor": 200.00}]}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas", v -> v.assertThat().asArray().hasSize(3))
                .hasPathSatisfying("$.linhas[0].descricao", v -> v.assertThat().isEqualTo("Alimentos 12/2023"))
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(396.0))
                .hasPathSatisfying("$.linhas[0].inicioCorrecao", v -> v.assertThat().isEqualTo("2023-12-10"))
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(423.6))
                .hasPathSatisfying("$.linhas[2].descricao",
                        v -> v.assertThat().isEqualTo("Alimentos 02/2024 (saldo após pagamento parcial)"))
                .hasPathSatisfying("$.linhas[2].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(223.6))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(1043.2));
    }

    @Test
    void informaDeOndeVeioCadaParcelaDaPensao() {
        when(series.carregarSalarioMinimo(YearMonth.of(2023, 12), YearMonth.of(2024, 2)))
                .thenReturn(new SalarioMinimoEmMemoria()
                        .com(YearMonth.of(2023, 12), "1320.00")
                        .com(YearMonth.of(2024, 1), "1412.00")
                        .com(YearMonth.of(2024, 2), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-02",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-02", "valor": 200.00}]}
                """;
        String avulsa = """
                [{"descricao": "Despesa escolar", "valor": 150.00, "inicioCorrecao": "2024-02-01"}]
                """;

        assertThat(calcular(requisicao(pensao, avulsa))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].pensao.mes", v -> v.assertThat().isEqualTo("2023-12"))
                .hasPathSatisfying("$.linhas[0].pensao.salarioMinimo", v -> v.assertThat().asNumber().isEqualTo(1320.0))
                .hasPathSatisfying("$.linhas[0].pensao.valorDevido", v -> v.assertThat().asNumber().isEqualTo(396.0))
                .hasPathSatisfying("$.linhas[0].pensao.valorPago", v -> v.assertThat().asNumber().isEqualTo(0.0))
                .hasPathSatisfying("$.linhas[2].pensao.mes", v -> v.assertThat().isEqualTo("2024-02"))
                .hasPathSatisfying("$.linhas[2].pensao.salarioMinimo", v -> v.assertThat().asNumber().isEqualTo(1412.0))
                .hasPathSatisfying("$.linhas[2].pensao.valorDevido", v -> v.assertThat().asNumber().isEqualTo(423.6))
                .hasPathSatisfying("$.linhas[2].pensao.valorPago", v -> v.assertThat().asNumber().isEqualTo(200.0))
                .hasPathSatisfying("$.linhas[2].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(223.6))
                .hasPathSatisfying("$.linhas[3].pensao", v -> v.assertThat().isNull());
    }

    @Test
    void oPagoDaMemoriaEOValorAbatidoArredondado() {
        when(series.carregarSalarioMinimo(YearMonth.of(2024, 2), YearMonth.of(2024, 2)))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 2), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-02", "ultimoMes": "2024-02",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-02", "valor": 200.005}]}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].pensao.valorDevido", v -> v.assertThat().asNumber().isEqualTo(423.6))
                .hasPathSatisfying("$.linhas[0].pensao.valorPago", v -> v.assertThat().asNumber().isEqualTo(200.01))
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(223.59));
    }

    @Test
    void parcelasAvulsasVemDepoisDasDaPensao() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "CITACAO", "citacao": "2024-02-05"}
                """;
        String avulsa = """
                [{"descricao": "Despesa escolar", "valor": 150.00, "inicioCorrecao": "2024-02-01"}]
                """;

        assertThat(calcular(requisicao(pensao, avulsa))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].descricao", v -> v.assertThat().isEqualTo("Alimentos 01/2024"))
                .hasPathSatisfying("$.linhas[0].inicioJuros", v -> v.assertThat().isEqualTo("2024-02-05"))
                .hasPathSatisfying("$.linhas[1].descricao", v -> v.assertThat().isEqualTo("Despesa escolar"))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(573.6));
    }

    @Test
    void comAjuizamentoSeparaOsRitosEAplicaOArt523SoNaPenhora() {
        SerieIndicesEmMemoria serie = new SerieIndicesEmMemoria();
        for (YearMonth mes = YearMonth.of(2023, 10); mes.isBefore(YearMonth.of(2024, 3)); mes = mes.plusMonths(1)) {
            serie.com(Indice.INPC, mes, "0");
        }
        when(series.carregar(any(), any(), any())).thenReturn(serie);
        when(series.carregarSalarioMinimo(any(), any())).thenReturn(new SalarioMinimoEmMemoria()
                .com(YearMonth.of(2023, 10), "1320.00")
                .com(YearMonth.of(2023, 11), "1320.00")
                .com(YearMonth.of(2023, 12), "1320.00")
                .com(YearMonth.of(2024, 1), "1412.00")
                .com(YearMonth.of(2024, 2), "1412.00"));
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2023-10", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01"}}
                """.formatted(SEM_JUROS);

        // prisão: 11/2023, 12/2023, 01/2024 (as três anteriores) e 02/2024 (no curso) = 1639.20
        // penhora: 10/2023 = 396.00; multa e honorários de 10% = 39.60 cada
        assertThat(calcular(json)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].rito", v -> v.assertThat().isEqualTo("PENHORA"))
                .hasPathSatisfying("$.linhas[1].rito", v -> v.assertThat().isEqualTo("PRISAO"))
                .hasPathSatisfying("$.linhas[4].rito", v -> v.assertThat().isEqualTo("PRISAO"))
                .hasPathSatisfying("$.linhas[4].pensao.mes", v -> v.assertThat().isEqualTo("2024-02"))
                .hasPathSatisfying("$.ritos.ajuizamento", v -> v.assertThat().isEqualTo("2024-02-01"))
                .hasPathSatisfying("$.ritos.prisao.parcelas", v -> v.assertThat().asNumber().isEqualTo(4))
                .hasPathSatisfying("$.ritos.prisao.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(1639.2))
                .hasPathSatisfying("$.ritos.penhora.parcelas", v -> v.assertThat().asNumber().isEqualTo(1))
                .hasPathSatisfying("$.ritos.penhora.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(396.0))
                .hasPathSatisfying("$.ritos.totalPenhora", v -> v.assertThat().asNumber().isEqualTo(475.2))
                .hasPathSatisfying("$.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(2035.2))
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(39.6))
                .hasPathSatisfying("$.honorariosArt523", v -> v.assertThat().asNumber().isEqualTo(39.6))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(2114.4));
    }

    @Test
    void pelaRegraDaDpmgAPrisaoFicaComAsTresUltimasDoCalculo() {
        SerieIndicesEmMemoria serie = new SerieIndicesEmMemoria();
        for (YearMonth mes = YearMonth.of(2023, 10); mes.isBefore(YearMonth.of(2024, 3)); mes = mes.plusMonths(1)) {
            serie.com(Indice.INPC, mes, "0");
        }
        when(series.carregar(any(), any(), any())).thenReturn(serie);
        when(series.carregarSalarioMinimo(any(), any())).thenReturn(new SalarioMinimoEmMemoria()
                .com(YearMonth.of(2023, 10), "1320.00")
                .com(YearMonth.of(2023, 11), "1320.00")
                .com(YearMonth.of(2023, 12), "1320.00")
                .com(YearMonth.of(2024, 1), "1412.00")
                .com(YearMonth.of(2024, 2), "1412.00"));
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2023-10", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01",
                            "regraRitos": "ULTIMOS_MESES_DO_CALCULO"}}
                """.formatted(SEM_JUROS);

        // prisão: 12/2023, 01 e 02/2024 = 396,00 + 423,60 + 423,60 = 1.243,20, mesmo com 02/2024 no curso
        // penhora: 10 e 11/2023 = 792,00; multa e honorários de 79,20 cada
        assertThat(calcular(json)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[1].rito", v -> v.assertThat().isEqualTo("PENHORA"))
                .hasPathSatisfying("$.linhas[2].rito", v -> v.assertThat().isEqualTo("PRISAO"))
                .hasPathSatisfying("$.ritos.prisao.parcelas", v -> v.assertThat().asNumber().isEqualTo(3))
                .hasPathSatisfying("$.ritos.prisao.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(1243.2))
                .hasPathSatisfying("$.ritos.penhora.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(792.0))
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(79.2))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(2193.6));
    }

    @Test
    void recusaRegraDeRitosDesconhecida() {
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01", "regraRitos": "TODAS"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400);
    }

    @Test
    void comAjuizamentoRecusaDuasParcelasNoMesmoMes() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01"}
                """;
        String avulsa = """
                [{"descricao": "Despesa escolar", "valor": 150.00, "inicioCorrecao": "2024-01-20"}]
                """;

        assertThat(calcular(requisicao(pensao, avulsa))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString()
                        .contains("no máximo uma parcela por mês de vencimento").contains("2024-01"));
    }

    @Test
    void semAjuizamentoAceitaDuasParcelasNoMesmoMes() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO"}
                """;
        String avulsa = """
                [{"descricao": "Despesa escolar", "valor": 150.00, "inicioCorrecao": "2024-01-20"}]
                """;

        assertThat(calcular(requisicao(pensao, avulsa))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas", v -> v.assertThat().asArray().hasSize(2));
    }

    @Test
    void semAjuizamentoNaoSeparaOsRitos() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                            "inicioJuros": "VENCIMENTO"}}
                """.formatted(SEM_JUROS);

        assertThat(calcular(json)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.ritos", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.linhas[0].rito", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(42.36));
    }

    @Test
    void recusaPensaoQueVaiAlemDaDataBase() {
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-04",
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("vence em 2024-04-10, depois da data-base (2024-03-15)"));
        verify(series, never()).carregarSalarioMinimo(any(), any());
    }

    @Test
    void recusaPensaoNoMesDaDataBaseQueVenceDepoisDela() {
        String pensao = """
                {"percentual": 30, "diaVencimento": 20, "primeiroMes": "2024-01", "ultimoMes": "2024-03",
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail",
                        v -> v.assertThat().asString().contains("vence em 2024-03-20, depois da data-base (2024-03-15)"));
        verify(series, never()).carregarSalarioMinimo(any(), any());
    }

    @Test
    void aceitaPensaoNoMesDaDataBaseQueVenceAteEla() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 3), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 15, "primeiroMes": "2024-03", "ultimoMes": "2024-03",
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].inicioCorrecao", v -> v.assertThat().isEqualTo("2024-03-15"))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(423.6));
    }

    @Test
    void recusaJurosDesdeACitacaoSemACitacao() {
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02",
                 "inicioJuros": "CITACAO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("citação"));
    }

    @Test
    void recusaPagamentoMaiorQueAParcela() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-01", "valor": 500.00}]}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString()
                        .contains("maior que a parcela")
                        .contains("excedente (R$ 76.40) como abatimento"));
    }

    @Test
    void pagamentoMaiorComoCreditoNoMesAbateAsOutrasParcelas() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00")
                        .com(YearMonth.of(2024, 2), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-01", "valor": 500.00}],
                 "excedentePagamento": "CREDITO_NO_MES"}
                """;

        // índices zerados e sem juros: 423,60 − 500,00 = −76,40 em 01/2024; 423,60 − 76,40 = 347,20
        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(-76.4))
                .hasPathSatisfying("$.linhas[0].pensao.valorPago", v -> v.assertThat().asNumber().isEqualTo(500.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(347.2));
    }

    @Test
    void recusaCreditoQueSuperaODevido() {
        when(series.carregarSalarioMinimo(any(), any()))
                .thenReturn(new SalarioMinimoEmMemoria().com(YearMonth.of(2024, 1), "1412.00"));
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO", "pagamentos": [{"mes": "2024-01", "valor": 500.00}],
                 "excedentePagamento": "CREDITO_NO_MES"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString()
                        .contains("Os pagamentos a maior superam o devido"));
    }

    @Test
    void salarioMinimoIndisponivelDevolve422() {
        when(series.carregarSalarioMinimo(any(), any())).thenReturn(new SalarioMinimoEmMemoria());
        String pensao = """
                {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(422).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("Salário mínimo indisponível"))
                .hasPathSatisfying("$.type", v -> v.assertThat().isEqualTo("/problemas/serie-indisponivel"))
                .hasPathSatisfying("$.serie", v -> v.assertThat().isEqualTo("SALARIO_MINIMO"))
                .hasPathSatisfying("$.mes", v -> v.assertThat().isEqualTo("2024-01"));
    }

    @Test
    void recusaPercentualEDiaInvalidos() {
        String pensao = """
                {"percentual": 0, "diaVencimento": 32, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400);
    }

    @Test
    void pensaoEmRendimentosComDecimoTerceiroNaoLeOSalarioMinimo() {
        String pensao = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00, "decimoTerceiro": true,
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].descricao", v -> v.assertThat().isEqualTo("Alimentos 12/2023 e 13º salário"))
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(1800.0))
                .hasPathSatisfying("$.linhas[0].pensao.decimoTerceiro", v -> v.assertThat().isEqualTo(true))
                .hasPathSatisfying("$.linhas[0].pensao.salarioMinimo", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(900.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(2700.0));
        verify(series, never()).carregarSalarioMinimo(any(), any());
    }

    @Test
    void proRataNaPrimeiraENaUltimaParcela() {
        String pensao = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00, "decimoTerceiro": true,
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01",
                 "proRata": {"diaInicial": 15, "diaFinal": 20, "contagem": "DIAS_DO_MES"},
                 "inicioJuros": "VENCIMENTO"}
                """;

        // 17/31 de R$ 900,00 = R$ 493,55, mais o 13º inteiro; 20/31 de R$ 900,00 = R$ 580,65
        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].descricao",
                        v -> v.assertThat().isEqualTo("Alimentos 12/2023 (17/31 dias) e 13º salário"))
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(1393.55))
                .hasPathSatisfying("$.linhas[0].inicioCorrecao", v -> v.assertThat().isEqualTo("2023-12-15"))
                .hasPathSatisfying("$.linhas[0].pensao.dias", v -> v.assertThat().asNumber().isEqualTo(17))
                .hasPathSatisfying("$.linhas[0].pensao.diasDoMes", v -> v.assertThat().asNumber().isEqualTo(31))
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(580.65))
                .hasPathSatisfying("$.linhas[1].pensao.dias", v -> v.assertThat().asNumber().isEqualTo(20))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(1974.2));
    }

    @Test
    void semProRataAMemoriaNaoTemDias() {
        String pensao = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00,
                 "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .doesNotHavePath("$.linhas[0].pensao.dias")
                .doesNotHavePath("$.linhas[0].pensao.diasDoMes");
    }

    @Test
    void recusaProRataComDiaForaDoMes() {
        String pensao = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00,
                 "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02",
                 "proRata": {"diaInicial": 15, "diaFinal": 30, "contagem": "MES_COMERCIAL"},
                 "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("dia final (30)"));
        assertThat(calcular(requisicao(pensao.replace("\"diaFinal\": 30, ", ""), null))).hasStatus(400);
    }

    @Test
    void pensaoEmRendimentosQueMudam() {
        String pensao = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00,
                 "mudancasRendimentos": [{"aPartirDe": "2024-01", "valor": 2000.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String repetida = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00,
                 "mudancasRendimentos": [{"aPartirDe": "2024-01", "valor": 2000.00},
                                         {"aPartirDe": "2024-01", "valor": 2500.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(900.0))
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(600.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(1500.0));
        assertThat(calcular(requisicao(repetida, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("mais de uma vez"));
    }

    @Test
    void pensaoComBaseQueMuda() {
        when(series.carregarSalarioMinimo(YearMonth.of(2023, 12), YearMonth.of(2024, 3)))
                .thenReturn(new SalarioMinimoEmMemoria()
                        .com(YearMonth.of(2023, 12), "1320.00")
                        .com(YearMonth.of(2024, 1), "1412.00")
                        .com(YearMonth.of(2024, 2), "1412.00")
                        .com(YearMonth.of(2024, 3), "1412.00"));
        // 30% do SM; 20% do SM a partir de 02/2024; R$ 500,00 fixos a partir de 03/2024
        String pensao = """
                {"percentual": 30,
                 "mudancasBase": [{"aPartirDe": "2024-03", "base": "VALOR_FIXO", "valor": 500.00},
                                  {"aPartirDe": "2024-02", "base": "SALARIO_MINIMO", "percentual": 20}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-03", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(396.0))
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(423.6))
                .hasPathSatisfying("$.linhas[2].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(282.4))
                .hasPathSatisfying("$.linhas[2].pensao.salarioMinimo", v -> v.assertThat().asNumber().isEqualTo(1412.0))
                .hasPathSatisfying("$.linhas[3].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(500.0))
                .hasPathSatisfying("$.linhas[3].pensao.salarioMinimo", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(1602.0));
    }

    @Test
    void recusaMudancaDaBaseInvalida() {
        String repetida = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2023-12", "valor": 500.00}],
                 "mudancasBase": [{"aPartirDe": "2024-01", "base": "VALOR_FIXO", "valor": 600.00},
                                  {"aPartirDe": "2024-01", "base": "VALOR_FIXO", "valor": 700.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String semPercentual = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2023-12", "valor": 500.00}],
                 "mudancasBase": [{"aPartirDe": "2024-01", "base": "RENDIMENTOS", "rendimentos": 3000.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String noPrimeiroMes = """
                {"base": "RENDIMENTOS", "percentual": 30, "rendimentos": 3000.00,
                 "mudancasBase": [{"aPartirDe": "2023-12", "base": "VALOR_FIXO", "valor": 600.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String valorFixoDepois = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2023-12", "valor": 500.00},
                                                        {"aPartirDe": "2024-02", "valor": 550.00}],
                 "mudancasBase": [{"aPartirDe": "2024-01", "base": "SALARIO_MINIMO", "percentual": 20}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-02", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(repetida, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("mais de uma vez"));
        assertThat(calcular(requisicao(semPercentual, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("percentual dos rendimentos"));
        assertThat(calcular(requisicao(noPrimeiroMes, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("mudanças da base"));
        assertThat(calcular(requisicao(valorFixoDepois, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("informe-o como mudança da base"));
    }

    @Test
    void pensaoEmValorFixoPorPeriodos() {
        String pensao = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2024-02", "valor": 650.00},
                                                        {"aPartirDe": "2023-12", "valor": 500.00}],
                 "diaVencimento": 10, "primeiroMes": "2023-12", "ultimoMes": "2024-02", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.linhas[0].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(500.0))
                .hasPathSatisfying("$.linhas[1].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(500.0))
                .hasPathSatisfying("$.linhas[2].valorOriginal", v -> v.assertThat().asNumber().isEqualTo(650.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(1650.0));
    }

    @Test
    void recusaBaseSemOsDadosDela() {
        String semRendimentos = """
                {"base": "RENDIMENTOS", "percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01",
                 "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String semPercentual = """
                {"diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO"}
                """;
        String fixoTardio = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2024-02", "valor": 500.00}],
                 "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02", "inicioJuros": "VENCIMENTO"}
                """;

        assertThat(calcular(requisicao(semRendimentos, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("rendimentos"));
        assertThat(calcular(requisicao(semPercentual, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("percentual do salário mínimo"));
        assertThat(calcular(requisicao(fixoTardio, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("primeiro valor fixo"));
    }

    @Test
    void abatimentoSaiDoDebitoEOArt523IncideSobreOSaldo() {
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "regime": %s,
                 "pensao": {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2024-01", "valor": 500.00}],
                            "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO",
                            "abatimentos": [{"data": "2024-05-02", "valor": 200.00, "origem": "Bloqueio"}]}}
                """.formatted(SEM_JUROS);

        // 1.000,00 − 200,00 = 800,00; multa e honorários de 80,00
        assertThat(calcular(json)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.debitoAtualizado", v -> v.assertThat().asNumber().isEqualTo(1000.0))
                .hasPathSatisfying("$.totalAbatido", v -> v.assertThat().asNumber().isEqualTo(200.0))
                .hasPathSatisfying("$.abatimentos[0].origem", v -> v.assertThat().isEqualTo("Bloqueio"))
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(80.0))
                .hasPathSatisfying("$.honorariosArt523", v -> v.assertThat().asNumber().isEqualTo(80.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(960.0));
    }

    @Test
    void honorariosSobreAMultaNosTresFechamentos() {
        SerieIndicesEmMemoria serie = new SerieIndicesEmMemoria();
        for (YearMonth mes = YearMonth.of(2023, 10); mes.isBefore(YearMonth.of(2024, 3)); mes = mes.plusMonths(1)) {
            serie.com(Indice.INPC, mes, "0");
        }
        when(series.carregar(any(), any(), any())).thenReturn(serie);
        when(series.carregarSalarioMinimo(any(), any())).thenReturn(new SalarioMinimoEmMemoria()
                .com(YearMonth.of(2023, 10), "1320.00")
                .com(YearMonth.of(2023, 11), "1320.00")
                .com(YearMonth.of(2023, 12), "1320.00")
                .com(YearMonth.of(2024, 1), "1412.00")
                .com(YearMonth.of(2024, 2), "1412.00"));
        String motor = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "baseHonorarios": "DEBITO_COM_MULTA", "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                            "inicioJuros": "VENCIMENTO"}}
                """.formatted(SEM_JUROS);
        String abatimentos = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "baseHonorarios": "DEBITO_COM_MULTA", "regime": %s,
                 "pensao": {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2024-01", "valor": 500.00}],
                            "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO",
                            "abatimentos": [{"data": "2024-05-02", "valor": 200.00, "origem": "Bloqueio"}]}}
                """.formatted(SEM_JUROS);
        String ritos = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "baseHonorarios": "DEBITO_COM_MULTA", "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2023-10", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01"}}
                """.formatted(SEM_JUROS);

        // 423,60; multa 42,36; honorários 10% de 465,96 = 46,596 → 46,60
        assertThat(calcular(motor)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(42.36))
                .hasPathSatisfying("$.honorariosArt523", v -> v.assertThat().asNumber().isEqualTo(46.6))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(512.56));
        // saldo 800,00; multa 80,00; honorários 10% de 880,00
        assertThat(calcular(abatimentos)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(80.0))
                .hasPathSatisfying("$.honorariosArt523", v -> v.assertThat().asNumber().isEqualTo(88.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(968.0));
        // penhora 396,00; multa 39,60; honorários 10% de 435,60 = 43,56
        assertThat(calcular(ritos)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.multaArt523", v -> v.assertThat().asNumber().isEqualTo(39.6))
                .hasPathSatisfying("$.honorariosArt523", v -> v.assertThat().asNumber().isEqualTo(43.56))
                .hasPathSatisfying("$.ritos.totalPenhora", v -> v.assertThat().asNumber().isEqualTo(479.16))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(2118.36));
    }

    @Test
    void recusaBaseDeHonorariosDesconhecida() {
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "baseHonorarios": "SOBRE_TUDO", "regime": %s,
                 "pensao": {"percentual": 30, "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01",
                            "inicioJuros": "VENCIMENTO"}}
                """.formatted(SEM_JUROS);

        assertThat(calcular(json)).hasStatus(400);
    }

    @Test
    void comRitosOAbatimentoSaiDaPenhora() {
        SerieIndicesEmMemoria serie = new SerieIndicesEmMemoria();
        for (YearMonth mes = YearMonth.of(2023, 10); mes.isBefore(YearMonth.of(2024, 3)); mes = mes.plusMonths(1)) {
            serie.com(Indice.INPC, mes, "0");
        }
        when(series.carregar(any(), any(), any())).thenReturn(serie);
        String json = """
                {"dataBase": "2024-03-15", "aplicarArt523": true, "regime": %s,
                 "pensao": {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2023-10", "valor": 500.00}],
                            "diaVencimento": 10, "primeiroMes": "2023-10", "ultimoMes": "2024-02",
                            "inicioJuros": "VENCIMENTO", "ajuizamento": "2024-02-01",
                            "abatimentos": [{"data": "2024-03-01", "valor": 100.00}]}}
                """.formatted(SEM_JUROS);

        // penhora: 10/2023 = 500,00 − 100,00 = 400,00; 10% = 40,00; prisão: 4 × 500,00
        assertThat(calcular(json)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.ritos.abatidoPenhora", v -> v.assertThat().asNumber().isEqualTo(100.0))
                .hasPathSatisfying("$.ritos.abatidoPrisao", v -> v.assertThat().asNumber().isEqualTo(0.0))
                .hasPathSatisfying("$.ritos.totalPrisao", v -> v.assertThat().asNumber().isEqualTo(2000.0))
                .hasPathSatisfying("$.ritos.totalPenhora", v -> v.assertThat().asNumber().isEqualTo(480.0))
                .hasPathSatisfying("$.total", v -> v.assertThat().asNumber().isEqualTo(2480.0));
    }

    @Test
    void recusaAbatimentoMaiorQueODebito() {
        String pensao = """
                {"base": "VALOR_FIXO", "valoresFixos": [{"aPartirDe": "2024-01", "valor": 500.00}],
                 "diaVencimento": 10, "primeiroMes": "2024-01", "ultimoMes": "2024-01", "inicioJuros": "VENCIMENTO",
                 "abatimentos": [{"data": "2024-03-01", "valor": 600.00}]}
                """;

        assertThat(calcular(requisicao(pensao, null))).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("superam"));
    }

    @Test
    void recusaCalculoSemPensaoNemParcelas() {
        assertThat(calcular("""
                {"dataBase": "2024-03-15", "aplicarArt523": false}
                """)).hasStatus(400).bodyJson()
                .hasPathSatisfying("$.detail", v -> v.assertThat().asString().contains("ao menos uma parcela"));
    }
}
