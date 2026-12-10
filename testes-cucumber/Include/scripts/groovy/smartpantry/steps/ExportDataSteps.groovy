package smartpantry.steps

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI
import groovy.json.JsonSlurper
import io.cucumber.java.en.And
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

class ExportDataSteps {

	private TestObject byTestId(String testId) {
		TestObject obj = new TestObject(testId)
		obj.addProperty("css", ConditionType.EQUALS, "[data-testid='${testId}']")
		return obj
	}

	@Given("the application has a saved profile and ingredient")
	def prepareInitialData() {
		// Se a sessão arrancar no /onboarding (IndexedDB vazio), conclui os 3 passos
		if (WebUI.waitForElementPresent(byTestId("onboarding"), 3, FailureHandling.OPTIONAL)) {
			// Passo 1 -> Passo 2 (o campo profile-name já vem preenchido com "Casa")
			WebUI.waitForElementClickable(byTestId("onboarding-next"), 5)
			Suporte.clicar(byTestId("onboarding-next"))

			// Passo 2 -> Passo 3
			WebUI.waitForElementClickable(byTestId("onboarding-next"), 5)
			Suporte.clicar(byTestId("onboarding-next"))

			// Passo 3 -> Concluir e guardar perfil
			WebUI.waitForElementClickable(byTestId("onboarding-finish"), 5)
			Suporte.clicar(byTestId("onboarding-finish"))
		}

		WebUI.waitForElementVisible(byTestId("profile-switcher-toggle"), 10)

		// SCRUM-177: o cenário fala de "profile and ingredient", por isso junta mesmo um ingrediente.
		Suporte.escreverCampo('input-name', 'Arroz')
		Suporte.escreverCampo('item-expiration', java.time.LocalDate.now().plusDays(30).toString())
		Suporte.clicar(byTestId('btn-add-item'))
		Suporte.esperarPresente(Suporte.porCss("[data-testid='pantry-item'][data-name='Arroz']"))
	}

	@And("the user navigates to the Settings view")
	def navigateToSettings() {
		Suporte.clicar(byTestId("profile-switcher-toggle"))
		WebUI.waitForElementVisible(byTestId("manage-profiles-link"), 5)
		Suporte.clicar(byTestId("manage-profiles-link"))
		WebUI.waitForElementVisible(byTestId("settings-view"), 10)
	}

	@When("the user requests to export the data to JSON")
	def exportDataToJson() {
		// Guarda o conteúdo do ficheiro descarregado para o poder verificar depois.
		WebUI.executeJavaScript('''
			window.__exportado = null
			var original = URL.createObjectURL
			URL.createObjectURL = function (blob) {
				blob.text().then(function (texto) { window.__exportado = texto })
				return original.call(URL, blob)
			}
		''', null)
		WebUI.waitForElementClickable(byTestId("export-json-btn"), 10)
		Suporte.clicar(byTestId("export-json-btn"))
	}

	@Then("the application confirms that the JSON file was generated successfully")
	def verifyExportConfirmation() {
		WebUI.waitForElementVisible(byTestId("export-status"), 10)
		String message = Suporte.texto(byTestId("export-status"))
		assert message != null && message.trim().length() > 0
	}

	@Then("^the exported JSON contains the profile \"([^\"]*)\" and the ingredient \"([^\"]*)\"\$")
	def verifyExportContent(String perfil, String ingrediente) {
		String json = null
		long limite = System.currentTimeMillis() + Suporte.ESPERA * 1000L
		while (json == null && System.currentTimeMillis() < limite) {
			Object valor = WebUI.executeJavaScript('return window.__exportado', null)
			json = valor == null ? null : String.valueOf(valor)
			if (json == null) {
				Thread.sleep(250)
			}
		}
		if (json == null) {
			Suporte.falhar('The export did not generate any JSON file.')
		}

		Map dados = (Map) new JsonSlurper().parseText(json)
		if (dados.app != 'SmartPantry') {
			Suporte.falhar("The exported file is not a SmartPantry backup (app = " + dados.app + ").")
		}
		List perfis = (List) (dados.indexedDB?.profiles ?: [])
		List despensa = (List) (dados.indexedDB?.pantryItems ?: [])
		if (!perfis.any { it.name == perfil }) {
			Suporte.falhar("The exported JSON has no profile '" + perfil + "'.")
		}
		if (!despensa.any { it.name == ingrediente }) {
			Suporte.falhar("The exported JSON has no pantry item '" + ingrediente + "'.")
		}
	}
}