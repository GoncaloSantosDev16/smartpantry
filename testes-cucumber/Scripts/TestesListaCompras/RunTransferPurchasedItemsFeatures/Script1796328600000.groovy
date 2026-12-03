import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling as FailureHandling

// US-25 — Transferir itens comprados para a despensa em lote.
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/TransferPurchasedItems.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
