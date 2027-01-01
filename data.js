export const ingredients = ['Spinach', 'Lemon', 'Eggs', 'Chickpeas', 'Cherry tomatoes', 'Avocado', 'Salmon', 'Farro'];

export const recipes = [
  {
    id: 'salmon', name: 'Lemon herb salmon', photo: 'assets/salmon.jpg',
    category: 'Fish', tags: ['High protein', 'Easy'], minutes: 25, difficulty: 'Easy', rating: 5, yield: 2,
    calories: 460, protein: 34, carbs: 28, fat: 23, fiber: 5, cost: 5.5,
    ingredients: 'Salmon — 2 fillets\nLemon — 1\nSpinach — 2 cups\nPotatoes — 250 g',
    steps: 'Roast the potatoes until tender.\nSeason the salmon with lemon and herbs, then roast until cooked through.\nWilt the spinach and serve alongside.',
    notes: 'Extra lemon at the table makes it even better.',
  },
  {
    id: 'bowl', name: 'Rainbow chickpea bowl', photo: 'assets/bowl.jpg',
    category: 'Vegetarian', tags: ['High fiber', 'Easy'], minutes: 15, difficulty: 'Easy', rating: 5, yield: 2,
    calories: 410, protein: 15, carbs: 53, fat: 15, fiber: 12, cost: 2.4,
    ingredients: 'Chickpeas — 1 can\nSpinach — 2 cups\nAvocado — 1\nCherry tomatoes — 1 cup\nLemon — 1',
    steps: 'Rinse the chickpeas and chop the vegetables.\nDivide everything into bowls.\nFinish with lemon and olive oil.',
    notes: 'Keep the avocado separate when packing leftovers.',
  },
  {
    id: 'toast', name: 'Avocado & egg toast', photo: 'assets/toast.jpg',
    category: 'Vegetarian', tags: ['Breakfast', 'Easy'], minutes: 10, difficulty: 'Easy', rating: 4, yield: 1,
    calories: 340, protein: 15, carbs: 30, fat: 18, fiber: 8, cost: 1.8,
    ingredients: 'Eggs — 1\nAvocado — ½\nSourdough — 1 slice\nLemon — 1 wedge',
    steps: 'Toast the bread and mash the avocado with lemon.\nFry the egg and place it on top.',
    notes: 'A pinch of chili flakes works nicely.',
  },
  {
    id: 'pasta', name: 'Pesto & tomato pasta', photo: 'assets/pasta.jpg',
    category: 'Vegetarian', tags: ['Easy'], minutes: 22, difficulty: 'Easy', rating: 4, yield: 3,
    calories: 490, protein: 16, carbs: 67, fat: 17, fiber: 6, cost: 2.6,
    ingredients: 'Pasta — 225 g\nCherry tomatoes — 2 cups\nSpinach — 2 cups\nPesto — 4 tbsp',
    steps: 'Cook the pasta and save a cup of cooking water.\nToss with pesto, spinach, and sliced tomatoes.\nAdd a little cooking water and serve.',
    notes: '',
  },
  {
    id: 'grain', name: 'Roasted vegetable farro', photo: 'assets/grain.jpg',
    category: 'Vegetarian', tags: ['High fiber'], minutes: 35, difficulty: 'Moderate', rating: 0, yield: 3,
    calories: 430, protein: 14, carbs: 57, fat: 16, fiber: 10, cost: 3.2,
    ingredients: 'Farro — 1 cup\nCherry tomatoes — 2 cups\nGreen beans — 200 g\nLemon — 1',
    steps: 'Simmer the farro until tender and drain.\nRoast the tomatoes and green beans.\nToss with the farro and dress with lemon.',
    notes: '',
  },
];

export const demoFood = {
  name: 'Greek yogurt with berries', calories: 210, protein: 21, carbs: 25, fat: 3, fiber: 4,
};
