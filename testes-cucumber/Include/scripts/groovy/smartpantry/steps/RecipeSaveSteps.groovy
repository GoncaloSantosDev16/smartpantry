package smartpantry.steps

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * SCRUM-99 — Step definitions for recipes-guardar.feature (US-13).
 *
 * The browser is opened and closed by Hooks.groovy, and the onboarding step
 * ("I have completed the onboarding") lives in OnboardingSteps.groovy. Elements
 * are located through the data-testid attributes of RecipeDetailView.vue.
 *
 * "I open a generated recipe" uses the development-only route /receitas/demo,
 * which opens a sample recipe in the same format the GenAI Sous-Chef returns.
 */
public class RecipeSaveSteps {

    // ----------------------------------------------------------------- Given / When

    @Given("^I open a generated recipe\$")
    public void iOpenAGeneratedRecipe() {
        WebUI.navigateToUrl(Suporte.BASE_URL + '/receitas/demo')
        WebUI.waitForElementPresent(Suporte.porTestId('recipe-title'), Suporte.ESPERA)
    }

    @When("^I save the recipe\$")
    public void iSaveTheRecipe() {
        WebUI.waitForElementClickable(Suporte.porTestId('save-recipe'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('save-recipe'))

        // Guardar é assíncrono (IndexedDB) e no fim o URL passa de /receitas/preview para
        // /receitas/<id>. Sem esperar, um "reload" logo a seguir recarregava a pré-visualização,
        // que já não existe, e a app voltava ao início.
        long limite = System.currentTimeMillis() + Suporte.ESPERA * 1000L
        while (System.currentTimeMillis() < limite) {
            if (WebUI.getUrl() ==~ /.*\/receitas\/\d+.*/) {
                Suporte.esperarPresente(Suporte.porTestId('saved-badge'))
                return
            }
            if (WebUI.waitForElementPresent(Suporte.porTestId('save-error'), 0, FailureHandling.OPTIONAL)) {
                Suporte.falhar('Saving the recipe failed: ' + Suporte.texto(Suporte.porTestId('save-error')))
            }
            Thread.sleep(250)
        }
        Suporte.falhar('The recipe was not saved: the page stayed on ' + WebUI.getUrl() + '.')
    }

    // Não se reutiliza "I reload the app" (ShoppingListSteps): esse passo espera pelo
    // botão da lista de compras, que só existe na página inicial.
    @When("^I reload the recipe page\$")
    public void iReloadTheRecipePage() {
        WebUI.refresh()
        WebUI.waitForPageLoad(Suporte.ESPERA)
        Suporte.esperarPresente(Suporte.porTestId('recipe-title'))
    }

    // ----------------------------------------------------------------------- Then

    @Then("^I see the recipe details\$")
    public void iSeeTheRecipeDetails() {
        WebUI.verifyElementPresent(Suporte.porTestId('recipe-title'), Suporte.ESPERA)

        int ingredientes = WebUI.findWebElements(Suporte.porTestId('recipe-ingredient'), Suporte.ESPERA).size()
        int passos = WebUI.findWebElements(Suporte.porTestId('recipe-step'), Suporte.ESPERA).size()

        if (ingredientes == 0) {
            Suporte.falhar('The recipe has no ingredients on screen.')
        }
        if (passos == 0) {
            Suporte.falhar('The recipe has no steps on screen.')
        }
    }

    @Then("^the recipe is not saved yet\$")
    public void theRecipeIsNotSavedYet() {
        WebUI.verifyElementPresent(Suporte.porTestId('save-recipe'), Suporte.ESPERA)
        WebUI.verifyElementNotPresent(Suporte.porTestId('saved-badge'), 2)
    }

    @Then("^the recipe is marked as saved\$")
    public void theRecipeIsMarkedAsSaved() {
        WebUI.verifyElementPresent(Suporte.porTestId('saved-badge'), Suporte.ESPERA)
        WebUI.verifyElementNotPresent(Suporte.porTestId('save-recipe'), 2)
        WebUI.verifyElementNotPresent(Suporte.porTestId('save-error'), 2)
    }

    @Then("^the recipe \"([^\"]*)\" is still saved\$")
    public void theRecipeIsStillSaved(String titulo) {
        // Depois de guardar o URL passa a /receitas/<id>; ao recarregar a receita
        // é lida do IndexedDB, por isso isto prova que ficou gravada.
        WebUI.waitForElementPresent(Suporte.porTestId('recipe-title'), Suporte.ESPERA)
        WebUI.verifyElementText(Suporte.porTestId('recipe-title'), titulo)
        WebUI.verifyElementPresent(Suporte.porTestId('saved-badge'), Suporte.ESPERA)
    }
}
