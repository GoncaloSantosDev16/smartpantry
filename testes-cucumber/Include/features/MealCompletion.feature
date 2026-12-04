@US-23 @SCRUM-163 @SCRUM-166 @meal-completion
Feature: Save recipe and increment cooked counter upon meal completion
  As a SmartPantry user
  I want to optionally save an unsaved recipe when finishing a meal and increment its cooked counter
  So that my recipe book stays updated and tracks how many times I have cooked each dish

  # A API de IA (Gemini) é simulada (mock) através de window.__SMARTPANTRY_GENAI_MOCK__.

  Background:
    Given I have completed the onboarding
    And the pantry has the following items:
      | name  | quantity | unit |
      | Ovos  | 6        | un   |
      | Arroz | 1000     | g    |

  @save-and-count-on-finish
  Scenario: Save an AI-generated recipe on meal completion and set cooked counter to 1
    Given the AI will return a recipe for meal completion tests
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I select the leftover "Arroz"
    And I generate the meal completion recipe
    And I click to finish and cook the generated recipe
    Then the save recipe on finish checkbox is checked by default
    When I confirm the meal summary consumption
    Then I see the meal completion confirmation that the recipe was saved
    And I see that the recipe was cooked 1 time
    When I open the saved recipe from the meal summary screen
    Then the recipe detail shows a cooked count of 1

  @finish-without-saving
  Scenario: Complete an AI-generated recipe without saving it
    Given the AI will return a recipe for meal completion tests
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I generate the meal completion recipe
    And I click to finish and cook the generated recipe
    And I uncheck the save recipe on finish option
    And I confirm the meal summary consumption
    Then I do not see the recipe saved confirmation on the meal summary
    And I do not see a cooked counter on the meal summary

  @increment-saved-recipe-counter
  Scenario: Increment cooked counter when completing an already saved recipe
    Given the AI will return a recipe for meal completion tests
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I generate the meal completion recipe
    And I save the generated structured recipe
    And I click to finish and cook the generated recipe
    Then the save recipe on finish option is not shown
    When I confirm the meal summary consumption
    Then I see that the recipe was cooked 1 time
    When I open the saved recipe from the meal summary screen
    And I click to finish and cook the generated recipe
    And I confirm the meal summary consumption
    Then I see that the recipe was cooked 2 times