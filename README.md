# AI Health App

A mobile-first web prototype for saving recipes, planning meals, and logging estimated nutrition. The first visit includes sample dishes and two demo food entries.

Run from this folder with Python 3:

```sh
python3 -m http.server 3000
```

Open http://localhost:3000. The app uses browser storage for recipe edits, plans, and food logs. It has no dependencies, account backend, live scanner, or Apple Health connection. The Scan food action demonstrates the flow with a sample product.

The nutrition dashboard opens on Today. Try logging 1½ servings of a saved recipe, adding a recipe to your plan, or saving a cooking note from the recipe editor. Planned meals and logged portions are stored independently.

The sample food photographs are from [Unsplash](https://unsplash.com/).
