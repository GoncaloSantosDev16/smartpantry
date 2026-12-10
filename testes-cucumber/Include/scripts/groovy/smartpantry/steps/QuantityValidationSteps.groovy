package smartpantry.steps

import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * Step definitions for PantryQuantityValidation.feature and
 * ShoppingListQuantityValidation.feature.
 *
 * The quantity fields are <input type="number"> with min/step. When the value
 * breaks those rules, the browser shows its own validation pop-up and does not
 * submit the form. Selenium cannot read the pop-up itself, so these steps check
 * the same thing through the Constraint Validation API (element.validity and
 * element.validationMessage), which is what the pop-up displays.
 *
 * Reused steps: PantryManagementSteps (product form and pantry checks) and
 * ShoppingListSteps (dashboard, open the list, items on the list, list error).
 */
public class QuantityValidationSteps {

    /** Estado de validação de um campo: [valid, rangeUnderflow, stepMismatch, validationMessage]. */
    private static List estadoDoCampo(String testId) {
        WebUI.waitForElementPresent(Suporte.porTestId(testId), Suporte.ESPERA)
        Object estado = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "']")
            if (!campo) { return null }
            var v = campo.validity
            return [v.valid, v.rangeUnderflow, v.stepMismatch, campo.validationMessage || '']
        ''', [testId])
        if (estado == null) {
            KeywordUtil.markFailedAndStop("The field '" + testId + "' is not on the page.")
        }
        return (List) estado
    }

    private static void verificarRejeitado(String testId, String motivo) {
        List estado = estadoDoCampo(testId)
        boolean valido = estado[0]
        boolean abaixoDoMinimo = estado[1]
        boolean passoErrado = estado[2]
        String mensagem = estado[3]

        if (valido) {
            Suporte.falhar("The browser accepted the value of '" + testId + "', but it should be rejected (" + motivo + ").")
            return
        }
        if (mensagem.trim().isEmpty()) {
            Suporte.falhar("The browser rejected '" + testId + "' but shows no validation message.")
        }
        if (motivo == 'below the minimum' && !abaixoDoMinimo) {
            Suporte.falhar("Expected '" + testId + "' to be below the minimum. Message: " + mensagem)
        }
        if (motivo == 'not a valid step' && !passoErrado) {
            Suporte.falhar("Expected '" + testId + "' to break the step. Message: " + mensagem)
        }
        KeywordUtil.logInfo("Browser validation pop-up for '" + testId + "': " + mensagem)
    }

    /** Muda o valor de um campo (input ou select) e avisa o Vue. */
    private static void mudarCampo(String testId, String valor) {
        WebUI.waitForElementPresent(Suporte.porTestId(testId), Suporte.ESPERA)
        WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "']")
            var setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set
            setter.call(campo, arguments[1])
            campo.dispatchEvent(new Event('input', { bubbles: true }))
            campo.dispatchEvent(new Event('change', { bubbles: true }))
        ''', [testId, valor])
    }

    // ------------------------------------------------------- product form

    @When("^I choose the product unit \"([^\"]*)\"\$")
    public void escolherUnidadeProduto(String unidade) {
        mudarCampo('select-unit', unidade)
    }

    @Then("^the product quantity field shows \"([^\"]*)\"\$")
    public void campoQuantidadeProduto(String esperado) {
        String valor = WebUI.getAttribute(Suporte.porTestId('input-quantity'), 'value')
        if (Double.parseDouble(valor) != Double.parseDouble(esperado)) {
            Suporte.falhar("Expected the quantity field to show " + esperado + " but it shows " + valor + ".")
        }
    }

    @Then("^the browser rejects the product quantity because it is \"(below the minimum|not a valid step)\"\$")
    public void quantidadeProdutoRejeitada(String motivo) {
        verificarRejeitado('input-quantity', motivo)
    }

    @Then("^the product quantity is accepted by the browser\$")
    public void quantidadeProdutoAceite() {
        // Depois de adicionar, o formulário é limpo; por isso verifica-se que não ficou erro do browser nem da app.
        WebUI.verifyElementNotPresent(Suporte.porTestId('error-quantity'), 2)
        if (!estadoDoCampo('input-quantity')[0]) {
            Suporte.falhar('The browser still rejects the product quantity.')
        }
    }

    @Then("^I see an error saying the quantity must be greater than zero\$")
    public void erroQuantidadeProduto() {
        WebUI.waitForElementVisible(Suporte.porTestId('error-quantity'), Suporte.ESPERA)
        WebUI.verifyElementVisible(Suporte.porTestId('error-quantity'))
    }

    // ------------------------------------------------------- shopping list

    @When("^I fill the shopping item \"([^\"]*)\" with quantity \"([^\"]*)\" and unit \"([^\"]*)\"\$")
    public void preencherItemLista(String nome, String quantidade, String unidade) {
        Suporte.escreverCampo('shopping-item-name', nome)
        mudarCampo('shopping-item-unit', unidade)
        Suporte.escreverCampo('shopping-item-qty', quantidade)
    }

    @When("^I choose the shopping item unit \"([^\"]*)\"\$")
    public void escolherUnidadeLista(String unidade) {
        mudarCampo('shopping-item-unit', unidade)
    }

    @When("^I try to add it to the shopping list\$")
    public void tentarAdicionarLista() {
        Suporte.clicar(Suporte.porTestId('shopping-item-add'))
    }

    @Then("^the browser rejects the shopping list quantity because it is \"(below the minimum|not a valid step)\"\$")
    public void quantidadeListaRejeitada(String motivo) {
        verificarRejeitado('shopping-item-qty', motivo)
    }

    @Then("^the shopping item quantity field shows \"([^\"]*)\"\$")
    public void campoQuantidadeLista(String esperado) {
        String valor = WebUI.getAttribute(Suporte.porTestId('shopping-item-qty'), 'value')
        if (Double.parseDouble(valor) != Double.parseDouble(esperado)) {
            Suporte.falhar("Expected the quantity field to show " + esperado + " but it shows " + valor + ".")
        }
    }

    @Then("^the shopping item \"([^\"]*)\" shows \"([^\"]*)\"\$")
    public void itemListaMostra(String nome, String texto) {
        String visto = Suporte.texto(Suporte.porCss("li[data-testid='shopping-item'][data-name='" + nome + "']"))
        if (!visto.contains(texto)) {
            Suporte.falhar("Expected '" + nome + "' to show '" + texto + "' but saw '" + visto + "'.")
        }
    }
}
