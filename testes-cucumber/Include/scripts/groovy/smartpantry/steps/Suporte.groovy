package smartpantry.steps

import org.openqa.selenium.WebElement

import com.kms.katalon.core.model.FailureHandling
import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.util.KeywordUtil
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

/**
 * SCRUM-69 — Funções de apoio partilhadas pelas step definitions.
 *
 * Evita o Object Repository: os elementos são localizados pelos atributos
 * data-testid que já existem nos componentes Vue.
 */
public class Suporte {


    public static final String BASE_URL = 'http://localhost:5173'

    public static final int ESPERA = 10

    /**
     * Mock da IA à espera de ser aplicado quando o Sous-Chef abrir. Fica aqui (e não
     * no window) porque abrir o Sous-Chef recarrega a página. O Hooks limpa-o em cada cenário.
     */
    public static Map mockIAPendente = null

    // ------------------------------------------------------------ robustez

    /**
     * Falha o cenário. Usar sempre isto e não KeywordUtil.markFailed: o markFailed só
     * regista o erro e o Cucumber continua a dar o cenário como passado.
     */
    public static void falhar(String mensagem) {
        KeywordUtil.markFailedAndStop(mensagem)
    }

    /** Espera que o elemento exista; se não aparecer, falha o cenário com uma mensagem clara. */
    public static void esperarPresente(TestObject objeto, int segundos = ESPERA) {
        if (!WebUI.waitForElementPresent(objeto, segundos, FailureHandling.OPTIONAL)) {
            falhar("O elemento '" + objeto.getObjectId() + "' não apareceu em " + segundos + " s (página: " + WebUI.getUrl() + ").")
        }
    }

    /**
     * Texto de um elemento. Ao contrário do WebUI.getText, funciona mesmo que o elemento
     * esteja tapado (ex.: pela gaveta da lista de compras) ou fora do ecrã.
     */
    public static String texto(TestObject objeto) {
        esperarPresente(objeto)
        WebElement elemento = WebUI.findWebElement(objeto, ESPERA)
        Object valor = WebUI.executeJavaScript('return arguments[0].innerText || arguments[0].textContent || ""', [elemento])
        return String.valueOf(valor).replaceAll('\\s+', ' ').trim()
    }

    /**
     * Clique robusto: espera que o elemento exista, faz scroll até ele e espera que seja
     * clicável. O enhancedClick do Katalon tenta de novo (e por JavaScript) quando o clique
     * normal é intercetado por um overlay ou por uma animação.
     */
    public static void clicar(TestObject objeto) {
        esperarPresente(objeto)
        WebUI.scrollToElement(objeto, 2, FailureHandling.OPTIONAL)
        WebUI.waitForElementClickable(objeto, ESPERA, FailureHandling.OPTIONAL)
        WebUI.enhancedClick(objeto)
    }

    /** Espera até o URL conter o texto indicado; falha o cenário se não acontecer. */
    public static void esperarUrlContem(String trecho) {
        long limite = System.currentTimeMillis() + ESPERA * 1000L
        while (System.currentTimeMillis() < limite) {
            if (WebUI.getUrl().contains(trecho)) {
                return
            }
            Thread.sleep(250)
        }
        falhar("O URL devia conter '" + trecho + "' mas é " + WebUI.getUrl() + ".")
    }

    /** A app respondeu? (o Vue já montou alguma coisa dentro do #app) */
    public static boolean appCarregada() {
        long limite = System.currentTimeMillis() + ESPERA * 1000L
        while (System.currentTimeMillis() < limite) {
            Object ok = WebUI.executeJavaScript('var app = document.querySelector("#app"); return !!app && app.children.length > 0', null)
            if (ok == true) {
                return true
            }
            Thread.sleep(250)
        }
        return false
    }

   
    public static TestObject porTestId(String testId) {
        TestObject objeto = new TestObject(testId)
        objeto.addProperty('css', ConditionType.EQUALS, "[data-testid='" + testId + "']")
        return objeto
    }

    
    public static TestObject porCss(String css) {
        TestObject objeto = new TestObject(css)
        objeto.addProperty('css', ConditionType.EQUALS, css)
        return objeto
    }

    /**
     * Esvazia a tabela de perfis no IndexedDB.
     *
     * Não se apaga a base inteira de propósito: a aplicação mantém uma ligação
     * aberta pelo Dexie e o deleteDatabase ficaria bloqueado. Abrir uma segunda
     * ligação e limpar a object store funciona sem conflito.
     *
     * O IndexedDB é assíncrono e o executeJavaScript do Katalon não espera por
     * promessas, por isso marca-se uma flag no window e sonda-se até concluir.
     */
    public static void limparPerfis() {
        WebUI.executeJavaScript('''
            window.__limpezaConcluida = false
            var pedido = indexedDB.open('smartpantry')
            pedido.onsuccess = function (evento) {
                var bd = evento.target.result
                if (!bd.objectStoreNames.contains('profiles')) {
                    bd.close()
                    window.__limpezaConcluida = true
                    return
                }
                var transacao = bd.transaction('profiles', 'readwrite')
                transacao.objectStore('profiles').clear()
                transacao.oncomplete = function () {
                    bd.close()
                    window.__limpezaConcluida = true
                }
                transacao.onerror = function () {
                    bd.close()
                    window.__limpezaConcluida = true
                }
            }
            pedido.onerror = function () { window.__limpezaConcluida = true }
        ''', null)

        for (int tentativa = 0; tentativa < 40; tentativa++) {
            if (WebUI.executeJavaScript('return window.__limpezaConcluida === true', null)) {
                return
            }
            Thread.sleep(250)
        }
        falhar('Não foi possível limpar os perfis no IndexedDB.')
    }

    /**
     * Escreve num campo e avisa o Vue.
     *
     * O v-model só reage ao evento 'input'. Limpar o campo pelo WebDriver nem
     * sempre o dispara, e o Vue ficaria com o valor antigo em memória.
     */
    public static void escreverCampo(String testId, String valor) {
        esperarPresente(porTestId(testId))
        Object escrito = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "']")
            if (!campo) { return false }
            var proto = Object.getPrototypeOf(campo)
            var setter = Object.getOwnPropertyDescriptor(proto, 'value').set
            setter.call(campo, arguments[1])
            campo.dispatchEvent(new Event('input', { bubbles: true }))
            return true
        ''', [testId, valor])
        if (escrito != true) {
            falhar("Não foi possível escrever no campo '" + testId + "'.")
        }
    }

    /** Percorre o onboarding com os valores por omissão e conclui-o. */
    public static void completarOnboarding() {
        WebUI.navigateToUrl(BASE_URL + '/onboarding')
        WebUI.waitForElementPresent(porTestId('onboarding'), ESPERA)

        WebUI.click(porTestId('onboarding-next'))
        WebUI.click(porTestId('onboarding-next'))
        WebUI.click(porTestId('onboarding-finish'))

        WebUI.waitForElementNotPresent(porTestId('onboarding'), ESPERA)
    }

    /** Número de etiquetas apresentadas num TagInput. */
    public static int contarEtiquetas(String testid) {
        Object total = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "-input']")
            if (!campo) { return -1 }
            var bloco = campo.closest('div').parentElement
            return bloco.querySelectorAll('li').length
        ''', [testid])
        return ((Number) total).intValue()
    }

    /** Texto de todas as etiquetas de um TagInput, em minúsculas. */
    public static String textoEtiquetas(String testid) {
        Object texto = WebUI.executeJavaScript('''
            var campo = document.querySelector("[data-testid='" + arguments[0] + "-input']")
            if (!campo) { return '' }
            var bloco = campo.closest('div').parentElement
            var itens = bloco.querySelectorAll('li')
            return Array.prototype.map.call(itens, function (item) {
                return item.textContent.trim()
            }).join('|').toLowerCase()
        ''', [testid])
        return String.valueOf(texto)
    }
}