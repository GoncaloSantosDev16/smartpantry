package smartpantry.steps

import com.kms.katalon.core.configuration.RunConfiguration
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-07 / US-08 — Leitura de código de barras (imagem e câmara) com entrada manual.
 *
 * As imagens dos códigos estão em Include/resources. O Open Food Facts é simulado
 * com window.__SMARTPANTRY_OFF_MOCK__ (só existe em npm run dev).
 * Os passos do formulário (validade, quantidade, submeter) vêm do PantryManagementSteps.
 */
public class BarcodeLookupSteps {

    /** Produtos simulados: código -> dados. Reaplicado antes de cada leitura. */
    private static Map produtos = [:]

    private static void aplicarMock() {
        WebUI.executeJavaScript('window.__SMARTPANTRY_OFF_MOCK__ = JSON.parse(arguments[0])',
            [groovy.json.JsonOutput.toJson(produtos)])
    }

    private static String valorDoCampo(String testId) {
        Object valor = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "']")
            return campo ? campo.value : null
        ''', [testId])
        if (valor == null) {
            Suporte.falhar("O campo '" + testId + "' não existe.")
        }
        return String.valueOf(valor)
    }

    // ---------------------------------------------------------------- Given

    @Given("^the product database knows the barcode \"([^\"]*)\" as \"([^\"]*)\" with quantity \"([^\"]*)\" in the category \"([^\"]*)\"\$")
    public void produtoConhecido(String codigo, String nome, String quantidade, String categoria) {
        produtos = [(codigo): [name: nome, quantity: quantidade, category: categoria]]
        aplicarMock()
    }

    @Given("^the browser denies access to the camera\$")
    public void cameraRecusada() {
        WebUI.executeJavaScript('''
            Object.defineProperty(navigator, 'mediaDevices', {
                configurable: true,
                value: {
                    getUserMedia: function () {
                        return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
                    }
                }
            })
        ''', null)
    }

    // ----------------------------------------------------------------- When

    @When("^I read the barcode from the image \"([^\"]*)\"\$")
    public void lerImagem(String ficheiro) {
        File imagem = new File(RunConfiguration.getProjectDir(), 'Include/resources/' + ficheiro)
        if (!imagem.exists()) {
            Suporte.falhar('A imagem de teste não existe: ' + imagem.getCanonicalPath())
        }
        aplicarMock()

        Suporte.clicar(Suporte.porTestId('tab-upload'))
        Suporte.esperarPresente(Suporte.porTestId('upload-input'))
        // O input do ficheiro está escondido (abre o seletor nativo); para o WebDriver
        // lhe poder enviar o caminho, fica visível durante o teste.
        WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='upload-input']")
            if (campo) { campo.classList.remove('hidden'); campo.style.display = 'block' }
        ''', null)
        WebUI.uploadFile(Suporte.porTestId('upload-input'), imagem.getCanonicalPath())

        // A pré-visualização aparece e o botão "Ler Código" fica disponível
        Suporte.clicar(Suporte.porTestId('btn-scan-image'))

        // Termina com o resultado da pesquisa (código lido) ou com um erro na imagem
        for (int i = 0; i < 60; i++) {
            Object fim = WebUI.executeJavaScript('''
                return !!document.querySelector("[data-testid='lookup-result']") ||
                       !!document.querySelector("[data-testid='upload-error']")
            ''', null)
            if (fim == true) {
                return
            }
            WebUI.delay(0.25)
        }
        Suporte.falhar("A leitura da imagem '" + ficheiro + "' não terminou.")
    }

    @When("^I start the camera scanner\$")
    public void abrirCamara() {
        Suporte.clicar(Suporte.porTestId('tab-camera'))
        Suporte.clicar(Suporte.porTestId('btn-start-camera'))
    }

    // ----------------------------------------------------------------- Then

    @Then("^I am told the product \"([^\"]*)\" was found\$")
    public void produtoEncontrado(String nome) {
        Suporte.esperarPresente(Suporte.porCss("[data-testid='lookup-result'][data-status='found']"))
        String texto = Suporte.texto(Suporte.porTestId('lookup-result'))
        if (!texto.contains(nome)) {
            Suporte.falhar("A mensagem devia indicar o produto '" + nome + "' e diz '" + texto + "'.")
        }
    }

    @Then("^I am told the barcode \"([^\"]*)\" is not in the product database\$")
    public void codigoDesconhecido(String codigo) {
        Suporte.esperarPresente(Suporte.porCss("[data-testid='lookup-result'][data-status='not-found']"))
        String texto = Suporte.texto(Suporte.porTestId('lookup-result'))
        if (!texto.contains(codigo)) {
            Suporte.falhar("A mensagem devia indicar o código '" + codigo + "' e diz '" + texto + "'.")
        }
    }

    @Then("^the product form has the name \"([^\"]*)\"\$")
    public void nomeNoFormulario(String nome) {
        String valor = valorDoCampo('input-name')
        if (valor != nome) {
            Suporte.falhar("O nome no formulário devia ser '" + nome + "' e é '" + valor + "'.")
        }
    }

    @Then("^the product form has the quantity \"([^\"]*)\" and the unit \"([^\"]*)\"\$")
    public void quantidadeNoFormulario(String quantidade, String unidade) {
        String q = valorDoCampo('input-quantity')
        String u = valorDoCampo('select-unit')
        if (q != quantidade || u != unidade) {
            Suporte.falhar("Esperava " + quantidade + " " + unidade + " no formulário e vi " + q + " " + u + ".")
        }
    }

    @Then("^the product form has the category \"([^\"]*)\"\$")
    public void categoriaNoFormulario(String categoria) {
        String valor = valorDoCampo('input-category')
        if (valor != categoria) {
            Suporte.falhar("A categoria no formulário devia ser '" + categoria + "' e é '" + valor + "'.")
        }
    }

    @Then("^I see an error saying no barcode was found in the image\$")
    public void semCodigo() {
        Suporte.esperarPresente(Suporte.porTestId('upload-error'))
        String texto = Suporte.texto(Suporte.porTestId('upload-error'))
        if (!texto.contains('Nenhum código')) {
            Suporte.falhar("O erro devia dizer que não há código na imagem e diz '" + texto + "'.")
        }
    }

    @Then("^I see an error saying camera access was denied\$")
    public void camaraRecusada() {
        Suporte.esperarPresente(Suporte.porTestId('erro-camara'))
        String texto = Suporte.texto(Suporte.porTestId('erro-camara'))
        if (!texto.contains('recusado')) {
            Suporte.falhar("O erro devia dizer que o acesso à câmara foi recusado e diz '" + texto + "'.")
        }
    }

    @Then("^I can still fill in the product manually\$")
    public void entradaManualDisponivel() {
        // US-08: o formulário manual continua disponível para preencher à mão
        WebUI.verifyElementVisible(Suporte.porTestId('input-name'))
        Object editavel = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='input-name']")
            return !!campo && !campo.disabled && !campo.readOnly
        ''', null)
        if (editavel != true) {
            Suporte.falhar('O campo do nome não está disponível para a entrada manual.')
        }
        WebUI.verifyElementVisible(Suporte.porTestId('btn-add-item'))
    }
}
