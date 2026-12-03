import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling

// SCRUM-42 — Cenários da US-14 (organizar receitas em coleções)
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/RecipeCollections.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
