import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.model.FailureHandling as FailureHandling

// Validação de quantidades (pop-ups do browser): despensa e lista de compras.
CucumberKW.GLUE = ['smartpantry.steps']

CucumberKW.runFeatureFile(
    'Include/features/PantryQuantityValidation.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)

CucumberKW.runFeatureFile(
    'Include/features/ShoppingListQuantityValidation.feature',
    [:],
    FailureHandling.CONTINUE_ON_FAILURE)
