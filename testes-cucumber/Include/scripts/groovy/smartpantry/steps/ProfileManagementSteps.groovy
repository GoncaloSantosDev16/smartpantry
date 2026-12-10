package smartpantry.steps

import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import io.cucumber.java.en.Given
import io.cucumber.java.en.Then
import io.cucumber.java.en.When

/**
 * US-26 (SCRUM-54) — Step definitions for ProfileManagement.feature
 * (CRUD de perfis nas definições). Substitui o modelo de exemplo do Katalon,
 * que não testava nada.
 *
 * Reutiliza: "I have completed the onboarding" (OnboardingSteps),
 * "I open the profile menu" e "the profile menu lists ... and ..." (ProfileSteps).
 * Elementos localizados pelos data-testid de SettingsView.vue e TagInput.vue.
 */
public class ProfileManagementSteps {

    // ------------------------------------------------------------- helpers

    private static String cartao(String nome) {
        return "[data-testid='profile-card'][data-profile-name='" + nome + "']"
    }

    private static TestObject noCartao(String nome, String testId) {
        return Suporte.porCss(cartao(nome) + " [data-testid='" + testId + "']")
    }

    private static void abrirDefinicoes() {
        Suporte.clicar(Suporte.porTestId('profile-switcher-toggle'))
        Suporte.clicar(Suporte.porTestId('manage-profiles-link'))
        Suporte.esperarPresente(Suporte.porTestId('settings-view'))
        Suporte.esperarPresente(Suporte.porTestId('profiles-list'))
    }

    private static int dosesNoFormulario() {
        return Integer.parseInt(Suporte.texto(Suporte.porTestId('servings-value')))
    }

    private static void adicionarEtiqueta(String testid, String valor) {
        Suporte.escreverCampo(testid + '-input', valor)
        Suporte.clicar(Suporte.porTestId(testid + '-add'))
    }

    // ---------------------------------------------------------------- Given

    @Given("^I open the profile settings\$")
    public void abrirDefinicoesDePerfis() {
        abrirDefinicoes()
    }

    @Given("^the settings have a second profile \"([^\"]*)\"\$")
    public void segundoPerfil(String nome) {
        iniciarPerfil(nome)
        guardarPerfil()
        Suporte.esperarPresente(Suporte.porCss(cartao(nome)))
    }

    // ----------------------------------------------------------------- When

    @When("^I start a new profile called \"([^\"]*)\"\$")
    public void iniciarPerfil(String nome) {
        Suporte.clicar(Suporte.porTestId('new-profile-btn'))
        Suporte.esperarPresente(Suporte.porTestId('profile-form'))
        Suporte.escreverCampo('profile-name', nome)
    }

    @When("^I edit the profile \"([^\"]*)\"\$")
    public void editarPerfil(String nome) {
        Suporte.clicar(noCartao(nome, 'edit-profile-btn'))
        Suporte.esperarPresente(Suporte.porTestId('profile-form'))
    }

    @When("^I rename the profile to \"([^\"]*)\"\$")
    public void renomearPerfil(String nome) {
        Suporte.escreverCampo('profile-name', nome)
    }

    @When("^I increase the servings of the profile form to (\\d+)\$")
    public void aumentarDoses(int alvo) {
        for (int i = 0; i < 20 && dosesNoFormulario() < alvo; i++) {
            Suporte.clicar(Suporte.porTestId('servings-plus'))
        }
        if (dosesNoFormulario() != alvo) {
            Suporte.falhar('The profile form shows ' + dosesNoFormulario() + ' servings instead of ' + alvo + '.')
        }
    }

    @When("^I tick the diet \"([^\"]*)\"\$")
    public void marcarDieta(String dieta) {
        Suporte.clicar(Suporte.porTestId('diet-' + dieta))
        WebUI.verifyElementChecked(Suporte.porTestId('diet-' + dieta), Suporte.ESPERA)
    }

    @When("^I add the allergy \"([^\"]*)\" to the profile form\$")
    public void adicionarAlergia(String alergia) {
        adicionarEtiqueta('allergy', alergia)
    }

    @When("^I add the excluded ingredient \"([^\"]*)\" to the profile form\$")
    public void adicionarExcluido(String ingrediente) {
        adicionarEtiqueta('excluded', ingrediente)
    }

    @When("^I save the profile\$")
    public void guardarPerfil() {
        Suporte.clicar(Suporte.porTestId('save-profile-btn'))
        if (!WebUI.waitForElementNotPresent(Suporte.porTestId('profile-form'), Suporte.ESPERA)) {
            Suporte.falhar('The profile form is still open after saving.')
        }
    }

    @When("^I cancel the profile form\$")
    public void cancelarFormulario() {
        Suporte.clicar(Suporte.porTestId('cancel-profile-btn'))
        WebUI.waitForElementNotPresent(Suporte.porTestId('profile-form'), Suporte.ESPERA)
    }

    @When("^I delete the profile \"([^\"]*)\"\$")
    public void apagarPerfil(String nome) {
        Suporte.clicar(noCartao(nome, 'delete-profile-btn'))
    }

    @When("^I go back to the dashboard\$")
    public void voltarAoInicio() {
        Suporte.clicar(Suporte.porTestId('settings-back-btn'))
        Suporte.esperarPresente(Suporte.porTestId('profile-switcher-toggle'))
    }

    @When("^I reload the settings\$")
    public void recarregarDefinicoes() {
        WebUI.refresh()
        WebUI.waitForPageLoad(Suporte.ESPERA)
        Suporte.esperarPresente(Suporte.porTestId('profiles-list'))
    }

    // ----------------------------------------------------------------- Then

    @Then("^the settings list the profile \"([^\"]*)\" with (\\d+) servings?\$")
    public void perfilListado(String nome, int doses) {
        String texto = Suporte.texto(Suporte.porCss(cartao(nome)))
        String esperado = doses + (doses == 1 ? ' dose' : ' doses')
        if (!texto.contains(esperado)) {
            Suporte.falhar("The profile '" + nome + "' should show '" + esperado + "' but shows '" + texto + "'.")
        }
    }

    @Then("^the profile \"([^\"]*)\" shows \"([^\"]*)\"\$")
    public void perfilMostra(String nome, String trecho) {
        String texto = Suporte.texto(Suporte.porCss(cartao(nome)))
        if (!texto.contains(trecho)) {
            Suporte.falhar("The profile '" + nome + "' should show '" + trecho + "' but shows '" + texto + "'.")
        }
    }

    @Then("^the settings do not list the profile \"([^\"]*)\"\$")
    public void perfilNaoListado(String nome) {
        WebUI.verifyElementNotPresent(Suporte.porCss(cartao(nome)), Suporte.ESPERA)
    }

    @Then("^I cannot save the profile\$")
    public void naoPossoGuardar() {
        WebUI.verifyElementHasAttribute(Suporte.porTestId('save-profile-btn'), 'disabled', Suporte.ESPERA)
    }

    @Then("^the profile \"([^\"]*)\" cannot be deleted\$")
    public void naoPodeApagar(String nome) {
        WebUI.verifyElementHasAttribute(noCartao(nome, 'delete-profile-btn'), 'disabled', Suporte.ESPERA)
    }
}
