@SCRUM-42 @US-14 @recipes @collections
Feature: Organize saved recipes in collections
  As a SmartPantry user
  I want to group my saved recipes in collections (folders)
  So that I can quickly find the recipes I want to cook

  # Uma receita pode estar em várias coleções (funcionam como etiquetas).
  # Apagar uma coleção não apaga as receitas que estavam nela.

  Background:
    Given I have completed the onboarding
    And a saved recipe "Arroz de frango com legumes" exists
    And a saved recipe "Omelete de queijo" exists

  # ----------------------------------------------------------------------
  # Criar coleções
  # ----------------------------------------------------------------------

  @create
  Scenario: Create a collection on the saved recipes screen
    When I open the saved recipes screen
    And I create the collection "Jantares rápidos"
    Then I see the collection "Jantares rápidos"
    And the collection "Jantares rápidos" is selected
    And I see the empty collection message

  @create @validation
  Scenario: Two collections cannot have the same name
    Given a collection "Jantares rápidos" exists
    When I open the saved recipes screen
    And I create the collection "jantares rápidos"
    Then I see the collection error "Já existe uma coleção com esse nome."

  # ----------------------------------------------------------------------
  # Juntar e tirar receitas (botão "Coleções" no detalhe da receita)
  # ----------------------------------------------------------------------

  @recipe
  Scenario: Add a recipe to a collection from its details
    Given a collection "Jantares rápidos" exists
    When I open the saved recipes screen
    And I open the saved recipe "Omelete de queijo"
    And I open the collections of the recipe
    And I add the recipe to the collection "Jantares rápidos"
    Then the recipe is in the collection "Jantares rápidos"

  @recipe
  Scenario: A recipe can be in several collections
    Given a collection "Jantares rápidos" exists
    And a collection "Vegetariano" exists
    When I open the saved recipes screen
    And I open the saved recipe "Omelete de queijo"
    And I open the collections of the recipe
    And I add the recipe to the collection "Jantares rápidos"
    And I add the recipe to the collection "Vegetariano"
    Then the recipe is in the collection "Jantares rápidos"
    And the recipe is in the collection "Vegetariano"

  @recipe @create
  Scenario: Create a collection from the recipe details
    When I open the saved recipes screen
    And I open the saved recipe "Omelete de queijo"
    And I open the collections of the recipe
    And I create the collection "Sobremesas" from the recipe
    Then the recipe is in the collection "Sobremesas"

  @recipe
  Scenario: Remove a recipe from a collection
    Given a collection "Jantares rápidos" with the recipe "Omelete de queijo" exists
    When I open the saved recipes screen
    And I open the saved recipe "Omelete de queijo"
    And I open the collections of the recipe
    And I remove the recipe from the collection "Jantares rápidos"
    Then the recipe is not in the collection "Jantares rápidos"

  # ----------------------------------------------------------------------
  # Filtrar, mudar o nome e apagar (ecrã das receitas guardadas)
  # ----------------------------------------------------------------------

  @filter
  Scenario: Filter the saved recipes by collection
    Given a collection "Jantares rápidos" with the recipe "Omelete de queijo" exists
    When I open the saved recipes screen
    And I filter by the collection "Jantares rápidos"
    Then I see 1 saved recipe
    And I see the saved recipe "Omelete de queijo"
    When I show all the saved recipes
    Then I see 2 saved recipes

  @rename
  Scenario: Rename a collection
    Given a collection "Jantares rápidos" with the recipe "Omelete de queijo" exists
    When I open the saved recipes screen
    And I filter by the collection "Jantares rápidos"
    And I rename the selected collection to "Jantares da semana"
    Then I see the collection "Jantares da semana"
    And I do not see the collection "Jantares rápidos"
    And I see the saved recipe "Omelete de queijo"

  @delete
  Scenario: Deleting a collection keeps its recipes
    Given a collection "Jantares rápidos" with the recipe "Omelete de queijo" exists
    When I open the saved recipes screen
    And I filter by the collection "Jantares rápidos"
    And I delete the selected collection
    Then I do not see the collection "Jantares rápidos"
    And I see 2 saved recipes
