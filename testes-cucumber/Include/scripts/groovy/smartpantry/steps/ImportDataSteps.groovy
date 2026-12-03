package smartpantry.steps

import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.nio.file.Path

import org.openqa.selenium.WebElement

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.driver.DriverFactory
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.After
import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

public class ImportDataSteps {

	private final List<Path> tempFiles = []

	private static TestObject porXpath(String xpath) {
		TestObject obj = new TestObject(xpath)
		obj.addProperty('xpath', ConditionType.EQUALS, xpath)
		return obj
	}

	private String criarFicheiroJsonTemporario(String conteudo) {
		Path ficheiro = Files.createTempFile('smartpantry-import-', '.json')
		Files.write(ficheiro, conteudo.getBytes(StandardCharsets.UTF_8))
		tempFiles.add(ficheiro)
		return ficheiro.toAbsolutePath().toString()
	}

	private static String construirBackupComPerfis(List<String> nomesPerfis) {
		List<String> listaPerfis = []
		nomesPerfis.eachWithIndex { String nome, int idx ->
			int id = (idx + 1) * 10
			listaPerfis.add(
				'{"id":' + id + ',"name":"' + nome + '","servings":3,"diets":[],"allergies":[],"excludedIngredients":[]}'
			)
		}
		String activeId = String.valueOf(10)
		return '{"app":"SmartPantry","version":1,"exportedAt":"2026-12-03T14:30:00.000Z","indexedDB":{"profiles":[' +
			listaPerfis.join(',') +
			'],"pantryItems":[],"categories":[],"shoppingItems":[],"recipes":[],"collections":[]},"localStorage":{"smartpantry.activeProfileId":"' +
			activeId + '"}}'
	}

	@After
	public void limparFicheirosTemporarios() {
		tempFiles.each { Path p ->
			try {
				Files.deleteIfExists(p)
			} catch (Exception ignored) {
			}
		}
		tempFiles.clear()
	}

	// ----------------------------------------------------------------- Given

	@Given('^the application has an existing profile named "([^"]*)"$')
    public void garantirPerfilExistente(String nomePerfil) {
        // Sem perfil a app manda para o onboarding: conclui-o primeiro
        Suporte.completarOnboarding()

        // Os perfis estão nas Definições (US-26)
        WebUI.navigateToUrl(Suporte.BASE_URL + '/definicoes')
        WebUI.waitForElementPresent(Suporte.porTestId('settings-view'), Suporte.ESPERA)

        TestObject cartao = porXpath("//*[@data-testid='profile-card' and @data-profile-name='" + nomePerfil + "']")
        if (!WebUI.waitForElementPresent(cartao, 2, FailureHandling.OPTIONAL)) {
            WebUI.waitForElementClickable(Suporte.porTestId('new-profile-btn'), Suporte.ESPERA)
            WebUI.click(Suporte.porTestId('new-profile-btn'))
            WebUI.waitForElementPresent(Suporte.porTestId('profile-name'), Suporte.ESPERA)
            Suporte.escreverCampo('profile-name', nomePerfil)
            WebUI.click(Suporte.porTestId('save-profile-btn'))
            WebUI.waitForElementPresent(cartao, Suporte.ESPERA)
        }
		// Volta à página inicial: o passo "Settings view" (ExportDataSteps) entra pelo menu de perfis
		WebUI.navigateToUrl(Suporte.BASE_URL + '/')
		WebUI.waitForElementVisible(Suporte.porTestId('profile-switcher-toggle'), Suporte.ESPERA)
    }

	@Given('^the user navigates to the Settings page$')
    public void navegarParaDefinicoes() {
        WebUI.navigateToUrl(Suporte.BASE_URL + '/definicoes')
        WebUI.waitForPageLoad(Suporte.ESPERA)
        WebUI.waitForElementPresent(Suporte.porTestId('settings-view'), Suporte.ESPERA)
    }

	// ------------------------------------------------------------------ When

	@When('^the user selects an invalid JSON backup file$')
	public void selecionarJsonInvalido() {
		String caminho = criarFicheiroJsonTemporario('{"app": "OutraApp", "version": 1}')
		WebUI.uploadFile(Suporte.porTestId('import-json-input'), caminho)
	}

	@When('^the user selects a valid JSON backup file containing profile "([^"]*)"$')
	public void selecionarJsonComUmPerfil(String nomePerfil) {
		String json = construirBackupComPerfis([nomePerfil])
		String caminho = criarFicheiroJsonTemporario(json)
		WebUI.uploadFile(Suporte.porTestId('import-json-input'), caminho)
	}

	@When('^the user selects a valid JSON backup file containing profiles "([^"]*)" and "([^"]*)"$')
	public void selecionarJsonComDoisPerfis(String primeiro, String segundo) {
		String json = construirBackupComPerfis([primeiro, segundo])
		String caminho = criarFicheiroJsonTemporario(json)
		WebUI.uploadFile(Suporte.porTestId('import-json-input'), caminho)
	}

	@When('^the user chooses the overwrite import mode and confirms$')
	public void escolherOverwriteEConfirmar() {
		WebUI.waitForElementVisible(Suporte.porTestId('import-options-panel'), Suporte.ESPERA)
		WebUI.click(Suporte.porTestId('import-mode-overwrite'))
		WebUI.click(Suporte.porTestId('confirm-import-btn'))
	}

	@When('^the user chooses the merge import mode and confirms$')
	public void escolherMergeEConfirmar() {
		WebUI.waitForElementVisible(Suporte.porTestId('import-options-panel'), Suporte.ESPERA)
		WebUI.click(Suporte.porTestId('import-mode-merge'))
		WebUI.click(Suporte.porTestId('confirm-import-btn'))
	}

	// ------------------------------------------------------------------ Then

	@Then('^the application displays an import validation error message$')
	public void verificarErroValidacao() {
		WebUI.waitForElementVisible(Suporte.porTestId('import-error'), Suporte.ESPERA)
		String texto = WebUI.getText(Suporte.porTestId('import-error'))
		if (!texto.contains('Esquema inválido')) {
			KeywordUtil.markFailed('Esperado erro de esquema inválido, mas obteve: ' + texto)
		}
		WebUI.verifyElementNotPresent(Suporte.porTestId('import-options-panel'), 2)
	}

	@Then('^the application confirms that the data was imported successfully$')
	public void verificarConfirmacaoImportacao() {
		WebUI.waitForElementVisible(Suporte.porTestId('import-status'), Suporte.ESPERA)
		String texto = WebUI.getText(Suporte.porTestId('import-status'))
		if (!texto.contains('sucesso')) {
			KeywordUtil.markFailed('Esperada confirmação de sucesso, mas obteve: ' + texto)
		}
	}

	@Then('^the profile list shows "([^"]*)" instead of "([^"]*)"$')
	public void verificarSubstituicaoPerfis(String esperado, String removido) {
		WebUI.verifyElementPresent(
			porXpath("//*[@data-testid='profile-card' and @data-profile-name='" + esperado + "']"), Suporte.ESPERA)
		WebUI.verifyElementNotPresent(
			porXpath("//*[@data-testid='profile-card' and @data-profile-name='" + removido + "']"), 2)
	}

	@Then('^the profile list shows both "([^"]*)" and "([^"]*)" without duplicates$')
	public void verificarPerfisMergeSemDuplicados(String primeiro, String segundo) {
		List<WebElement> primeiroLista = WebUI.findWebElements(
			porXpath("//*[@data-testid='profile-card' and @data-profile-name='" + primeiro + "']"), Suporte.ESPERA)
		List<WebElement> segundoLista = WebUI.findWebElements(
			porXpath("//*[@data-testid='profile-card' and @data-profile-name='" + segundo + "']"), Suporte.ESPERA)

		if (primeiroLista.size() != 1) {
			KeywordUtil.markFailed('Esperado exatamente 1 perfil "' + primeiro + '", mas encontrou: ' + primeiroLista.size())
		}
		if (segundoLista.size() != 1) {
			KeywordUtil.markFailed('Esperado exatamente 1 perfil "' + segundo + '", mas encontrou: ' + segundoLista.size())
		}
	}
}