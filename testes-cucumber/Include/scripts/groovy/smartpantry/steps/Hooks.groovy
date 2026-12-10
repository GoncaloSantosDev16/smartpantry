package smartpantry.steps

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.After
import io.cucumber.java.Before
import io.cucumber.java.Scenario

/**
 * SCRUM-69 — Preparação e limpeza de cada cenário.
 *
 * Cada cenário abre um browser novo (IndexedDB vazio), por isso nenhum cenário
 * depende do anterior. SCRUM-177: tamanho de janela fixo, aviso claro quando a app
 * não está a correr e informação extra quando um cenário falha.
 */
public class Hooks {

    @Before
    public void abrirAplicacao() {
        Suporte.mockIAPendente = null

        WebUI.openBrowser(Suporte.BASE_URL)
        // Maximizar às vezes falha no Chrome ("JavaScript code failed") logo ao abrir.
        // Nesse caso usa-se um tamanho fixo, para os cenários correrem sempre com o mesmo layout.
        WebUI.maximizeWindow(FailureHandling.OPTIONAL)
        Object largura = WebUI.executeJavaScript('return window.innerWidth', null)
        if (largura == null || ((Number) largura).intValue() < 1000) {
            WebUI.setViewPortSize(1366, 900, FailureHandling.OPTIONAL)
        }
        WebUI.waitForPageLoad(Suporte.ESPERA)

        if (!Suporte.appCarregada()) {
            Suporte.falhar('A app não respondeu em ' + Suporte.BASE_URL + '. Confirma que o "npm run dev" está a correr.')
        }
    }

    @After
    public void fecharAplicacao(Scenario cenario) {
        if (cenario.isFailed()) {
            // O relatório do Katalon já guarda a captura; isto junta a página onde falhou.
            KeywordUtil.logInfo('Cenário "' + cenario.getName() + '" falhou na página ' + WebUI.getUrl(FailureHandling.OPTIONAL))
            WebUI.takeScreenshot(FailureHandling.OPTIONAL)
        }
        WebUI.closeBrowser(FailureHandling.OPTIONAL)
    }
}
