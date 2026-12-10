# SmartPantry

Mobile-first web application developed for intelligent pantry management, food waste reduction, and meal planning, ensuring full offline-first functionality.

## Project Setup

### 1. Install Dependencies

```sh
npm install
```

### 2. Obtain the API Keys

The application requires two free API keys to enable recipe search and the AI Sous-Chef:

- **Spoonacular API (`VITE_SPOONACULAR_KEY`):**
  1. Create an account or log in at [Spoonacular Food API](https://spoonacular.com/food-api).
  2. Open the [API Console](https://spoonacular.com/food-api/console#Profile) and go to **Profile**.
  3. Copy your **API Key**.

- **Google Gemini API (`VITE_GENAI_API_KEY`):**
  1. Sign in with a Google account at [Google AI Studio](https://aistudio.google.com/apikey).
  2. Click **Create API key** and select a project (or create a new one).
  3. Copy the generated **API Key**.

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory of the project (or copy `.env.example`):

```sh
cp .env.example .env.local
```

Open `.env.local` and paste the keys obtained in the previous step:

```env
VITE_SPOONACULAR_KEY=your_spoonacular_api_key
VITE_GENAI_API_KEY=your_genai_api_key
VITE_GENAI_MODEL=gemini-3.8-flash
```

### 4. Run in Development Mode

```sh
npm run dev
```

The application will be available at `http://localhost:5173`.

### 5. Build for Production

```sh
npm run build
npm run preview
```

### 6. Run Unit Tests

```sh
npx vitest run
```