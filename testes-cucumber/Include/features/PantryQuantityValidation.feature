@validation @pantry-management
Feature: Quantity validation in the product form
  As a SmartPantry user
  I want the product form to refuse impossible quantities
  So that my pantry never stores negative, zero or malformed amounts

  # The quantity field is <input type="number" min="0.1" step="0.1">:
  # the browser shows its own validation pop-up and blocks the form.

  Background:
    Given I have completed the onboarding

  Scenario Outline: The browser blocks an invalid quantity (<reason>)
    When I fill in the product name with "Arroz"
    And I set the product quantity to "<quantity>"
    And I submit the product form
    Then the browser rejects the product quantity because it is "<reason>"
    And the pantry no longer lists the product "Arroz"

    Examples:
      | quantity | reason       |
      | -1       | below the minimum |
      | 0        | below the minimum |
      | 0.05     | below the minimum |
      | 0.15     | not a valid step  |

  Scenario: The smallest allowed quantity is accepted
    When I fill in the product name with "Arroz"
    And I set the product quantity to "0.1"
    And I submit the product form
    Then the product quantity is accepted by the browser
    And the pantry lists the product "Arroz" with quantity "0.1"

  Scenario: A decimal quantity with one decimal place is accepted
    When I fill in the product name with "Leite"
    And I set the product quantity to "1.5"
    And I submit the product form
    Then the pantry lists the product "Leite" with quantity "1.5"

  Scenario: An empty quantity shows the app error
    When I fill in the product name with "Arroz"
    And I set the product quantity to ""
    And I submit the product form
    Then I see an error saying the quantity must be greater than zero
    And the pantry no longer lists the product "Arroz"
