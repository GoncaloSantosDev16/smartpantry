@validation @shopping-list
Feature: Quantity validation in the shopping list
  As a SmartPantry user
  I want the shopping list to refuse impossible quantities
  So that I never buy a negative, zero or half unit of something

  # The quantity field is <input type="number">:
  #   unit "un"           -> min="1"   step="1"   (whole numbers only)
  #   other units (kg...) -> min="0.1" step="0.1"
  # The browser shows its own validation pop-up and blocks the form.

  Background:
    Given I am on the dashboard with an empty shopping list
    When I open the shopping list from the header

  Scenario Outline: The browser blocks an invalid quantity in "<unit>" (<reason>)
    When I fill the shopping item "Arroz" with quantity "<quantity>" and unit "<unit>"
    And I try to add it to the shopping list
    Then the browser rejects the shopping list quantity because it is "<reason>"
    And I do not see "Arroz" in the shopping list

    Examples:
      | quantity | unit | reason            |
      | 0        | un   | below the minimum |
      | -2       | un   | below the minimum |
      | 1.5      | un   | not a valid step  |
      | -1       | kg   | below the minimum |
      | 0.05     | kg   | below the minimum |
      | 0.25     | kg   | not a valid step  |

  Scenario: Whole units are accepted
    When I fill the shopping item "Ovos" with quantity "12" and unit "un"
    And I try to add it to the shopping list
    Then I see "Ovos" in the shopping list
    And the shopping item "Ovos" shows "12 un"

  Scenario: Decimals are accepted for weights and volumes
    When I fill the shopping item "Arroz" with quantity "0.5" and unit "kg"
    And I try to add it to the shopping list
    Then I see "Arroz" in the shopping list
    And the shopping item "Arroz" shows "0.5 kg"

  Scenario: Switching to units rounds the quantity to a whole number
    When I fill the shopping item "Leite" with quantity "2.6" and unit "L"
    And I choose the shopping item unit "un"
    Then the shopping item quantity field shows "3"

  Scenario: An empty quantity shows the app error
    When I fill the shopping item "Arroz" with quantity "" and unit "kg"
    And I try to add it to the shopping list
    Then I see an error in the shopping list
    And I do not see "Arroz" in the shopping list
