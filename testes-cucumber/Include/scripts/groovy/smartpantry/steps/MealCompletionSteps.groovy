package smartpantry.steps

import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import groovy.json.JsonOutput
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-23 (SCRUM-166) — Step definitions para MealCompletion.feature.
 * Reutiliza os passos base de OnboardingSteps, SousChefSteps e StructuredRecipeSteps,
 * validando os data-testid de MealSummaryView.vue e RecipeDetailView.vue.
 */
public class MealCompletionSteps {

    private static final Map RECEITA_CONCLUSAO = [
        title          : 'Arroz salteado com ovos',
        description    : 'Receita simples para testar a conclusao da refeicao.',
        prepTimeMinutes: 5,
        cookTimeMinutes: 10,
        servings       : 2,
        ingredients    : [
            [name: 'Arroz', quantity: 200, unit: 'g'],
            [name: 'Ovos', quantity: 2, unit: 'un'],
        ],
        steps          : [
            [text: 'Saltear o arroz com os ovos.', timerSeconds: 300],
        ],
    ]

    private static void injetarMockReceita() {
        Map payload = [data: RECEITA_CONCLUSAO]
        WebUI.executeJavaScript(
            'window.__SMARTPANTRY_GENAI_MOCK__ = JSON.parse(arguments[0])',
            [JsonOutput.toJson(payload)]
        )
    }

    // ----------------------------------------------------------------- Given

    @Given("^the AI will return a recipe for meal completion tests\$")
    public void iaDevolveReceitaConclusao() {
        injetarMockReceita()
    }

    // ------------------------------------------------------------------ When

    @When("^I generate the meal completion recipe\$")
    public void gerarReceitaConclusao() {
        // Garante que o mock está ativo no window atual mesmo se o router tiver recarregado
        injetarMockReceita()
        WebUI.waitForElementPresent(Suporte.porTestId('sous-chef-generate'), Suporte.ESPERA)
        WebUI.scrollToElement(Suporte.porTestId('sous-chef-generate'), 2)
        WebUI.waitForElementClickable(Suporte.porTestId('sous-chef-generate'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('sous-chef-generate'))

        if (!WebUI.waitForElementPresent(Suporte.porTestId('recipe-detail'), Suporte.ESPERA)) {
            String erro = WebUI.verifyElementPresent(Suporte.porTestId('genai-error'), 1)
                ? WebUI.getText(Suporte.porTestId('genai-error'))
                : 'URL atual: ' + WebUI.getUrl()
            KeywordUtil.markFailed("A receita gerada não abriu após clicar em gerar. Detalhe: ${erro}")
        }
    }

    @When("^I uncheck the save recipe on finish option\$")
    public void desmarcarGuardarAoConcluir() {
        WebUI.waitForElementPresent(Suporte.porTestId('save-on-finish'), Suporte.ESPERA)
        WebUI.scrollToElement(Suporte.porTestId('save-on-finish'), 2)
        WebUI.waitForElementClickable(Suporte.porTestId('save-on-finish'), Suporte.ESPERA)
        if (WebUI.verifyElementChecked(Suporte.porTestId('save-on-finish'), 1)) {
            WebUI.click(Suporte.porTestId('save-on-finish'))
        }
    }

    @When("^I confirm the meal summary consumption\$")
    public void confirmarResumoRefeicao() {
        WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-confirm'), Suporte.ESPERA)
        WebUI.scrollToElement(Suporte.porTestId('meal-summary-confirm'), 2)
        WebUI.waitForElementClickable(Suporte.porTestId('meal-summary-confirm'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('meal-summary-confirm'))

        if (!WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-done'), Suporte.ESPERA)) {
            String erro = WebUI.verifyElementPresent(Suporte.porTestId('meal-summary-error'), 1)
                ? WebUI.getText(Suporte.porTestId('meal-summary-error'))
                : 'Sem mensagem de erro visível (URL: ' + WebUI.getUrl() + ')'
            KeywordUtil.markFailed("O resumo da refeição não concluiu após confirmar. Detalhe: ${erro}")
        }
    }

    @When("^I open the saved recipe from the meal summary screen\$")
    public void abrirReceitaGuardadaPeloResumo() {
        WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-open-recipe'), Suporte.ESPERA)
        WebUI.scrollToElement(Suporte.porTestId('meal-summary-open-recipe'), 2)
        WebUI.waitForElementClickable(Suporte.porTestId('meal-summary-open-recipe'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('meal-summary-open-recipe'))
        WebUI.waitForElementPresent(Suporte.porTestId('recipe-detail'), Suporte.ESPERA)
    }

    // ------------------------------------------------------------------ Then

    @Then("^the save recipe on finish checkbox is checked by default\$")
    public void verificarCheckboxGuardarMarcadaPorOmissao() {
        WebUI.waitForElementPresent(Suporte.porTestId('save-on-finish'), Suporte.ESPERA)
        WebUI.verifyElementChecked(Suporte.porTestId('save-on-finish'), Suporte.ESPERA)
    }

    @Then("^the save recipe on finish option is not shown\$")
    public void verificarOpcaoGuardarOculta() {
        WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-confirm'), Suporte.ESPERA)
        WebUI.verifyElementNotPresent(Suporte.porTestId('save-on-finish-option'), 2)
    }

    @Then("^I see the meal completion confirmation that the recipe was saved\$")
    public void verificarConfirmacaoReceitaGuardada() {
        WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-saved'), Suporte.ESPERA)
        String texto = WebUI.getText(Suporte.porTestId('meal-summary-saved'))
        if (!texto.contains('Receita guardada')) {
            KeywordUtil.markFailed("Expected saved confirmation text but got: '${texto}'")
        }
    }

    @Then("^I do not see the recipe saved confirmation on the meal summary\$")
    public void verificarSemConfirmacaoReceitaGuardada() {
        WebUI.verifyElementNotPresent(Suporte.porTestId('meal-summary-saved'), 2)
    }

    @Then("^I do not see a cooked counter on the meal summary\$")
    public void verificarSemContadorNoResumo() {
        WebUI.verifyElementNotPresent(Suporte.porTestId('meal-summary-times'), 2)
    }

    @Then("^I see that the recipe was cooked (\\d+) times?\$")
    public void verificarTextoContadorNoResumo(int vezes) {
        WebUI.waitForElementPresent(Suporte.porTestId('meal-summary-times'), Suporte.ESPERA)
        String texto = WebUI.getText(Suporte.porTestId('meal-summary-times'))
        String esperado = vezes == 1 ? '1 vez' : "${vezes} vezes"
        if (!texto.contains(esperado)) {
            KeywordUtil.markFailed("Expected '${esperado}' in summary times but got: '${texto}'")
        }
    }

    @Then("^the recipe detail shows a cooked count of (\\d+)\$")
    public void verificarContadorNoDetalheReceita(int vezes) {
        WebUI.waitForElementPresent(Suporte.porTestId('recipe-times-cooked'), Suporte.ESPERA)
        String countAttr = WebUI.getAttribute(Suporte.porTestId('recipe-times-cooked'), 'data-count')
        if (countAttr != String.valueOf(vezes)) {
            KeywordUtil.markFailed("Expected data-count='${vezes}' but got '${countAttr}'")
        }
    }
}