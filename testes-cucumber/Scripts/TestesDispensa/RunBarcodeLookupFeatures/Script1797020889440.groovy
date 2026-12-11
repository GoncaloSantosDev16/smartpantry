import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling as FailureHandling

// US-07 / US-08 — Leitura de código de barras com entrada manual.
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/BarcodeLookup.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
