# SmartPantry

Mobile-first, offline-first web app to manage the household pantry, cut food waste and plan meals with what is already at home.

There is no backend: all data lives in the browser (IndexedDB) and can be exported/imported as a JSON file. The app only uses public services:

| Service | Used for |
|---|---|
| [Open Food Facts](https://world.openfoodfacts.org) | Product lookup by barcode (no key needed) |
| [Spoonacular](https://spoonacular.com/food-api) | Recipe search and recipe details |
| [Google Gemini](https://aistudio.google.com) | GenAI Sous-Chef (original recipes from leftovers) |

## Main features

- **Onboarding and profiles**: household profiles with servings, diets, allergies and excluded ingredients; switch profile from the header.
- **Pantry**: add, edit, filter by category and remove products (with confirmation); custom categories; mandatory expiry date; products expiring in less than 48 hours are highlighted.
- **Barcode**: read a barcode with the camera or from an image, prefill the form from Open Food Facts and review before saving; manual entry as fallback.
- **Recipes**: suggestions matched against the pantry, with the percentage of ingredients in stock, missing ingredients (sent to the shopping list in one click) and personal filters from the active profile.
- **GenAI Sous-Chef**: creates a structured recipe from selected leftovers, respecting the active profile.
- **Recipe book**: save recipes, collections, times cooked counter, available offline.
- **Cook Mode**: step-by-step carousel with the ingredients of each step and timers (start, pause, reset, alert at the end).
- **Meal completion**: summary of consumed quantities, deducts the pantry stock (or skips it) and saves the recipe.
- **Shopping list**: available in the header of the main screens; transfers bought items to the pantry in batch.
- **Settings**: profile management and JSON export/import (merge or replace).

## Requirements

- [Node.js](https://nodejs.org) `^22.18.0` or `>=24.12.0` (comes with npm)
- Google Chrome (recommended; it is also the browser used by the Katalon tests)
- [Katalon Studio](https://katalon.com/download) 11 or later, only to run the BDD tests

## 1. Install

```sh
git clone https://github.com/GoncaloSantosDev16/smartpantry.git
cd smartpantry
npm install
```

## 2. API keys (`.env.local`)

Create a file called `.env.local` in the project root (next to `package.json`) with:

```env
# Spoonacular (recipe search) — project key, ready to use
VITE_SPOONACULAR_KEY=6e0bea54d249435582c8ef3a3e72c5c0

# Google Gemini (GenAI Sous-Chef) — use your own free key
VITE_GENAI_API_KEY=your_gemini_api_key
VITE_GENAI_MODEL=gemini-3.8-flash
```

Or copy the template and fill it in: `cp .env.example .env.local`.

- **Spoonacular**: the key above already works. The free plan has a daily quota (150 points); when it runs out the app shows "Limite diário da API atingido" until the next day. To use your own key, create an account at [spoonacular.com/food-api](https://spoonacular.com/food-api) and copy it from **Console → Profile**.
- **Gemini**: sign in at [Google AI Studio](https://aistudio.google.com/apikey), click **Create API key** and paste it in `VITE_GENAI_API_KEY`. Without it everything works except generating recipes in the Sous-Chef.
- `.env.local` is ignored by Git. Vite only reads it at startup: **restart `npm run dev` after changing it**.

## 3. Run

```sh
npm run dev
```

Open <http://localhost:5173>. On a phone on the same network, use `npm run dev -- --host` and open the address shown in the terminal (the camera needs HTTPS or `localhost`; on a phone use the image upload or the manual entry).

### Production build and offline mode

```sh
npm run build
npm run preview
```

Open <http://localhost:4173>. In the build the app registers a service worker (PWA): after the first visit it opens without internet, keeps reading barcodes from images and shows the saved recipes. In Chrome it can also be installed as an app (install icon in the address bar). The service worker is disabled in `npm run dev` so it does not interfere with development or with the Katalon tests.

## 4. Unit tests (Vitest)

```sh
npm test
```

Coverage report: `npx vitest run --coverage` (output in `coverage/`).

## 5. BDD tests (Katalon + Cucumber)

The Gherkin features are in `testes-cucumber/Include/features` and the Groovy step definitions in `testes-cucumber/Include/scripts/groovy/smartpantry/steps`.

1. Start the app and leave it running: `npm run dev`. The tests open **http://localhost:5173**, so this port must be free (if Vite says it is using 5174, close the other process and start again).
2. In Katalon Studio: **File → Open Project** and choose the `testes-cucumber` folder.
3. Open **Test Suites → AllTests** (full regression) or one of the suites below.
4. Pick **Chrome** in the Run button and run it.
5. The Pass/Fail report is in **Reports** (inside Katalon) and in `testes-cucumber/Reports`.

The tests do not need API keys or internet: Spoonacular, Gemini and Open Food Facts are simulated in development mode (`window.__SMARTPANTRY_SPOONACULAR_MOCK__`, `__SMARTPANTRY_GENAI_MOCK__` and `__SMARTPANTRY_OFF_MOCK__`). These mocks are removed from the production build.

| Suite | User stories |
|---|---|
| OnboardingSuite | US-01 Onboarding |
| ProfileSuite | US-02 Switch profile, US-26 Manage profiles |
| PantrySuite | US-03/04 Pantry, US-06 Expiry alert, US-07/08 Barcode and manual entry |
| CustomCategoriesSuite | US-05 Custom categories |
| QuantityValidationSuite | Quantity validation |
| RecipeDiscoverySuite | US-09 Suggestions, US-10 Coverage %, US-12 Missing ingredients |
| PersonalFiltersSuite | US-11 Personal filters |
| RecipeBookSuite | US-13 Save, US-14 Collections, US-15 Times cooked, US-16 Offline |
| RecipeSaveSuite / SavedRecipesSuite | US-13 / US-16 |
| SousChefSuite / StructuredRecipeSuite | US-17 Sous-Chef / US-18 Structured recipe |
| CookModeSuite | US-19 Carousel, US-20 Timers |
| MealCompletionSuite | US-21 Summary, US-22 Deduct stock, US-23 Save on completion |
| ShoppingListSuite | US-24 Shopping list, US-25 Transfer to pantry |
| DataPortabilitySuite | US-27 Export, US-28 Import |
| AllTests / SiteTest | All of the above |

Each test starts from a clean browser and goes through onboarding, so the tests do not depend on each other or on existing data.

## Project structure

```
src/
  views/        screens (pantry, recipes, Sous-Chef, saved, recipe detail, summary, settings)
  components/   reusable components (scanner, carousel, timers, shopping list, ...)
  stores/       Pinia stores (pantry, profiles, recipes, collections, categories, shopping list)
  services/     API clients and business rules (Open Food Facts, Spoonacular, Gemini, expiry, stock, export/import)
  db/           IndexedDB schema (Dexie)
public/         icons and PWA images
testes-cucumber/  Katalon project (features, steps, test cases and suites)
docs/           technical notes (GenAI integration, barcode spike)
```

## Troubleshooting

| Problem | Fix |
|---|---|
| Recipes show "Falta VITE_SPOONACULAR_KEY no .env.local" | Check `VITE_SPOONACULAR_KEY` in `.env.local` and restart `npm run dev`. |
| Recipes show "Limite diário da API atingido" | The Spoonacular free quota is over; wait until the next day or use another key. |
| Sous-Chef says "A chave da API de IA não está configurada" | Fill in `VITE_GENAI_API_KEY` and restart `npm run dev`. |
| Camera does not open | Allow the camera in the browser; it only works on `localhost` or HTTPS. Use **Image** or **Manual** instead. |
| Katalon: "A app não respondeu… npm run dev" | `npm run dev` is not running or is on a port other than 5173. |
| Old version after an update (build) | Reload the page twice, or clear the site data in DevTools → Application. |
| Start from zero | Settings → export a backup if needed, then clear the site data in the browser. |
