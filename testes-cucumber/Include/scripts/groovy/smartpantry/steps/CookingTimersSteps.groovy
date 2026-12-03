package smartpantry.steps

import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import groovy.json.JsonOutput
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-20 (SCRUM-48) — Step definitions for CookingTimers.feature.
 *
 * Reused steps:
 *   OnboardingSteps      -> "I have completed the onboarding"
 *   SavedRecipesSteps    -> "I open the saved recipes screen", "I open the saved recipe ..."
 *   CookingCarouselSteps -> "I start cooking", "I go to the next cooking step",
 *                           "I go back to the previous cooking step",
 *                           "I see cooking step N of M", "the cooking step has no timer" (US-19)
 *
 * The timer exposes its state in data-status (idle | running | paused | done) and
 * the seconds left in data-remaining. The browser is opened and closed by Hooks.groovy.
 */
public class CookingTimersSteps {

    private static final Map<String, String> ESTADOS = [
        stopped: 'idle', running: 'running', paused: 'paused', done: 'done',
    ]

    // ------------------------------------------------------------- helpers

    private static TestObject temporizador() {
        return Suporte.porTestId('step-timer')
    }

    private static TestObject temporizadorNaBarra(int passo) {
        return Suporte.porCss("[data-testid='running-timer'][data-step='" + passo + "']")
    }

    private static int segundosQueFaltam() {
        WebUI.waitForElementPresent(temporizador(), Suporte.ESPERA)
        return Integer.parseInt(WebUI.getAttribute(temporizador(), 'data-remaining'))
    }

    private static void esperarEstado(String estado) {
        WebUI.verifyElementAttributeValue(temporizador(), 'data-status', estado, Suporte.ESPERA)
    }

    /** Guarda a receita "Ovo cozido" (com tempos curtos) na tabela "recipes". */
    private static void semearReceitaComTempos() {
        Map receita = [
            source         : 'genai',
            title          : 'Ovo cozido',
            description    : 'Receita de teste com temporizadores curtos',
            prepTimeMinutes: 1,
            cookTimeMinutes: 1,
            servings       : 1,
            ingredients    : [[name: 'Ovos', quantity: 1, unit: 'un']],
            steps          : [
                [text: 'Põe a água a ferver.', timerSeconds: null],
                [text: 'Coze o ovo.', timerSeconds: 3],
                [text: 'Arrefece o ovo em água fria.', timerSeconds: 60],
            ],
            savedAt        : java.time.Instant.now().toString(),
            timesCooked    : 0,
        ]

        WebUI.executeJavaScript('''
            window.__receitaComTempos = false
            var receita = JSON.parse(arguments[0])
            var pedido = indexedDB.open('smartpantry')
            pedido.onsuccess = function (evento) {
                var bd = evento.target.result
                var transacao = bd.transaction('recipes', 'readwrite')
                transacao.objectStore('recipes').add(receita)
                transacao.oncomplete = function () { bd.close(); window.__receitaComTempos = true }
                transacao.onerror = function () { bd.close(); window.__receitaComTempos = 'erro' }
            }
            pedido.onerror = function () { window.__receitaComTempos = 'erro' }
        ''', [JsonOutput.toJson(receita)])

        for (int tentativa = 0; tentativa < 10; tentativa++) {
            Object estado = WebUI.executeJavaScript('return window.__receitaComTempos', null)
            if (estado == true) {
                return
            }
            if ('erro'.equals(estado)) {
                KeywordUtil.markFailedAndStop('Could not seed the recipe "Ovo cozido" into IndexedDB.')
            }
            WebUI.delay(1)
        }
        KeywordUtil.markFailedAndStop('Timed out while seeding the recipe "Ovo cozido".')
    }

    // ---------------------------------------------------------------- Given

    @Given("^a saved recipe with timed steps exists\$")
    public void receitaComTemposExiste() {
        semearReceitaComTempos()
    }

    // ----------------------------------------------------------------- When

    @When("^I start the step timer\$")
    public void iniciar() {
        WebUI.waitForElementClickable(Suporte.porTestId('step-timer-start'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('step-timer-start'))
        // Um temporizador curto pode terminar logo: aceita "running" ou "done"
        String estado = WebUI.getAttribute(temporizador(), 'data-status')
        if (!(estado in ['running', 'done'])) {
            esperarEstado('running')
        }
    }

    @When("^I pause the step timer\$")
    public void pausar() {
        WebUI.waitForElementClickable(Suporte.porTestId('step-timer-pause'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('step-timer-pause'))
        esperarEstado('paused')
    }

    @When("^I reset the step timer\$")
    public void repor() {
        WebUI.waitForElementClickable(Suporte.porTestId('step-timer-reset'), Suporte.ESPERA)
        WebUI.click(Suporte.porTestId('step-timer-reset'))
        esperarEstado('idle')
    }

    @When("^I dismiss the timer alert\$")
    public void fecharAlerta() {
        WebUI.click(Suporte.porTestId('timer-alert-ok'))
    }

    @When("^I pause the timer of step (\\d+) from the timers bar\$")
    public void pausarNaBarra(int passo) {
        TestObject botao = Suporte.porCss("[data-testid='running-timer'][data-step='" + passo +
                "'] [data-testid='running-timer-toggle']")
        WebUI.waitForElementClickable(botao, Suporte.ESPERA)
        WebUI.click(botao)
    }

    // ----------------------------------------------------------------- Then

    @Then("^the step timer shows \"([^\"]*)\"\$")
    public void mostraTempo(String tempo) {
        String texto = ''
        for (int tentativa = 0; tentativa < Suporte.ESPERA; tentativa++) {
            texto = WebUI.getText(Suporte.porTestId('step-timer-clock'))
            if (texto == tempo) {
                return
            }
            WebUI.delay(1)
        }
        KeywordUtil.markFailed("The step timer shows '" + texto + "' and should show '" + tempo + "'.")
    }

    @Then("^the step timer is (stopped|running|paused|done)\$")
    public void estaNoEstado(String estado) {
        esperarEstado(ESTADOS[estado])
    }

    @Then("^the step timer counts down\$")
    public void contaParaBaixo() {
        int antes = segundosQueFaltam()
        WebUI.delay(3)
        int depois = segundosQueFaltam()
        if (depois >= antes) {
            KeywordUtil.markFailed('The timer did not count down (' + antes + ' s -> ' + depois + ' s).')
        }
    }

    @Then("^the step timer does not change\$")
    public void naoMuda() {
        int antes = segundosQueFaltam()
        WebUI.delay(3)
        int depois = segundosQueFaltam()
        if (depois != antes) {
            KeywordUtil.markFailed('The paused timer changed (' + antes + ' s -> ' + depois + ' s).')
        }
    }

    @Then("^I see the timer alert \"([^\"]*)\"\$")
    public void vejoAlerta(String mensagem) {
        WebUI.waitForElementPresent(Suporte.porTestId('timer-alert'), Suporte.ESPERA)
        String texto = WebUI.getText(Suporte.porTestId('timer-alert-text'))
        if (!texto.contains(mensagem)) {
            KeywordUtil.markFailed("The timer alert says '" + texto + "' and should say '" + mensagem + "'.")
        }
    }

    @Then("^I do not see the timer alert\$")
    public void naoVejoAlerta() {
        WebUI.verifyElementNotPresent(Suporte.porTestId('timer-alert'), Suporte.ESPERA)
    }

    @Then("^the timers bar shows a (running|paused) timer for step (\\d+)\$")
    public void barraMostra(String estado, int passo) {
        WebUI.waitForElementPresent(temporizadorNaBarra(passo), Suporte.ESPERA)
        WebUI.verifyElementAttributeValue(temporizadorNaBarra(passo), 'data-status', estado, Suporte.ESPERA)
    }
}
