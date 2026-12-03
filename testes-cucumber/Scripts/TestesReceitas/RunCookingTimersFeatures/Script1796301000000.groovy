import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling

// SCRUM-48 — Cenários da US-20 (temporizadores com alerta)
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/CookingTimers.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
