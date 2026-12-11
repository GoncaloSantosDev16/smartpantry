# SmartPantry

Aplicação web para gerir a despensa de casa, evitar desperdício e decidir o que cozinhar com o que já temos. Foi pensada primeiro para o telemóvel e funciona sem internet.

Não há backend. Os dados ficam guardados no próprio browser (IndexedDB) e podem ser exportados e importados num ficheiro JSON, nas Definições.

Serviços externos usados:

- Open Food Facts: procurar o produto pelo código de barras (não precisa de chave)
- Spoonacular: pesquisar receitas
- Google Gemini: o Sous-Chef, que cria receitas com as sobras da despensa

## O que a app faz

- Perfis da casa com doses, dietas, alergias e ingredientes a evitar. Dá para trocar de perfil no cabeçalho.
- Despensa: adicionar, editar, filtrar por categoria e remover produtos (pede confirmação). A validade é obrigatória e os produtos que expiram em menos de 48 horas aparecem destacados.
- Ler o código de barras com a câmara ou a partir de uma foto. O formulário fica preenchido com os dados do Open Food Facts e o utilizador revê antes de guardar. Se o código não existir, preenche à mão.
- Sugestões de receitas com base na despensa, com a percentagem de ingredientes que já temos e os que faltam (que podem ir para a lista de compras).
- Sous-Chef: escolhem-se as sobras e a IA cria uma receita que respeita o perfil ativo.
- Livro de receitas com coleções e contador de vezes cozinhadas. As receitas guardadas abrem sem internet.
- Modo de cozinha: passos num carrossel, só com os ingredientes de cada passo, e temporizadores.
- No fim da refeição aparece o resumo do que se gastou e o stock da despensa é atualizado.
- Lista de compras acessível nos ecrãs principais. Os itens comprados passam para a despensa de uma vez.

## O que é preciso

- Node.js 22.18 ou mais recente (ou 24.12+), que já traz o npm
- Google Chrome
- Katalon Studio 11, só para correr os testes BDD

## Instalação

Extrair o zip (ou fazer `git clone https://github.com/GoncaloSantosDev16/smartpantry.git`), abrir um terminal na pasta do projeto e correr:

```sh
npm install
```

## Chaves das APIs

A chave do Spoonacular já está abaixo. A do Gemini não pode ficar no GitHub (o GitHub bloqueia chaves da Google em repositórios públicos), por isso vem preenchida no README do zip da entrega. Quem clonar o repositório usa a sua. Se tiver chaves próprias, pode usá-las em vez das nossas.

Criar um ficheiro `.env.local` na raiz do projeto (ao lado do `package.json`) com:

```env
VITE_SPOONACULAR_KEY=6e0bea54d249435582c8ef3a3e72c5c0
VITE_GENAI_API_KEY=cola_aqui_a_chave_do_gemini
VITE_GENAI_MODEL=gemini-3.5-flash-lite
```

Também dá para copiar o `.env.example` para `.env.local` e preencher.

Notas:

- O Vite só lê o `.env.local` quando arranca. Depois de o alterar é preciso parar e voltar a correr o `npm run dev`.
- O plano grátis do Spoonacular tem um limite diário. Quando acaba, a app mostra "Limite diário da API atingido" e volta a funcionar no dia seguinte.
- O Gemini grátis também tem limite por minuto. Se o Sous-Chef der erro de limite, basta esperar um pouco.
- Para criar chaves próprias: Spoonacular em https://spoonacular.com/food-api (Console > Profile) e Gemini em https://aistudio.google.com/apikey.

## Correr a app

```sh
npm run dev
```

Abrir http://localhost:5173.

Para testar no telemóvel na mesma rede: `npm run dev -- --host` e abrir o endereço que aparece no terminal. A câmara só funciona em `localhost` ou HTTPS, por isso no telemóvel o mais simples é usar a opção Imagem ou Manual.

### Versão final e modo offline

```sh
npm run build
npm run preview
```

Abrir http://localhost:4173. Nesta versão a app regista um service worker: depois da primeira visita abre sem internet, continua a ler códigos de barras a partir de imagens e mostra as receitas guardadas. No Chrome também pode ser instalada como app (ícone na barra de endereço).

No `npm run dev` o service worker está desligado de propósito, para não atrapalhar o desenvolvimento nem os testes do Katalon.

## Testes unitários

```sh
npm test
```

Para ver a cobertura: `npx vitest run --coverage` (fica na pasta `coverage`).

## Testes BDD (Katalon)

As features em Gherkin estão em `testes-cucumber/Include/features` e os steps em Groovy em `testes-cucumber/Include/scripts/groovy/smartpantry/steps`.

1. Correr `npm run dev` e deixar a correr. Os testes abrem http://localhost:5173, por isso essa porta tem de estar livre (se o Vite disser que está a usar a 5174, há outro processo na 5173).
2. No Katalon: File > Open Project e escolher a pasta `testes-cucumber`.
3. Abrir Test Suites > AllTests (corre tudo) ou uma das suites abaixo.
4. Escolher Chrome no botão Run.
5. O relatório fica em Reports, dentro do Katalon.

Os testes não precisam de chaves nem de internet. Em modo de desenvolvimento o Spoonacular, o Gemini e o Open Food Facts são simulados (`window.__SMARTPANTRY_SPOONACULAR_MOCK__`, `__SMARTPANTRY_GENAI_MOCK__` e `__SMARTPANTRY_OFF_MOCK__`). Estas simulações não existem na versão final.

Cada cenário começa com o browser limpo e faz o onboarding, por isso os testes não dependem uns dos outros.

| Suite | User stories |
|---|---|
| OnboardingSuite | US-01 |
| ProfileSuite | US-02, US-26 |
| PantrySuite | US-03, US-04, US-06, US-07, US-08 |
| CustomCategoriesSuite | US-05 |
| QuantityValidationSuite | validação de quantidades |
| RecipeDiscoverySuite | US-09, US-10, US-12 |
| PersonalFiltersSuite | US-11 |
| RecipeBookSuite | US-13, US-14, US-15, US-16 |
| RecipeSaveSuite / SavedRecipesSuite | US-13 / US-16 |
| SousChefSuite / StructuredRecipeSuite | US-17 / US-18 |
| CookModeSuite | US-19, US-20 |
| MealCompletionSuite | US-21, US-22, US-23 |
| ShoppingListSuite | US-24, US-25 |
| DataPortabilitySuite | US-27, US-28 |
| AllTests / SiteTest | todas |

## Estrutura

```
src/
  views/        ecrãs
  components/   componentes reutilizáveis (leitor, carrossel, temporizadores, lista de compras...)
  stores/       stores Pinia
  services/     chamadas às APIs e regras de negócio
  db/           base de dados IndexedDB (Dexie)
public/         ícones e imagens da PWA
testes-cucumber/  projeto Katalon
docs/           notas técnicas
```

## Problemas comuns

- "Falta VITE_SPOONACULAR_KEY no .env.local": o ficheiro não existe, está noutra pasta ou o `npm run dev` não foi reiniciado.
- "A chave da API de IA não está configurada": falta o `VITE_GENAI_API_KEY` no `.env.local`.
- A câmara não abre: dar permissão no browser, ou usar Imagem / Manual.
- O Katalon diz "A app não respondeu": o `npm run dev` não está a correr ou não está na porta 5173.
- Depois de atualizar a versão final continua a aparecer a antiga: recarregar a página duas vezes, ou limpar os dados do site em DevTools > Application.
- Para começar do zero: exportar uma cópia nas Definições (se quiser) e limpar os dados do site no browser.
