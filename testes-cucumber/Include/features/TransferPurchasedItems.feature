@SCRUM-53 @US-25 @shopping-list
Feature: Transfer the bought items to the pantry in batch
  As a SmartPantry user
  I want to move the items I checked on the shopping list to the pantry,
  with a category, quantity and expiry date for each one
  So that I do not have to add every product by hand after shopping

  # The expiry date is mandatory and cannot be in the past (SCRUM-178).

  Background:
    Given I am on the dashboard with an empty shopping list
    And the shopping list has the items:
      | name  | quantity | unit | bought |
      | Leite | 2        | L    | yes    |
      | Ovos  | 12       | un   | yes    |
      | Pão   | 1        | un   | no     |

  # ----------------------------------------------------------------------
  # Batch transfer screen
  # ----------------------------------------------------------------------

  Scenario: Only the bought items are offered for transfer
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    Then the transfer lists "Leite" and "Ovos"
    And the transfer does not list "Pão"
    And the transfer proposes the quantity "2" "L" for "Leite"

  Scenario: The bought items go to the pantry and leave the shopping list
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And I confirm the transfer
    Then the pantry lists the product "Leite" with quantity "2"
    And the pantry lists the product "Ovos" with quantity "12"
    And I do not see "Leite" in the shopping list
    And I do not see "Ovos" in the shopping list
    And I see "Pão" in the shopping list

  # ----------------------------------------------------------------------
  # Category, quantity and expiry date for each item
  # ----------------------------------------------------------------------

  Scenario: I can set the category, quantity and expiry date of each item
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And for "Leite" I set the category "Laticínios", the quantity "1" and the expiry in 5 days
    And I confirm the transfer
    Then the pantry lists the product "Leite" with quantity "1"
    And the product "Leite" is in the category "Laticínios"
    And the product "Leite" expires in 5 days

  Scenario: An item expiring within 48 hours is highlighted after the transfer
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And for "Leite" I set the expiry in 1 day
    And I confirm the transfer
    Then the product "Leite" is highlighted in the pantry
    And the expiring items alert lists "Leite"

  Scenario: An item left out of the transfer stays on the shopping list
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And I leave "Ovos" out of the transfer
    And I confirm the transfer
    Then the pantry lists the product "Leite" with quantity "2"
    And the pantry no longer lists the product "Ovos"
    And the item "Ovos" is shown as bought

  # ----------------------------------------------------------------------
  # Validation
  # ----------------------------------------------------------------------

  @validation
  Scenario: The expiry date is required
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    Then I see a transfer error on "Leite"
    And I cannot confirm the transfer

  @validation
  Scenario: A past expiry date is not accepted
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And for "Leite" I set the expiry in -1 days
    Then I see a transfer error on "Leite"
    And I cannot confirm the transfer

  @validation
  Scenario: The quantity must be greater than zero
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And for "Leite" I set the quantity "0"
    Then I see a transfer error on "Leite"
    And I cannot confirm the transfer

  @validation
  Scenario: Units only accept whole numbers
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And for "Ovos" I set the quantity "1.5"
    Then I see a transfer error on "Ovos"
    And I cannot confirm the transfer

  @validation
  Scenario: The transfer is not offered when nothing is bought
    Given nothing on the shopping list is bought
    When I open the shopping list from the header
    Then I cannot transfer items to the pantry

  # ----------------------------------------------------------------------
  # Cancel and persistence
  # ----------------------------------------------------------------------

  Scenario: Cancelling the transfer changes nothing
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And I cancel the transfer
    Then the pantry no longer lists the product "Leite"
    And the item "Leite" is shown as bought
    And the item "Ovos" is shown as bought

  @persistence
  Scenario: The transfer is kept after reloading the app
    When I open the shopping list from the header
    And I start transferring the bought items to the pantry
    And every item in the transfer expires in 10 days
    And I confirm the transfer
    And I reload the app
    Then the pantry lists the product "Leite" with quantity "2"
    And the pantry lists the product "Ovos" with quantity "12"
    When I open the shopping list from the header
    Then I do not see "Leite" in the shopping list
    And I see "Pão" in the shopping list
