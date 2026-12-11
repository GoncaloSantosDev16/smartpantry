package smartpantry.steps

import java.time.LocalDate

import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-03 / US-04 — Pantry management (add, validate, edit, cancel, remove with
 * confirmation, filter by category).
 *
 * Os elementos são localizados pelos data-testid da HomeView.
 * O browser é aberto e fechado pelo Hooks.groovy; o onboarding vem do OnboardingSteps
 * e a remoção ("I remove the product … from the pantry") do ExpiringAlertSteps.
 */
public class PantryManagementSteps {

    // ------------------------------------------------------------- helpers

    private static TestObject nameInList(String name) {
        return Suporte.porCss("[data-testid='pantry-item'][data-name='" + name + "'] [data-testid='pantry-item-name']")
    }

    private static TestObject itemAction(String name, String testId) {
        return Suporte.porCss("[data-testid='pantry-item'][data-name='" + name + "'] [data-testid='" + testId + "']")
    }

    private static void waitForForm() {
        WebUI.waitForElementVisible(Suporte.porTestId('input-name'), Suporte.ESPERA)
    }

    private static void verifyCreateMode() {
        String title = Suporte.texto(Suporte.porTestId('form-title'))
        if (!title.contains('Novo Ingrediente')) {
            Suporte.falhar("O formulário devia estar em modo de criação, mas o título é '" + title + "'.")
        }
        WebUI.verifyElementNotPresent(Suporte.porTestId('btn-cancel-edit'), 3)
    }

    // ---------------------------------------------------------------- Given

    @Given("^the pantry has the product \"([^\"]*)\"\$")
    public void pantryHasProduct(String name) {
        waitForForm()
        Suporte.escreverCampo('input-name', name)
        // SCRUM-178: a validade é obrigatória
        Suporte.escreverCampo('item-expiration', LocalDate.now().plusDays(30).toString())
        Suporte.clicar(Suporte.porTestId('btn-add-item'))
        Suporte.esperarPresente(nameInList(name))
    }

    @Given("^the pantry has the product \"([^\"]*)\" in the category \"([^\"]*)\"\$")
    public void pantryHasProductInCategory(String name, String category) {
        waitForForm()
        Suporte.escreverCampo('input-name', name)
        Suporte.escreverCampo('input-category', category)
        Suporte.escreverCampo('item-expiration', LocalDate.now().plusDays(30).toString())
        Suporte.clicar(Suporte.porTestId('btn-add-item'))
        Suporte.esperarPresente(nameInList(name))
        String shown = Suporte.texto(itemAction(name, 'pantry-item-category'))
        if (shown != category) {
            Suporte.falhar("'" + name + "' devia ficar na categoria '" + category + "' e ficou em '" + shown + "'.")
        }
    }

    // ----------------------------------------------------------------- When

    @When("^I fill in the product name with \"([^\"]*)\"\$")
    public void fillName(String name) {
        waitForForm()
        Suporte.escreverCampo('input-name', name)
    }

    @When("^I choose the category \"([^\"]*)\"\$")
    public void chooseCategory(String category) {
        // A categoria é um campo de texto com sugestões (datalist)
        Suporte.escreverCampo('input-category', category)
    }

    @When("^I set the product quantity to \"([^\"]*)\"\$")
    public void setQuantity(String quantity) {
        Suporte.escreverCampo('input-quantity', quantity)
    }

    // SCRUM-178: a validade é obrigatória e não pode ser anterior a hoje.
    // Aceita "I set ..." e "set ..." (o ManualEntryFallback.feature escreve sem "I").
    @When("^(?:I )?set the product expiry date to (-?\\d+) days? from today\$")
    public void setExpiry(int days) {
        Suporte.escreverCampo('item-expiration', LocalDate.now().plusDays(days).toString())
    }

    @When("^I submit the product form\$")
    public void submitForm() {
        Suporte.clicar(Suporte.porTestId('btn-add-item'))
    }

    @When("^I submit the product form without a name\$")
    public void submitWithoutName() {
        waitForForm()
        Suporte.escreverCampo('input-name', '')
        Suporte.clicar(Suporte.porTestId('btn-add-item'))
    }

    @When("^I edit the product \"([^\"]*)\"\$")
    public void editProduct(String name) {
        Suporte.clicar(itemAction(name, 'btn-edit-item'))
        WebUI.waitForElementPresent(Suporte.porTestId('btn-cancel-edit'), Suporte.ESPERA)
    }

    // US-04: remover pede confirmação
    @When("^I ask to remove the product \"([^\"]*)\"\$")
    public void askToRemove(String name) {
        Suporte.clicar(itemAction(name, 'btn-remove-item'))
    }

    @When("^I confirm the removal\$")
    public void confirmRemoval() {
        Suporte.clicar(Suporte.porTestId('btn-confirm-remove'))
    }

    @When("^I cancel the removal\$")
    public void cancelRemoval() {
        Suporte.clicar(Suporte.porTestId('btn-cancel-remove'))
        WebUI.verifyElementNotPresent(Suporte.porTestId('remove-confirmation'), Suporte.ESPERA)
    }

    // US-04: filtro por categoria ("Todas" mostra tudo)
    @When("^I filter the pantry by the category \"([^\"]*)\"\$")
    public void filterByCategory(String category) {
        String valor = category == 'Todas' ? 'all' : category
        Suporte.clicar(Suporte.porCss("[data-testid='category-filter-option'][data-category='" + valor + "']"))
        Object ativo = WebUI.executeJavaScript('''
            var b = document.querySelector("[data-testid='category-filter-option'][data-category='" + arguments[0] + "']")
            return !!b && b.getAttribute('aria-pressed') === 'true'
        ''', [valor])
        if (ativo != true) {
            Suporte.falhar("O filtro '" + category + "' não ficou ativo.")
        }
    }

    @When("^I cancel the edit\$")
    public void cancelEdit() {
        Suporte.clicar(Suporte.porTestId('btn-cancel-edit'))
    }

    // ----------------------------------------------------------------- Then

    @Then("^the pantry lists the product \"([^\"]*)\"\$")
    public void pantryListsProduct(String name) {
        // "Presente" e não "visível": com a lista de compras aberta, a gaveta tapa a despensa.
        Suporte.esperarPresente(nameInList(name))
    }

    @Then("^the pantry lists the product \"([^\"]*)\" with quantity \"([^\"]*)\"\$")
    public void pantryListsProductWithQuantity(String name, String quantity) {
        Suporte.esperarPresente(nameInList(name))
        String shown = Suporte.texto(itemAction(name, 'pantry-item-qty')).trim()
        if (!shown.startsWith(quantity + ' ')) {
            Suporte.falhar("Esperava a quantidade " + quantity + " em '" + name + "' e vi '" + shown + "'.")
        }
    }

    @Then("^the pantry (?:no longer lists|does not list) the product \"([^\"]*)\"(?: yet)?\$")
    public void pantryNoLongerLists(String name) {
        WebUI.verifyElementNotPresent(nameInList(name), Suporte.ESPERA)
    }

    @Then("^I am asked to confirm the removal of \"([^\"]*)\"\$")
    public void askedToConfirmRemoval(String name) {
        Suporte.esperarPresente(itemAction(name, 'remove-confirmation'))
        // Ainda não foi removido: só depois de confirmar
        Suporte.esperarPresente(nameInList(name))
    }

    @Then("^I see an error saying the expiry date is required\$")
    public void expiryRequiredError() {
        String texto = Suporte.texto(Suporte.porTestId('error-expiration'))
        if (!texto.contains('obrigatória')) {
            Suporte.falhar("The expiry error should say it is required but says '" + texto + "'.")
        }
    }

    @Then("^the past expiry date is rejected\$")
    public void pastExpiryRejected() {
        // O campo tem min = hoje: o browser bloqueia o formulário. Se o browser deixar
        // passar, tem de ser a app a mostrar o erro. Qualquer um dos dois serve.
        Object bloqueado = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='item-expiration']")
            var erro = document.querySelector("[data-testid='error-expiration']")
            return (!!campo && !campo.checkValidity()) || (!!erro && erro.textContent.indexOf('anterior') >= 0)
        ''', null)
        if (bloqueado != true) {
            Suporte.falhar('A past expiry date was accepted.')
        }
    }

    @Then("^I see an error saying the product name is required\$")
    public void nameRequiredError() {
        TestObject error = Suporte.porTestId('error-name')
        WebUI.waitForElementVisible(error, Suporte.ESPERA)
        if (!Suporte.texto(error).contains('obrigatório')) {
            Suporte.falhar('A mensagem de erro não indica que o nome é obrigatório.')
        }
    }

    @Then("^the product form is back in create mode\$")
    public void formInCreateMode() {
        verifyCreateMode()
    }

    @Then("^the product form is cleared and back in create mode\$")
    public void formClearedInCreateMode() {
        verifyCreateMode()
        WebUI.verifyElementAttributeValue(Suporte.porTestId('input-name'), 'value', '', 3)
    }
}
