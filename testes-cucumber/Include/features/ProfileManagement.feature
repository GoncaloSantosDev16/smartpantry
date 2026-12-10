@SCRUM-54 @US-26 @profiles
Feature: Manage household profiles in the settings
  As a SmartPantry user
  I want to create, edit and delete household profiles in the settings
  So that each person's servings, diet, allergies and excluded ingredients are kept

  # The onboarding creates the default profile "Casa" (2 servings).
  # Allergies and excluded ingredients are stored in lower case.

  Background:
    Given I have completed the onboarding
    And I open the profile settings

  Scenario: Create a profile with servings and restrictions
    When I start a new profile called "Ana"
    And I increase the servings of the profile form to 3
    And I tick the diet "vegetarian"
    And I add the allergy "amendoim" to the profile form
    And I add the excluded ingredient "coentros" to the profile form
    And I save the profile
    Then the settings list the profile "Ana" with 3 servings
    And the profile "Ana" shows "Alergia: amendoim"
    And the profile "Ana" shows "Sem coentros"
    And the profile "Ana" shows "vegetarian"

  Scenario: A new profile is offered in the header profile menu
    Given the settings have a second profile "Ana"
    When I go back to the dashboard
    And I open the profile menu
    Then the profile menu lists "Casa" and "Ana"

  Scenario: A profile needs a name
    When I start a new profile called ""
    Then I cannot save the profile

  Scenario: Cancelling a new profile does not create it
    When I start a new profile called "Rui"
    And I cancel the profile form
    Then the settings do not list the profile "Rui"

  Scenario: Edit the name and servings of a profile
    When I edit the profile "Casa"
    And I rename the profile to "Casa Principal"
    And I increase the servings of the profile form to 4
    And I save the profile
    Then the settings list the profile "Casa Principal" with 4 servings
    And the settings do not list the profile "Casa"

  Scenario: Delete a profile
    Given the settings have a second profile "Ana"
    When I delete the profile "Ana"
    Then the settings do not list the profile "Ana"
    And the settings list the profile "Casa" with 2 servings

  Scenario: The last profile cannot be deleted
    Then the profile "Casa" cannot be deleted

  @persistence
  Scenario: Profiles are kept after reloading the app
    Given the settings have a second profile "Ana"
    When I reload the settings
    Then the settings list the profile "Ana" with 2 servings
