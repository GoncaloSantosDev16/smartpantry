Feature: Import data from JSON
  As a SmartPantry user
  I want to import a JSON backup file into the application
  So that I can restore or merge my pantry, profiles, and preferences

  Scenario: Reject an invalid or corrupted JSON file
    Given the application has an existing profile named "Casa"
    And the user navigates to the Settings view
    When the user selects an invalid JSON backup file
    Then the application displays an import validation error message

  Scenario: Import backup using overwrite mode
    Given the application has an existing profile named "Casa"
    And the user navigates to the Settings view
    When the user selects a valid JSON backup file containing profile "BackupFamilia"
    And the user chooses the overwrite import mode and confirms
    Then the application confirms that the data was imported successfully
    And the profile list shows "BackupFamilia" instead of "Casa"

  Scenario: Import backup using merge mode with duplicate resolution
    Given the application has an existing profile named "Casa"
    And the user navigates to the Settings view
    When the user selects a valid JSON backup file containing profiles "Casa" and "Convidados"
    And the user chooses the merge import mode and confirms
    Then the application confirms that the data was imported successfully
    And the profile list shows both "Casa" and "Convidados" without duplicates