@US-07 @US-08 @barcode-lookup
Feature: Barcode lookup with manual fallback
  As a SmartPantry user
  I want to read a product's barcode and have its details filled in
  So that I don't have to type everything by hand

  # The product database (Open Food Facts) is simulated in development with
  # window.__SMARTPANTRY_OFF_MOCK__, so the tests do not depend on the network.

  Background:
    Given I have completed the onboarding
    And the product database knows the barcode "5601234567892" as "Leite Meio Gordo" with quantity "1 L" in the category "dairies"

  Scenario: A barcode in an image fills in the product form
    When I read the barcode from the image "barcode-leite.png"
    Then I am told the product "Leite Meio Gordo" was found
    And the product form has the name "Leite Meio Gordo"
    And the product form has the quantity "1" and the unit "L"
    And the product form has the category "Laticínios"
    And the pantry does not list the product "Leite Meio Gordo" yet

  Scenario: Review and add the scanned product
    When I read the barcode from the image "barcode-leite.png"
    And I set the product quantity to "2"
    And I set the product expiry date to 7 days from today
    And I submit the product form
    Then the pantry lists the product "Leite Meio Gordo" with quantity "2"

  Scenario: An unknown barcode falls back to manual entry
    When I read the barcode from the image "barcode-desconhecido.png"
    Then I am told the barcode "2000000000015" is not in the product database
    And the product form has the name ""
    When I fill in the product name with "Queijo da Serra"
    And I set the product expiry date to 10 days from today
    And I submit the product form
    Then the pantry lists the product "Queijo da Serra"

  Scenario: An image without a barcode shows an error
    When I read the barcode from the image "sem-codigo.png"
    Then I see an error saying no barcode was found in the image
    And I can still fill in the product manually

  Scenario: Camera access denied offers the manual fallback
    Given the browser denies access to the camera
    When I start the camera scanner
    Then I see an error saying camera access was denied
    And I can still fill in the product manually
