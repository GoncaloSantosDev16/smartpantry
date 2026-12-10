package smartpantry.steps

import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-14 (SCRUM-42) — Step definitions for RecipeCollections.feature.
 *
 * Reused steps:
 *   OnboardingSteps   -> "I have completed the onboarding"
 *   SavedRecipesSteps -> "a saved recipe ... exists", "I open the saved recipes screen",
 *                        "I open the saved recipe ...", "I see N saved recipes",
 *                        "I see the saved recipe ..."
 *
 * Collections are seeded straight into the IndexedDB table "collections"
 * (same technique as SavedRecipesSteps). The browser is opened and closed by Hooks.groovy.
 */
public class RecipeCollectionsSteps {

    // ------------------------------------------------------------- helpers

    private static TestObject filtro(String nome) {
        return Suporte.porCss("[data-testid='collection-filter'][data-name='" + nome + "']")
    }

    private static TestObject etiquetaDaReceita(String nome) {
        return Suporte.porCss("[data-testid='recipe-collection-chip'][data-name='" + nome + "']")
    }

    private static TestObject caixaDaColecao(String nome) {
        return Suporte.porCss("[data-testid='recipe-collection-option'][data-name='" + nome +
                "'] [data-testid='recipe-collection-checkbox']")
    }

    /**
     * Acrescenta uma coleção à tabela "collections". Se for dado o título de uma
     * receita, procura o id dessa receita na tabela "recipes" e junta-o à coleção.
     */
    private static void semearColecao(String nome, String tituloDaReceita) {
        WebUI.executeJavaScript('''
            window.__colecao = false
            var nome = arguments[0]
            var titulo = arguments[1]
            var pedido = indexedDB.open('smartpantry')
            pedido.onsuccess = function (evento) {
                var bd = evento.target.result
                var transacao = bd.transaction(['recipes', 'collections'], 'readwrite')
                var guardar = function (ids) {
                    transacao.objectStore('collections').add({
                        name: nome, recipeIds: ids, createdAt: new Date().toISOString()
                    })
                }
                if (!titulo) {
                    guardar([])
                } else {
                    var leitura = transacao.objectStore('recipes').getAll()
                    leitura.onsuccess = function () {
                        var receita = leitura.result.find(function (r) { return r.title === titulo })
                        if (!receita) { window.__colecao = 'sem-receita'; transacao.abort(); return }
                        guardar([receita.id])
                    }
                }
                transacao.oncomplete = function () { bd.close(); window.__colecao = true }
                transacao.onerror = function () { bd.close(); if (window.__colecao === false) window.__colecao = 'erro' }
            }
            pedido.onerror = function () { window.__colecao = 'erro' }
        ''', [nome, tituloDaReceita])

        for (int tentativa = 0; tentativa < 40; tentativa++) {
            Object estado = WebUI.executeJavaScript('return window.__colecao', null)
            if (estado == true) {
                return
            }
            if ('sem-receita'.equals(estado)) {
                Suporte.falhar('The recipe "' + tituloDaReceita + '" does not exist, so it cannot go in the collection.')
                return
            }
            if ('erro'.equals(estado)) {
                Suporte.falhar('Could not seed the collection "' + nome + '" into IndexedDB.')
                return
            }
            Thread.sleep(250)
        }
        Suporte.falhar('Timed out while seeding the collection "' + nome + '".')
    }

    private static void escreverNomeEGuardar(String nome) {
        WebUI.waitForElementVisible(Suporte.porTestId('collection-name-input'), Suporte.ESPERA)
        Suporte.escreverCampo('collection-name-input', nome)
        Suporte.clicar(Suporte.porTestId('collection-save'))
    }

    // ---------------------------------------------------------------- Given

    @Given("^a collection \"([^\"]*)\" exists\$")
    public void colecaoExiste(String nome) {
        semearColecao(nome, null)
    }

    @Given("^a collection \"([^\"]*)\" with the recipe \"([^\"]*)\" exists\$")
    public void colecaoComReceitaExiste(String nome, String titulo) {
        semearColecao(nome, titulo)
    }

    // ----------------------------------------------------------------- When

    @When("^I create the collection \"([^\"]*)\"\$")
    public void criarColecao(String nome) {
        WebUI.waitForElementClickable(Suporte.porTestId('collection-new'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('collection-new'))
        escreverNomeEGuardar(nome)
    }

    @When("^I filter by the collection \"([^\"]*)\"\$")
    public void filtrarPorColecao(String nome) {
        WebUI.waitForElementClickable(filtro(nome), Suporte.ESPERA)
        Suporte.clicar(filtro(nome))
        WebUI.verifyElementAttributeValue(filtro(nome), 'aria-pressed', 'true', Suporte.ESPERA)
    }

    @When("^I show all the saved recipes\$")
    public void mostrarTodas() {
        Suporte.clicar(Suporte.porTestId('collection-filter-all'))
        WebUI.verifyElementAttributeValue(Suporte.porTestId('collection-filter-all'), 'aria-pressed', 'true', Suporte.ESPERA)
    }

    @When("^I rename the selected collection to \"([^\"]*)\"\$")
    public void mudarNome(String nome) {
        WebUI.waitForElementClickable(Suporte.porTestId('collection-rename'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('collection-rename'))
        escreverNomeEGuardar(nome)
        WebUI.waitForElementNotPresent(Suporte.porTestId('collection-form'), Suporte.ESPERA)
    }

    @When("^I delete the selected collection\$")
    public void apagarColecao() {
        WebUI.waitForElementClickable(Suporte.porTestId('collection-delete'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('collection-delete'))
        WebUI.waitForElementClickable(Suporte.porTestId('collection-delete-confirm'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('collection-delete-confirm'))
        WebUI.verifyElementAttributeValue(Suporte.porTestId('collection-filter-all'), 'aria-pressed', 'true', Suporte.ESPERA)
    }

    @When("^I open the collections of the recipe\$")
    public void abrirColecoesDaReceita() {
        WebUI.waitForElementClickable(Suporte.porTestId('recipe-collections-button'), Suporte.ESPERA)
        Suporte.clicar(Suporte.porTestId('recipe-collections-button'))
        WebUI.waitForElementVisible(Suporte.porTestId('recipe-collections-panel'), Suporte.ESPERA)
    }

    @When("^I add the recipe to the collection \"([^\"]*)\"\$")
    public void juntarAColecao(String nome) {
        WebUI.waitForElementPresent(caixaDaColecao(nome), Suporte.ESPERA)
        if (!WebUI.verifyElementChecked(caixaDaColecao(nome), 1, com.kms.katalon.core.model.FailureHandling.OPTIONAL)) {
            Suporte.clicar(caixaDaColecao(nome))
        }
        WebUI.waitForElementPresent(etiquetaDaReceita(nome), Suporte.ESPERA)
    }

    @When("^I remove the recipe from the collection \"([^\"]*)\"\$")
    public void tirarDaColecao(String nome) {
        WebUI.waitForElementPresent(caixaDaColecao(nome), Suporte.ESPERA)
        if (WebUI.verifyElementChecked(caixaDaColecao(nome), 1, com.kms.katalon.core.model.FailureHandling.OPTIONAL)) {
            Suporte.clicar(caixaDaColecao(nome))
        }
        WebUI.waitForElementNotPresent(etiquetaDaReceita(nome), Suporte.ESPERA)
    }

    @When("^I create the collection \"([^\"]*)\" from the recipe\$")
    public void criarColecaoNaReceita(String nome) {
        WebUI.waitForElementVisible(Suporte.porTestId('recipe-collection-new-input'), Suporte.ESPERA)
        Suporte.escreverCampo('recipe-collection-new-input', nome)
        Suporte.clicar(Suporte.porTestId('recipe-collection-create'))
    }

    // ----------------------------------------------------------------- Then

    @Then("^I see the collection \"([^\"]*)\"\$")
    public void vejoColecao(String nome) {
        WebUI.verifyElementPresent(filtro(nome), Suporte.ESPERA)
    }

    @Then("^I do not see the collection \"([^\"]*)\"\$")
    public void naoVejoColecao(String nome) {
        WebUI.verifyElementNotPresent(filtro(nome), Suporte.ESPERA)
    }

    @Then("^the collection \"([^\"]*)\" is selected\$")
    public void colecaoSelecionada(String nome) {
        WebUI.verifyElementAttributeValue(filtro(nome), 'aria-pressed', 'true', Suporte.ESPERA)
    }

    @Then("^I see the empty collection message\$")
    public void mensagemColecaoVazia() {
        WebUI.verifyElementPresent(Suporte.porTestId('collection-empty'), Suporte.ESPERA)
    }

    @Then("^I see the collection error \"([^\"]*)\"\$")
    public void erroDaColecao(String mensagem) {
        WebUI.waitForElementPresent(Suporte.porTestId('collection-error'), Suporte.ESPERA)
        WebUI.verifyElementText(Suporte.porTestId('collection-error'), mensagem)
    }

    @Then("^the recipe is in the collection \"([^\"]*)\"\$")
    public void receitaNaColecao(String nome) {
        WebUI.verifyElementPresent(etiquetaDaReceita(nome), Suporte.ESPERA)
    }

    @Then("^the recipe is not in the collection \"([^\"]*)\"\$")
    public void receitaForaDaColecao(String nome) {
        WebUI.verifyElementNotPresent(etiquetaDaReceita(nome), Suporte.ESPERA)
    }
}
