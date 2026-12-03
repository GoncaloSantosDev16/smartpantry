@SCRUM-48 @US-20 @recipes @cooking @timers
Feature: Step timers (start, pause, reset) with an alert
  As a SmartPantry user
  I want to start, pause and reset the timer of a cooking step
  So that I am warned when the step is done, like on a kitchen robot

  # A receita "Ovo cozido" é guardada diretamente no IndexedDB, com tempos curtos
  # para o teste não demorar:
  #   1. Põe a água a ferver.            (sem temporizador)
  #   2. Coze o ovo.                     (3 segundos)
  #   3. Arrefece o ovo em água fria.    (60 segundos)
  # Os temporizadores continuam a contar quando se muda de passo e aparecem
  # na barra "Temporizadores" no topo do carrossel.

  Background:
    Given I have completed the onboarding
    And a saved recipe with timed steps exists
    When I open the saved recipes screen
    And I open the saved recipe "Ovo cozido"
    And I start cooking

  # ----------------------------------------------------------------------
  # Iniciar, pausar e repor
  # ----------------------------------------------------------------------

  @start
  Scenario: A step without a timer has no timer controls
    Then I see cooking step 1 of 3
    And the cooking step has no timer

  @start
  Scenario: Starting a timer counts down
    When I go to the next cooking step
    And I go to the next cooking step
    Then the step timer shows "01:00"
    And the step timer is stopped
    When I start the step timer
    Then the step timer is running
    And the step timer counts down

  @pause
  Scenario: Pausing a timer stops the countdown
    When I go to the next cooking step
    And I go to the next cooking step
    And I start the step timer
    And I pause the step timer
    Then the step timer is paused
    And the step timer does not change

  @reset
  Scenario: Resetting a timer puts back the full time
    When I go to the next cooking step
    And I go to the next cooking step
    And I start the step timer
    And I pause the step timer
    And I reset the step timer
    Then the step timer shows "01:00"
    And the step timer is stopped

  # ----------------------------------------------------------------------
  # Alerta quando chega a zero
  # ----------------------------------------------------------------------

  @alert
  Scenario: An alert is shown when the timer reaches zero
    When I go to the next cooking step
    And I start the step timer
    Then I see the timer alert "Passo 2 terminou!"
    And the step timer shows "00:00"
    And the step timer is done
    When I dismiss the timer alert
    Then I do not see the timer alert

  # ----------------------------------------------------------------------
  # Vários temporizadores ao mesmo tempo
  # ----------------------------------------------------------------------

  @background
  Scenario: A timer keeps counting when I change step
    When I go to the next cooking step
    And I go to the next cooking step
    And I start the step timer
    And I go back to the previous cooking step
    Then I see cooking step 2 of 3
    And the timers bar shows a running timer for step 3

  @background @pause
  Scenario: A running timer can be paused from the timers bar
    When I go to the next cooking step
    And I go to the next cooking step
    And I start the step timer
    And I go back to the previous cooking step
    And I pause the timer of step 3 from the timers bar
    Then the timers bar shows a paused timer for step 3
