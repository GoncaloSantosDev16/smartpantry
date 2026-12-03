package smartpantry.steps

import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import groovy.json.JsonOutput
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-18 (SCRUM-154) — Step definitions para StructuredRecipe.feature.
 * Reutiliza os passos base de OnboardingSteps, RecipeSuggestionsSteps,
 * SousChefSteps e SavedRecipesSteps, respeitando os data-testid existentes
 * em RecipeDetailView.vue.
 */
public class StructuredRecipeSteps {

    private static final Map RECEITA_ESTRUTURADA = [
        title          : 'Arroz cremoso com ovos',
        description    : 'Uma receita completa com tempos, doses e passos cronometrados.',
        prepTimeMinutes: 10,
        cookTimeMinutes: 15,
        servings       : 2,
        ingredients    : [
            [name: 'Arroz', quantity: 200, unit: 'g'],
            [name: 'Ovos', quantity: 2, unit: 'un'],
        ],
        steps          : [
            [text: 'Coze o arroz em lume brando.', timerSeconds: 900],
            [text: 'Envolve os ovos batidos até ficarem cremosos.', timerSeconds: null],
        ],
    ]

    private static final Map RECEITA_INVALIDA = [
        title          : 'Receita incompleta',
        prepTimeMinutes: -5,
        cookTimeMinutes: 0,
        servings       : 0,
        ingredients    : [],
        steps          : [],
    ]

    private static void definirMockIA(Map payload) {
        WebUI.executeJavaScript(
            'window.__SMARTPANTRY_GENAI_MOCK__ = JSON.parse(arguments[0])',
            [JsonOutput.toJson(payload)]
        )
    }

    private static TestObject passoPorIndice(int indice) {
        String xpath = "(//*[@data-testid='recipe-step'])[" + indice + "]"
        TestObject obj = new TestObject(xpath)
        obj.addProperty('xpath', ConditionType.EQUALS, xpath)
        return obj
    }

    private static TestObject timerDoPasso(int indice) {
        String xpath = "(//*[@data-testid='recipe-step'])[" + indice + "]//*[@data-testid='recipe-step-timer']"
        TestObject obj = new TestObject(xpath)
        obj.addProperty('xpath', ConditionType.EQUALS, xpath)
        return obj
    }

    // ----------------------------------------------------------------- Given

    @Given("^the AI will return a structured recipe with times, servings, and step timers\$")
    public void iaDevolveReceitaEstruturada() {
        definirMockIA([data: RECEITA_ESTRUTURADA])
    }

    @Given("^the AI will return an invalid structured recipe without steps\$")
    public void iaDevolveReceitaInvalida() {
        definirMockIA([data: RECEITA_INVALIDA])
    }

    // ------------------------------------------------------------------ When

    @When("^I save the generated structured recipe\$")
    public void guardarReceitaGerada() {
        WebUI.waitForElementClickable(Suporte.porTestId('save-recipe'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('save-recipe'))
        WebUI.waitForElementPresent(Suporte.porTestId('saved-badge'), Suporte.ESPERA)
    }

    @When("^I click to finish and cook the generated recipe\$")
    public void concluirReceitaGerada() {
        WebUI.waitForElementClickable(Suporte.porTestId('finish-recipe'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('finish-recipe'))
    }

    // ------------------------------------------------------------------ Then

    @Then("^I see the structured recipe title \"([^\"]*)\"\$")
    public void verificarTituloEstruturado(String titulo) {
        WebUI.waitForElementPresent(Suporte.porTestId('recipe-title'), Suporte.ESPERA)
        WebUI.verifyElementText(Suporte.porTestId('recipe-title'), titulo)
        WebUI.verifyElementPresent(Suporte.porTestId('recipe-source-genai'), Suporte.ESPERA)
    }

    @Then("^I see the prep time \"([^\"]*)\", cook time \"([^\"]*)\", and total time \"([^\"]*)\"\$")
    public void verificarTempos(String prep, String cook, String total) {
        String prepAtual = WebUI.getText(Suporte.porTestId('recipe-prep-time'))
        String cookAtual = WebUI.getText(Suporte.porTestId('recipe-cook-time'))
        String totalAtual = WebUI.getText(Suporte.porTestId('recipe-total-time'))

        if (!prepAtual.contains(prep)) {
            KeywordUtil.markFailed("Expected prep time '${prep}' but got '${prepAtual}'")
        }
        if (!cookAtual.contains(cook)) {
            KeywordUtil.markFailed("Expected cook time '${cook}' but got '${cookAtual}'")
        }
        if (!totalAtual.contains(total)) {
            KeywordUtil.markFailed("Expected total time '${total}' but got '${totalAtual}'")
        }
    }

    @Then("^I see the recipe servings \"([^\"]*)\"\$")
    public void verificarDoses(String doses) {
        String atual = WebUI.getText(Suporte.porTestId('recipe-servings'))
        if (!atual.contains(doses)) {
            KeywordUtil.markFailed("Expected servings '${doses}' but got '${atual}'")
        }
    }

    @Then("^I see (\\d+) structured ingredients and (\\d+) numbered steps\$")
    public void verificarContagemIngredientesEPassos(int numIngredientes, int numPassos) {
        def ingredientes = WebUI.findWebElements(Suporte.porTestId('recipe-ingredient'), Suporte.ESPERA)
        def passos = WebUI.findWebElements(Suporte.porTestId('recipe-step'), Suporte.ESPERA)

        if (ingredientes.size() != numIngredientes) {
            KeywordUtil.markFailed("Expected ${numIngredientes} ingredients but found ${ingredientes.size()}")
        }
        if (passos.size() != numPassos) {
            KeywordUtil.markFailed("Expected ${numPassos} steps but found ${passos.size()}")
        }
    }

    @Then("^step (\\d+) shows a timer of \"([^\"]*)\"\$")
    public void verificarTemporizadorDoPasso(int indicePasso, String tempoEsperado) {
        WebUI.waitForElementPresent(passoPorIndice(indicePasso), Suporte.ESPERA)
        String timerTexto = WebUI.getText(timerDoPasso(indicePasso))
        if (!timerTexto.contains(tempoEsperado)) {
            KeywordUtil.markFailed("Expected step ${indicePasso} timer '${tempoEsperado}' but got '${timerTexto}'")
        }
    }

    @Then("^I remain on the Sous-Chef screen\$")
    public void permaneceNoSousChef() {
        WebUI.verifyElementPresent(Suporte.porTestId('sous-chef-view'), Suporte.ESPERA)
        WebUI.verifyElementNotPresent(Suporte.porTestId('recipe-detail'), 2)
    }

    @Then("^the generated recipe is marked as saved\$")
    public void receitaGeradaMarcadaComoGuardada() {
        WebUI.verifyElementPresent(Suporte.porTestId('saved-badge'), Suporte.ESPERA)
        WebUI.verifyElementNotPresent(Suporte.porTestId('save-recipe'), 2)
    }

    @Then("^I am taken to the meal summary screen for the recipe\$")
    public void redirecionadoParaResumoRefeicao() {
        WebUI.delay(1)
        String urlAtual = WebUI.getUrl()
        if (!urlAtual.contains('/resumo')) {
            KeywordUtil.markFailed("Expected URL to contain '/resumo' but was: ${urlAtual}")
        }
    }
}
