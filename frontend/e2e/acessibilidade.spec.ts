import {
  calcularCaso,
  EMAIL,
  EMAIL_CONVIDADA,
  expect,
  fixture,
  preencherCaso,
  semViolacoes,
  test,
  TOKEN_CONVITE,
} from './apoio.ts'

test('o formulário monta o pedido das respostas gravadas', async ({ page, api }) => {
  await calcularCaso(page)
  // As respostas simuladas só valem para este pedido: se o formulário mudar o que envia, elas mudam junto.
  expect(api.pedidos).toEqual([fixture('pedido.json')])
  await expect(page.getByText('8.524,83').first()).toBeVisible()
})

for (const [tema, nome] of [
  ['light', 'claro'],
  ['dark', 'escuro'],
] as const) {
  test.describe(`acessibilidade no tema ${nome}`, () => {
    test.use({ colorScheme: tema })

    test('login com a senha errada', async ({ page, api }) => {
      api.logado = false
      await page.goto('/')
      await page.getByLabel('E-mail').fill(EMAIL)
      await page.getByLabel('Senha').fill('errada')
      await page.getByRole('button', { name: 'Entrar' }).click()
      await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos. Confira e tente de novo.')
      await semViolacoes(page)
    })

    test('janela de entrar de novo', async ({ page, api }) => {
      await page.goto('/')
      api.expirar = true
      await page.getByRole('button', { name: 'Cálculos salvos' }).click()
      await expect(page.getByRole('dialog', { name: 'Entrar de novo' })).toBeVisible()
      await semViolacoes(page)
    })

    test('formulário em branco', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Debeatur' })).toBeVisible()
      await semViolacoes(page)
    })

    test('formulário com regime próprio e colagem de pagamentos com erro', async ({ page }) => {
      await page.goto('/')
      await preencherCaso(page)
      await page.getByRole('radio', { name: 'Outros critérios fixados no título' }).check()
      await page.getByText('Colar de uma planilha').click()
      await page.getByLabel('Mês e valor pago, um pagamento por linha').fill('13/2024\t100,00')
      await page.getByRole('button', { name: 'Incluir pagamentos' }).click()
      await expect(page.locator('.erros-colagem')).toBeVisible()
      await semViolacoes(page)
    })

    test('resumo de erros e campos inválidos', async ({ page }) => {
      await page.goto('/')
      await page.getByLabel('Dia do vencimento').fill('45')
      await page.getByRole('button', { name: 'Calcular', exact: true }).click()
      await expect(page.getByRole('region', { name: /^Corrija \d+ campos para calcular$/ })).toBeFocused()
      await semViolacoes(page)
    })

    test('demonstrativo', async ({ page }) => {
      await calcularCaso(page)
      await page.getByText(/^Colunas \(/).click()
      await semViolacoes(page)
    })

    test('abas do demonstrativo: Memória, Linha do tempo, Critérios e Prévia A4', async ({ page }) => {
      await calcularCaso(page)

      const abas = page.getByRole('tablist', { name: 'Seções do demonstrativo' })
      const abaMemoria = abas.getByRole('tab', { name: /^Memória/ })
      const abaLinha = abas.getByRole('tab', { name: 'Linha do tempo' })
      const abaCriterios = abas.getByRole('tab', { name: 'Critérios (art. 524)' })
      const abaPrevia = abas.getByRole('tab', { name: 'Prévia A4' })

      await expect(abaMemoria).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('#tabela-prisao')).toBeVisible()
      await semViolacoes(page)

      // Navegação por teclado (setas) entre as abas
      await abaMemoria.focus()
      await page.keyboard.press('ArrowRight')
      await expect(abaLinha).toBeFocused()
      await expect(abaLinha).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('.linha-do-tempo')).toBeVisible()
      await semViolacoes(page)

      await page.keyboard.press('ArrowRight')
      await expect(abaCriterios).toBeFocused()
      await expect(abaCriterios).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('.parametros')).toBeVisible()
      await expect(page.getByText('Segredo de justiça (art. 189, II, do CPC)').first()).toBeVisible()
      await semViolacoes(page)

      await page.keyboard.press('End')
      await expect(abaPrevia).toBeFocused()
      await expect(abaPrevia).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('.folha-a4')).toBeVisible()
      await semViolacoes(page)

      await page.keyboard.press('Home')
      await expect(abaMemoria).toBeFocused()
      await expect(abaMemoria).toHaveAttribute('aria-selected', 'true')
    })

    test('demonstrativo desatualizado pelo índice que não saiu', async ({ page, api }) => {
      await calcularCaso(page)
      api.calculo = { status: 422, arquivo: 'serie-indisponivel.json' }
      await page.getByLabel('Data-base do cálculo').fill('2026-12-31')
      await expect(page.getByText('Demonstrativo desatualizado.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Usar a data-base 31/10/2026' }).first()).toBeVisible()
      await semViolacoes(page)
    })

    test('índice que não saiu, antes do primeiro cálculo', async ({ page, api }) => {
      api.calculo = { status: 422, arquivo: 'serie-indisponivel.json' }
      await page.goto('/')
      await preencherCaso(page)
      // Uma data-base depois de outubro de 2026, o mês que falta: só assim o 422 é possível.
      await page.getByLabel('Data-base do cálculo').fill('2026-12-31')
      await page.getByRole('button', { name: 'Calcular', exact: true }).click()
      await expect(page.getByRole('alert')).toContainText('IPCA')
      await expect(page.getByRole('button', { name: 'Usar a data-base 31/10/2026' })).toBeVisible()
      await semViolacoes(page)
    })

    test('série mês a mês de um fator', async ({ page }) => {
      await calcularCaso(page)
      await page.getByRole('button', { name: /ver a série mês a mês/ }).first().click()
      await expect(page.getByRole('dialog', { name: /^Fator de correção/ })).toBeVisible()
      await semViolacoes(page)
    })

    test('tela dos cálculos salvos', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Cálculos salvos' }).click()
      await expect(page.getByRole('region', { name: 'Cálculos salvos', exact: true }).getByText('Alimentos de A. B. C. até 30/06/2025')).toBeVisible()
      await semViolacoes(page)
    })

    test('janela de salvar', async ({ page }) => {
      await calcularCaso(page)
      await page.getByRole('button', { name: 'Salvar', exact: true }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await semViolacoes(page)
    })

    test('cálculo salvo aberto', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Cálculos salvos' }).click()
      await page.getByRole('button', { name: 'Abrir Alimentos de A. B. C. até 30/06/2025' }).click()
      await expect(page.getByRole('heading', { name: 'Demonstrativo atualizado até 30/06/2025' })).toBeVisible()
      await semViolacoes(page)
    })
  })
}

test.describe('acessibilidade na tela de celular', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('demonstrativo', async ({ page }) => {
    await calcularCaso(page)
    await semViolacoes(page)
  })

  test('login e convite sem transbordo horizontal em 390px e 375px', async ({ page, api }) => {
    api.logado = false
    for (const largura of [390, 375]) {
      await page.setViewportSize({ width: largura, height: 844 })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
      const sobraLogin = await page.evaluate(
        'document.documentElement.scrollWidth - document.documentElement.clientWidth',
      )
      expect(sobraLogin).toBe(0)
      await semViolacoes(page)

      await page.goto(`/convite#${TOKEN_CONVITE}`)
      await expect(page.getByLabel('E-mail')).toHaveValue(EMAIL_CONVIDADA)
      const sobraConvite = await page.evaluate(
        'document.documentElement.scrollWidth - document.documentElement.clientWidth',
      )
      expect(sobraConvite).toBe(0)
      await semViolacoes(page)
    }
  })
})

test('barra lateral recolhível, alternador de tema e bloco Processo colapsável', async ({ page }) => {
  await page.goto('/')
  // Processo começa recolhido quando vazio
  await expect(page.getByLabel('Número do processo')).toBeHidden()

  // Recolher barra lateral mantém os controles acessíveis e sem violações
  const botaoRecolher = page.getByRole('button', { name: 'Recolher barra lateral' })
  await expect(botaoRecolher).toHaveAttribute('aria-expanded', 'true')
  await botaoRecolher.click()
  await expect(page.getByRole('button', { name: 'Expandir barra lateral' })).toHaveAttribute('aria-expanded', 'false')

  // Alternar tema manualmente para escuro e persistir ao recarregar
  await page.getByRole('button', { name: 'Tema escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await expect(page.getByRole('button', { name: 'Tema claro' })).toBeVisible()
  await semViolacoes(page)

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await expect(page.getByRole('button', { name: 'Expandir barra lateral' })).toHaveAttribute('aria-expanded', 'false')

  // Abrir cálculo salvo com processo expande o bloco Processo automaticamente
  await page.getByRole('button', { name: 'Cálculos salvos' }).click()
  await page
    .getByRole('region', { name: 'Cálculos salvos', exact: true })
    .getByRole('button', { name: 'Abrir Alimentos de A. B. C. até 30/06/2025' })
    .click()
  await expect(page.getByLabel('Número do processo')).toBeVisible()
  await expect(page.getByLabel('Número do processo')).toHaveValue('5001234-56.2024.8.13.0024')
})
