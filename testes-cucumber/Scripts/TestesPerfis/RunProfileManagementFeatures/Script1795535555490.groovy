import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling as FailureHandling

// US-26 — CRUD de perfis nas definições.
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/ProfileManagement.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
