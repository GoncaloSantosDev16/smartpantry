package smartpantry.steps

import java.time.LocalDate

import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import groovy.json.JsonOutput
import io.cucumber.datatable.DataTable
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * SCRUM-170 — Step definitions for TransferPurchasedItems.feature (US-25).
 *
 * Reused steps: ShoppingListSteps (dashboard, open the list, reload, items on the
 * list), PantryManagementSteps (pantry checks) and ExpiringAlertSteps (highlight
 * and alert). Elements are located through the data-testid attributes of
 * ShoppingListDrawer.vue and ShoppingTransferPanel.vue.
 */
public class TransferPurchasedItemsSteps {

    private static String linha(String nome) {
        return "[data-testid='transfer-item'][data-name='" + nome + "']"
    }

    private static TestObject naLinha(String nome, String testId) {
        return Suporte.porCss(linha(nome) + " [data-testid='" + testId + "']")
    }

    private static TestObject naDespensa(String nome, String testId) {
        return Suporte.porCss("[data-testid='pantry-item'][data-name='" + nome + "'] [data-testid='" + testId + "']")
    }

    /** Muda um campo (input ou select) de uma linha e avisa o Vue. */
    private static void mudarCampo(String nome, String testId, String valor) {
        WebUI.waitForElementPresent(naLinha(nome, testId), Suporte.ESPERA)
        Object ok = WebUI.executeJavaScript('''
            var campo = document.querySelector(arguments[0] + " [data-testid='" + arguments[1] + "']")
            if (!campo) { return false }
            var setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set
            setter.call(campo, arguments[2])
            campo.dispatchEvent(new Event('input', { bubbles: true }))
            campo.dispatchEvent(new Event('change', { bubbles: true }))
            return campo.value === arguments[2]
        ''', [linha(nome), testId, valor])
        if (!ok) {
            KeywordUtil.markFailedAndStop("Could not set '" + testId + "' of '" + nome + "' to '" + valor + "'.")
        }
    }

    /** Corre um script sobre a tabela shoppingItems do IndexedDB e recarrega a app. */
    private static void alterarListaCompras(String corpo, String itensJson) {
        WebUI.executeJavaScript('''
            window.__listaPronta = false
            var itens = JSON.parse(arguments[0])
            var pedido = indexedDB.open('smartpantry')
            pedido.onsuccess = function (evento) {
                var bd = evento.target.result
                var transacao = bd.transaction('shoppingItems', 'readwrite')
                var tabela = transacao.objectStore('shoppingItems')
                ''' + corpo + '''
                transacao.oncomplete = function () { bd.close(); window.__listaPronta = true }
                transacao.onerror = function () { bd.close(); window.__listaPronta = true }
            }
            pedido.onerror = function () { window.__listaPronta = true }
        ''', [itensJson])

        for (int tentativa = 0; tentativa < 40; tentativa++) {
            if (WebUI.executeJavaScript('return window.__listaPronta === true', null)) {
                WebUI.refresh()
                WebUI.waitForPageLoad(Suporte.ESPERA)
                WebUI.waitForElementVisible(Suporte.porTestId('shopping-list-button'), Suporte.ESPERA)
                return
            }
            Thread.sleep(250)
        }
        KeywordUtil.markFailedAndStop('Could not prepare the shopping list in IndexedDB.')
    }

    // ----------------------------------------------------------------- Given

    @Given("^the shopping list has the items:\$")
    public void listaTemItens(DataTable tabela) {
        List<Map> itens = tabela.asMaps(String, String).collect { l ->
            [
                name     : l.name,
                quantity : Double.parseDouble(l.quantity),
                unit     : l.unit,
                checked  : (l.bought ?: '').trim().toLowerCase() in ['yes', 'true', 'sim'],
                createdAt: new Date().format("yyyy-MM-dd'T'HH:mm:ss"),
            ]
        }
        alterarListaCompras('''
            tabela.clear()
            itens.forEach(function (item) { tabela.add(item) })
        ''', JsonOutput.toJson(itens))
    }

    @Given("^nothing on the shopping list is bought\$")
    public void nadaComprado() {
        alterarListaCompras('''
            tabela.openCursor().onsuccess = function (e) {
                var cursor = e.target.result
                if (!cursor) { return }
                var item = cursor.value
                item.checked = false
                cursor.update(item)
                cursor.continue()
            }
        ''', '[]')
    }

    // ----------------------------------------------------------------- When

    @When("^I start transferring the bought items to the pantry\$")
    public void comecarTransferencia() {
        WebUI.waitForElementClickable(Suporte.porTestId('shopping-transfer-start'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('shopping-transfer-start'))
        WebUI.waitForElementPresent(Suporte.porTestId('shopping-transfer'), Suporte.ESPERA)
    }

    @When("^for \"([^\"]*)\" I set the category \"([^\"]*)\", the quantity \"([^\"]*)\" and the expiry in (\\d+) days?\$")
    public void definirTudo(String nome, String categoria, String quantidade, int dias) {
        mudarCampo(nome, 'transfer-item-category', categoria)
        mudarCampo(nome, 'transfer-item-qty', quantidade)
        mudarCampo(nome, 'transfer-item-expiration', LocalDate.now().plusDays(dias).toString())
    }

    @When("^for \"([^\"]*)\" I set the quantity \"([^\"]*)\"\$")
    public void definirQuantidade(String nome, String quantidade) {
        mudarCampo(nome, 'transfer-item-qty', quantidade)
    }

    @When("^for \"([^\"]*)\" I set the expiry in (-?\\d+) days?\$")
    public void definirValidade(String nome, int dias) {
        mudarCampo(nome, 'transfer-item-expiration', LocalDate.now().plusDays(dias).toString())
    }

    // SCRUM-178: a validade é obrigatória; preenche a de todas as linhas de uma vez.
    @When("^every item in the transfer expires in (\\d+) days?\$")
    public void todosExpiramEm(int dias) {
        String data = LocalDate.now().plusDays(dias).toString()
        List nomes = (List) WebUI.executeJavaScript('''
            return Array.prototype.map.call(
                document.querySelectorAll("[data-testid='transfer-item']"),
                function (linha) { return linha.getAttribute('data-name') })
        ''', null)
        if (nomes == null || nomes.isEmpty()) {
            Suporte.falhar('The transfer has no items.')
        }
        nomes.each { String nome -> mudarCampo(nome, 'transfer-item-expiration', data) }
    }

    @When("^I leave \"([^\"]*)\" out of the transfer\$")
    public void deixarDeFora(String nome) {
        Suporte.clicar(naLinha(nome, 'transfer-item-toggle'))
        WebUI.verifyElementAttributeValue(Suporte.porCss(linha(nome)), 'data-included', 'false', Suporte.ESPERA)
    }

    @When("^I confirm the transfer\$")
    public void confirmar() {
        WebUI.waitForElementClickable(Suporte.porTestId('shopping-transfer-confirm'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('shopping-transfer-confirm'))
        WebUI.waitForElementPresent(Suporte.porTestId('shopping-transfer-done'), Suporte.ESPERA)
    }

    @When("^I cancel the transfer\$")
    public void cancelar() {
        Suporte.clicar(Suporte.porTestId('shopping-transfer-cancel'))
        WebUI.waitForElementNotPresent(Suporte.porTestId('shopping-transfer'), Suporte.ESPERA)
    }

    // ----------------------------------------------------------------- Then

    @Then("^the transfer lists \"([^\"]*)\" and \"([^\"]*)\"\$")
    public void transferenciaLista(String a, String b) {
        WebUI.verifyElementPresent(Suporte.porCss(linha(a)), Suporte.ESPERA)
        WebUI.verifyElementPresent(Suporte.porCss(linha(b)), Suporte.ESPERA)
    }

    @Then("^the transfer does not list \"([^\"]*)\"\$")
    public void transferenciaNaoLista(String nome) {
        WebUI.verifyElementNotPresent(Suporte.porCss(linha(nome)), 2)
    }

    @Then("^the transfer proposes the quantity \"([^\"]*)\" \"([^\"]*)\" for \"([^\"]*)\"\$")
    public void transferenciaPropoe(String quantidade, String unidade, String nome) {
        String valor = WebUI.getAttribute(naLinha(nome, 'transfer-item-qty'), 'value')
        if (Double.parseDouble(valor) != Double.parseDouble(quantidade)) {
            Suporte.falhar("Expected " + quantidade + " for '" + nome + "' but saw " + valor + ".")
        }
        String unid = WebUI.getAttribute(naLinha(nome, 'transfer-item-unit'), 'value')
        if (unid != unidade) {
            Suporte.falhar("Expected the unit " + unidade + " for '" + nome + "' but saw " + unid + ".")
        }
    }

    @Then("^I see a transfer error on \"([^\"]*)\"\$")
    public void vejoErro(String nome) {
        WebUI.waitForElementVisible(naLinha(nome, 'transfer-item-error'), Suporte.ESPERA)
        WebUI.verifyElementVisible(naLinha(nome, 'transfer-item-error'))
    }

    @Then("^I cannot confirm the transfer\$")
    public void naoPossoConfirmar() {
        WebUI.verifyElementHasAttribute(Suporte.porTestId('shopping-transfer-confirm'), 'disabled', Suporte.ESPERA)
    }

    @Then("^I cannot transfer items to the pantry\$")
    public void naoPossoTransferir() {
        WebUI.verifyElementNotPresent(Suporte.porTestId('shopping-transfer-start'), 2)
    }

    @Then("^the product \"([^\"]*)\" is in the category \"([^\"]*)\"\$")
    public void produtoNaCategoria(String nome, String categoria) {
        String texto = Suporte.texto(naDespensa(nome, 'pantry-item-category'))
        if (!texto.contains(categoria)) {
            Suporte.falhar("Expected '" + nome + "' in the category " + categoria + " but saw '" + texto + "'.")
        }
    }

    @Then("^the product \"([^\"]*)\" expires in (\\d+) days?\$")
    public void produtoExpiraEm(String nome, int dias) {
        String esperado = dias == 1 ? 'Expira amanhã' : (dias == 0 ? 'Expira hoje' : 'Expira em ' + dias + ' dias')
        String texto = Suporte.texto(naDespensa(nome, 'pantry-item-expiry')).trim()
        if (!texto.contains(esperado)) {
            Suporte.falhar("Expected '" + esperado + "' for '" + nome + "' but saw '" + texto + "'.")
        }
    }
}
