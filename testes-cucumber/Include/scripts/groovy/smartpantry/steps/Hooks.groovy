package smartpantry.steps

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.After
import io.cucumber.java.Before

/**
 * SCRUM-69 — Preparação e limpeza de cada cenário.
 *
 * Sem isto, o perfil criado num cenário sobrevive para o seguinte e todos os
 * cenários de primeiro arranque falham a partir do segundo.
 */
public class Hooks {

    @Before
    public void abrirAplicacao() {
        WebUI.openBrowser(Suporte.BASE_URL)
        // Maximizar às vezes falha no Chrome ("JavaScript code failed") logo ao abrir.
        // Não é preciso para os testes, por isso não deve fazer falhar o cenário.
        WebUI.maximizeWindow(FailureHandling.OPTIONAL)
        WebUI.waitForPageLoad(Suporte.ESPERA)
    }

    @After
    public void fecharAplicacao() {
        WebUI.closeBrowser()
    }
}