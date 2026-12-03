@SCRUM-150 @SCRUM-154 @structured-recipe
Feature: Structured and validated AI recipe presentation and actions
  As a SmartPantry user
  I want generated recipes to have validated times, servings, ingredients, and numbered steps
  So that I can follow the recipe clearly, save it, or cook it right away

  # A API de IA (Gemini) é simulada (mock) através de window.__SMARTPANTRY_GENAI_MOCK__.

  Background:
    Given I have completed the onboarding
    And the pantry has the following items:
      | name   | quantity | unit |
      | Ovos   | 6        | un   |
      | Arroz  | 1        | kg   |
      | Tomate | 3        | un   |

  @structured-display
  Scenario: Display validated recipe times, servings, ingredients, and numbered steps
    Given the AI will return a structured recipe with times, servings, and step timers
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I select the leftover "Arroz"
    And I generate the recipe
    Then I see the structured recipe title "Arroz cremoso com ovos"
    And I see the prep time "10 min", cook time "15 min", and total time "25 min"
    And I see the recipe servings "2 doses"
    And I see 2 structured ingredients and 2 numbered steps
    And step 1 shows a timer of "15 min"

  @validation
  Scenario: Reject an invalid or incomplete structured response from the AI
    Given the AI will return an invalid structured recipe without steps
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I generate the recipe
    Then I see the Sous-Chef error "formato inesperado"
    And I remain on the Sous-Chef screen

  @save-generated
  Scenario: Save a generated structured recipe
    Given the AI will return a structured recipe with times, servings, and step timers
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I generate the recipe
    And I save the generated structured recipe
    Then the generated recipe is marked as saved
    And I open the saved recipes screen
    Then I see the saved recipe "Arroz cremoso com ovos"

  @cook-generated
  Scenario: Start cooking a generated structured recipe
    Given the AI will return a structured recipe with times, servings, and step timers
    When I open the Sous-Chef from the header
    And I select the leftover "Ovos"
    And I generate the recipe
    And I click to finish and cook the generated recipe
    Then I am taken to the meal summary screen for the recipe
