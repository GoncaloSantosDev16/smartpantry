@US-03 @US-04 @pantry-management
Feature: Pantry management
  As a SmartPantry user
  I want to add, list, filter, edit and remove my products
  So that my food stock stays up to date

  Background:
    Given I have completed the onboarding

  Scenario: Add a product successfully
    When I fill in the product name with "Arroz Agulha"
    And I choose the category "Outro"
    And I set the product quantity to "2"
    And I set the product expiry date to 30 days from today
    And I submit the product form
    Then the pantry lists the product "Arroz Agulha"

  Scenario: The expiry date is required
    When I fill in the product name with "Arroz Agulha"
    And I submit the product form
    Then I see an error saying the expiry date is required
    And the pantry no longer lists the product "Arroz Agulha"

  Scenario: A past expiry date is not accepted
    When I fill in the product name with "Arroz Agulha"
    And I set the product expiry date to -1 days from today
    And I submit the product form
    Then the past expiry date is rejected
    And the pantry no longer lists the product "Arroz Agulha"

  Scenario: The product name is required
    When I submit the product form without a name
    Then I see an error saying the product name is required

  Scenario: Edit an existing product
    Given the pantry has the product "Arroz Agulha"
    When I edit the product "Arroz Agulha"
    And I fill in the product name with "Arroz Basmati"
    And I set the product quantity to "3"
    And I submit the product form
    Then the product form is back in create mode
    And the pantry lists the product "Arroz Basmati" with quantity "3"
    And the pantry no longer lists the product "Arroz Agulha"

  Scenario: Cancel editing a product
    Given the pantry has the product "Arroz Agulha"
    When I edit the product "Arroz Agulha"
    And I cancel the edit
    Then the product form is cleared and back in create mode
    And the pantry lists the product "Arroz Agulha"

  Scenario: Remove a product after confirming
    Given the pantry has the product "Arroz Agulha"
    When I ask to remove the product "Arroz Agulha"
    Then I am asked to confirm the removal of "Arroz Agulha"
    When I confirm the removal
    Then the pantry no longer lists the product "Arroz Agulha"

  Scenario: Cancel removing a product
    Given the pantry has the product "Arroz Agulha"
    When I ask to remove the product "Arroz Agulha"
    And I cancel the removal
    Then the pantry lists the product "Arroz Agulha"

  Scenario: Filter the pantry by category
    Given the pantry has the product "Arroz Agulha" in the category "Cereais"
    And the pantry has the product "Leite" in the category "Laticínios"
    When I filter the pantry by the category "Laticínios"
    Then the pantry lists the product "Leite"
    And the pantry no longer lists the product "Arroz Agulha"
    When I filter the pantry by the category "Todas"
    Then the pantry lists the product "Arroz Agulha"
    And the pantry lists the product "Leite"
