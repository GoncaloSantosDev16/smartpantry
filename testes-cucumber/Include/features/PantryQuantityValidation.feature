@validation @pantry-management
Feature: Quantity validation in the product form
  As a SmartPantry user
  I want the product form to refuse impossible quantities
  So that my pantry never stores negative, zero, half units or malformed amounts

  # The quantity field is <input type="number">:
  #   unit "un"           -> min="1"   step="1"   (whole numbers only)
  #   other units (kg...) -> min="0.1" step="0.1"
  # The browser shows its own validation pop-up and blocks the form.
  # The expiry date is mandatory (SCRUM-178), so the accepted cases set one.

  Background:
    Given I have completed the onboarding

  Scenario Outline: The browser blocks an invalid quantity in "<unit>" (<reason>)
    When I fill in the product name with "Arroz"
    And I choose the product unit "<unit>"
    And I set the product quantity to "<quantity>"
    And I submit the product form
    Then the browser rejects the product quantity because it is "<reason>"
    And the pantry no longer lists the product "Arroz"

    Examples:
      | quantity | unit | reason            |
      | 0        | un   | below the minimum |
      | -1       | un   | below the minimum |
      | 1.5      | un   | not a valid step  |
      | -1       | kg   | below the minimum |
      | 0        | kg   | below the minimum |
      | 0.05     | kg   | below the minimum |
      | 0.15     | kg   | not a valid step  |

  Scenario: Whole units are accepted
    When I fill in the product name with "Ovos"
    And I choose the product unit "un"
    And I set the product quantity to "12"
    And I set the product expiry date to 30 days from today
    And I submit the product form
    Then the product quantity is accepted by the browser
    And the pantry lists the product "Ovos" with quantity "12"

  Scenario: The smallest allowed weight is accepted
    When I fill in the product name with "Arroz"
    And I choose the product unit "kg"
    And I set the product quantity to "0.1"
    And I set the product expiry date to 30 days from today
    And I submit the product form
    Then the product quantity is accepted by the browser
    And the pantry lists the product "Arroz" with quantity "0.1"

  Scenario: Decimals are accepted for weights and volumes
    When I fill in the product name with "Leite"
    And I choose the product unit "L"
    And I set the product quantity to "1.5"
    And I set the product expiry date to 30 days from today
    And I submit the product form
    Then the pantry lists the product "Leite" with quantity "1.5"

  Scenario: Switching to units rounds the quantity to a whole number
    When I choose the product unit "kg"
    And I set the product quantity to "2.6"
    And I choose the product unit "un"
    Then the product quantity field shows "3"

  Scenario: An empty quantity shows the app error
    When I fill in the product name with "Arroz"
    And I set the product quantity to ""
    And I submit the product form
    Then I see an error saying the quantity must be greater than zero
    And the pantry no longer lists the product "Arroz"
