import { foodRequest, readBarcode } from './food.js';
import { icon } from './icons.js';

const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const metrics = { calories: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', fiber: 'Fiber' };
const dateKey = (date = new Date()) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const parseDate = value => new Date(value + 'T12:00:00');
const shift = (value, days) => {
  const date = parseDate(value);
  date.setDate(date.getDate() + days);
  return dateKey(date);
};
const format = (value, options) => parseDate(value).toLocaleDateString('en-US', options);
const longDate = value => format(value, { weekday: 'long', month: 'long', day: 'numeric' });
const today = dateKey();
const snapshot = ({ name, photo, source, barcode, reference, ...food }) => ({
  name, photo, source, barcode, reference,
  ...Object.fromEntries(Object.keys(metrics).map(key => [key, food[key] ?? null])),
});
const entry = (food, servings, date) => ({ id: crypto.randomUUID(), food: snapshot(food), servings, date });
const initial = {
  recipes: [], logs: [], plans: [], pantry: [],
};
const storageKey = 'ai-health-tracker-v1';
let state;
try {
  state = JSON.parse(localStorage.getItem(storageKey)) || initial;
} catch {
  state = initial;
}

let screen = 'today';
let selectedDate = today;
let planDate = today;
let filter = 'All';
let query = '';
let priority = 'Use ingredients';
let minFiber = 0;
let timer;
const round = value => Math.round(value * 10) / 10;
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const byId = id => state.recipes.find(recipe => recipe.id === id);
const values = (food, amount = 1) => Object.fromEntries(Object.keys(metrics).map(key => [key, (food[key] || 0) * amount]));
const action = (name, label, { glyph, style = 'secondary', id = '' } = {}) =>
  `<button type="button" class="button ${style}" data-action="${name}" data-id="${esc(id)}">${glyph ? icon(glyph, 17) : ''}${esc(label)}</button>`;
const iconButton = (name, label, glyph, id = '') =>
  `<button type="button" class="icon-button" aria-label="${esc(label)}" data-action="${name}" data-id="${esc(id)}">${icon(glyph, 19)}</button>`;
const image = (food, className = '') => food.photo
  ? `<img class="${className}" src="${esc(food.photo)}" alt="">`
  : `<span class="image-placeholder ${className}">${icon('menu', 26)}</span>`;
const heading = (title, description, button = '') =>
  `<div class="page-heading"><div><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div>${button}</div>`;
const empty = (message, button = '') => `<div class="empty">${icon('empty', 26)}<p>${message}</p>${button}</div>`;
const save = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    notify('Browser storage is full or unavailable. This change lasts until you reload.');
    return false;
  }
};
function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.textContent = ''; }, 4200);
}
function finish(message) {
  dialog.close();
  render();
  if (save()) notify(message);
}
function modal(title, content) {
  dialog.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2>${iconButton('close', 'Close', 'close')}</div>${content}`;
  dialog.setAttribute('aria-labelledby', 'modal-title');
  if (!dialog.open) dialog.showModal();
}

const tabs = [
  ['today', 'Today', 'today'], ['menu', 'Food menu', 'menu'], ['add', 'Add', 'add'],
  ['profile', 'Profile', 'profile'], ['plan', 'Plan', 'plan'],
];
const brand = `<div class="brand"><span class="brand-mark">${icon('logo', 24)}</span><span>AI Health App</span></div>`;
function navigation() {
  return tabs.map(([key, label, glyph]) => `<button type="button" class="nav-button ${key === 'add' ? 'nav-add' : ''}" data-action="nav" data-id="${key}" ${key === screen ? 'aria-current="page"' : ''}><span>${icon(glyph, 21)}</span><span>${label}</span></button>`).join('');
}
function go(target) {
  dialog.close();
  screen = target;
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

function daySummary() {
  const logs = state.logs.filter(log => log.date === selectedDate);
  const totals = Object.fromEntries(Object.keys(metrics).map(key => [
    key, logs.reduce((sum, log) => sum + (log.food[key] || 0) * log.servings, 0),
  ]));
  return { logs, totals };
}
function macroChart(totals) {
  const energy = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const protein = energy ? totals.protein * 400 / energy : 0;
  const carbs = energy ? totals.carbs * 400 / energy : 0;
  const fill = energy
    ? `conic-gradient(#bde5a2 0% ${protein}%, #f1cf83 ${protein}% ${protein + carbs}%, #e9a38a ${protein + carbs}% 100%)`
    : '#365b4c';
  return `<div class="nutrition-card">
    <div class="energy"><span>Calories logged</span><strong>${Math.round(totals.calories).toLocaleString('en-US')}</strong><span>kcal</span></div>
    <div class="macro-body">
      <div class="ring" style="--ring: ${fill}" aria-hidden="true"><div>Macros</div></div>
      <div class="macro-legend">
        ${['protein', 'carbs', 'fat'].map(key => `<div><span class="dot ${key}"></span><span>${metrics[key]}</span><strong>${round(totals[key])} g</strong></div>`).join('')}
      </div>
    </div>
    <button class="text-button light" data-action="nutrition">See nutrition details ${icon('arrow', 16)}</button>
  </div>`;
}
function foodCard(recipe) {
  return `<button type="button" class="food-card" data-action="recipe" data-id="${esc(recipe.id)}">
    <div class="food-photo">${image(recipe)}<span class="photo-tag">${esc(recipe.category)}</span></div>
    <div class="food-card-body"><h3>${esc(recipe.name)}</h3><div class="food-meta">
      <span>${icon('clock', 15)} ${recipe.minutes} min</span><span>${recipe.calories} kcal</span>
      ${recipe.rating ? `<span class="rating">${icon('star', 15)} ${recipe.rating}</span>` : ''}
    </div></div></button>`;
}
function todayView() {
  const { logs, totals } = daySummary();
  return `${heading('Daily intake', '', action('add', 'Log food', { glyph: 'add', style: 'primary' }))}
    <div class="date-control" aria-label="Choose log day">
      ${iconButton('day-back', 'Previous day', 'left')}
      <label class="date-text">${selectedDate === today ? 'Today · ' : ''}${format(selectedDate, { month: 'short', day: 'numeric' })}<input aria-label="Log date" type="date" id="log-date" value="${selectedDate}"></label>
      ${iconButton('day-next', 'Next day', 'right')}
    </div>
    <div class="dashboard-grid">${macroChart(totals)}
      <section class="panel log-panel">
        <div class="section-heading"><h2>Food log</h2><span>${logs.length} ${logs.length === 1 ? 'entry' : 'entries'}</span></div>
        ${logs.length ? logs.map(log => `<div class="log-row">
          ${image(log.food, 'thumb')}
          <div><h3>${esc(log.food.name)}</h3><p>${esc(portionDescription(log))}</p></div>
          <strong>${Math.round(log.food.calories * log.servings)} <small>kcal</small></strong>
          ${iconButton('edit-log', 'Edit ' + log.food.name, 'edit', log.id)}
        </div>`).join('') : empty('No food logged for this day.', action('add', 'Log food'))}
      </section>
    </div>
    ${state.recipes.length ? `<section class="suggestions">
      <div class="section-heading"><h2>From your food menu</h2>${action('nav', 'View food menu', { id: 'menu', style: 'quiet', glyph: 'arrow' })}</div>
      <div class="recipe-grid">${state.recipes.slice(0, 3).map(foodCard).join('')}</div>
    </section>` : ''}`;
}
function menuView() {
  return `${heading('Food menu', 'Browse your saved dishes.', action('new', 'New recipe', { glyph: 'add', style: 'primary' }))}
    <div class="menu-tools">
      <label class="search">${icon('search', 19)}<input id="recipe-search" type="search" placeholder="Search recipes" aria-label="Search recipes" value="${esc(query)}"></label>
      ${action('more-filters', 'More filters', { glyph: 'filter' })}
    </div>
    <div class="chips" aria-label="Recipe filters">${['All', 'Fish', 'High fiber', 'Meat', 'Vegetarian'].map(name =>
      `<button class="chip" data-action="filter" data-id="${name}" aria-pressed="${filter === name}">${name}</button>`).join('')}
      ${minFiber ? `<span class="chip static">${minFiber}+ g fiber</span>` : ''}
    </div><div class="recipe-grid menu-grid" id="menu-results">${menuResults()}</div>`;
}
function menuResults() {
  const results = state.recipes.filter(recipe => {
    const matches = filter === 'All' || recipe.category === filter || (filter === 'High fiber' && recipe.fiber >= 6);
    return matches && recipe.fiber >= minFiber && `${recipe.name} ${recipe.ingredients}`.toLowerCase().includes(query.trim().toLowerCase());
  });
  if (!state.recipes.length) return empty('Your saved recipes will appear here.', action('new', 'Create a recipe'));
  return results.length ? results.map(foodCard).join('') : empty('No recipes match these filters.', action('reset-filters', 'Clear filters'));
}
const ingredientNames = recipe => recipe.ingredients.split('\n').map(line => line.split(/\s+[—–-]\s+/)[0].trim()).filter(Boolean);
const shopping = recipe => ingredientNames(recipe).filter(name => !state.pantry.some(item => item.toLowerCase() === name.toLowerCase()));
function weekDays() {
  const offset = (parseDate(planDate).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => shift(planDate, index - offset));
}
function planView() {
  const week = weekDays();
  const meals = state.plans.filter(plan => plan.date === planDate);
  const grocery = [...new Set(state.plans.filter(plan => week.includes(plan.date)).flatMap(plan => shopping(byId(plan.recipe))))];
  const scores = {
    'Use ingredients': recipe => shopping(recipe).length,
    'More protein': recipe => -recipe.protein,
    'Spend less': recipe => recipe.cost ?? Infinity,
    'Keep it easy': recipe => recipe.minutes + (recipe.difficulty === 'Challenging' ? 60 : recipe.difficulty === 'Moderate' ? 20 : 0),
  };
  const ranked = [...state.recipes].sort((a, b) => scores[priority](a) - scores[priority](b)).slice(0, 3);
  return `${heading('Weekly plan', 'Choose what to cook and see what you’ll need.')}
    <section class="panel">
      <div class="section-heading"><h2>${format(week[0], { month: 'short', day: 'numeric' })} – ${format(week[6], { month: 'short', day: 'numeric' })}</h2><div class="inline">${iconButton('week-back', 'Previous week', 'left')}${iconButton('week-next', 'Next week', 'right')}</div></div>
      <div class="week">${week.map(day => `<button data-action="plan-day" data-id="${day}" aria-pressed="${day === planDate}" aria-label="${longDate(day)}">${format(day, { weekday: 'short' })}<strong>${parseDate(day).getDate()}</strong>${state.plans.some(plan => plan.date === day) ? '<span class="day-dot"></span>' : ''}</button>`).join('')}</div>
      ${meals.length ? meals.map(plan => {
        const recipe = byId(plan.recipe);
        return `<div class="log-row">${image(recipe, 'thumb')}<div><h3>${esc(recipe.name)}</h3><p>Planned meal</p></div>${action('recipe', 'View', { id: recipe.id, style: 'quiet' })}${iconButton('remove-plan', 'Remove ' + recipe.name + ' from plan', 'trash', plan.id)}</div>`;
      }).join('') : '<p class="muted">No meals planned for this day.</p>'}
    </section>
    <div class="plan-layout">
      <section class="panel"><h2>Ingredients on hand</h2>
        <form id="pantry-form" class="pantry-form"><label>Ingredient<input required name="ingredient" type="text" maxlength="60" placeholder="e.g. spinach"></label><button class="button secondary">Add</button></form>
        <div class="chips pantry">
        ${[...new Map([...state.pantry, ...state.recipes.flatMap(ingredientNames)].map(name => [name.toLowerCase(), name])).values()].map(name =>
          `<button class="chip" data-action="pantry" data-id="${esc(name)}" aria-pressed="${state.pantry.some(item => item.toLowerCase() === name.toLowerCase())}">${esc(name)}</button>`).join('')}
        </div></section>
      <section class="panel"><h2>Grocery list</h2>${grocery.length ? `<ul class="groceries">${grocery.map(name => `<li>${esc(name)}</li>`).join('')}</ul>` : '<p class="muted">Ingredients to buy will appear here when you plan meals.</p>'}</section>
    </div>
    <section class="suggestions"><h2>What matters this week?</h2>
      <div class="chips">${Object.keys(scores).map(name => `<button class="chip" data-action="priority" data-id="${name}" aria-pressed="${priority === name}">${name}</button>`).join('')}</div>
      <div class="plan-recipes">${!ranked.length ? empty('Save a recipe to get meal suggestions.', action('new', 'New recipe')) : ranked.map(recipe => `<div class="panel suggestion-row">${image(recipe, 'thumb')}<div><h3>${esc(recipe.name)}</h3><p>${shopping(recipe).length} to buy · ${recipe.minutes} min · ${recipe.protein} g protein${recipe.cost != null ? ` · ~$${recipe.cost.toFixed(2)}/serving` : ''}</p></div>${action('plan-meal', 'Plan meal', { id: recipe.id })}</div>`).join('')}</div>
    </section>`;
}
function profileView() {
  return `${heading('Profile', '')}
    <section class="panel profile-panel">
      <div class="settings-row"><div><h3>Data storage</h3><p>Your recipes, meals, and food log are stored in this browser. They do not sync across devices.</p></div></div>
      <div class="settings-row"><div><h3>Food data</h3><p>Barcode matches come from <a href="https://world.openfoodfacts.org/" rel="noreferrer" target="_blank">Open Food Facts</a>.</p></div></div>
      <div class="settings-row"><div><h3>Apple Health</h3></div><span class="badge">Not connected</span></div>
    </section>`;
}
function render() {
  document.querySelector('#sidebar').innerHTML = brand + `<nav aria-label="Main navigation">${navigation()}</nav><div class="sidebar-footer"><span></span> Stored on this device</div>`;
  document.querySelector('#mobile-header').innerHTML = brand;
  document.querySelector('#mobile-nav').innerHTML = navigation();
  main.innerHTML = ({ today: todayView, menu: menuView, plan: planView, profile: profileView })[screen]();
}

function addMenu() {
  modal('Add to your app', `<div class="action-list">
    <button data-action="scan"><span>${icon('scan')}</span><strong>Scan food<small>Look up a packaged food by barcode</small></strong>${icon('right')}</button>
    <button data-action="manual"><span>${icon('edit')}</span><strong>Enter food manually<small>Log nutrition from a label</small></strong>${icon('right')}</button>
    <button data-action="saved"><span>${icon('menu')}</span><strong>Log saved recipe<small>Choose a dish and portion</small></strong>${icon('right')}</button>
    <button data-action="new"><span>${icon('book')}</span><strong>New recipe<small>Save a dish to your food menu</small></strong>${icon('right')}</button>
  </div>`);
}
function recipeView(recipe) {
  modal(esc(recipe.name), `
    <div class="detail-photo">${image(recipe)}</div>
    <div class="detail-meta"><span class="badge">${esc(recipe.category)}</span><span>${recipe.minutes} min · ${esc(recipe.difficulty)} · ${recipe.yield} ${recipe.yield === 1 ? 'serving' : 'servings'}</span><span class="rating">${recipe.rating ? '★ ' + recipe.rating + '/5' : 'Unrated'}</span></div>
    <div class="modal-actions start">
      ${action('log', 'Log portion', { glyph: 'add', style: 'primary', id: recipe.id })}
      ${action('plan-meal', 'Add to plan', { glyph: 'plan', id: recipe.id })}
      ${action('edit-recipe', 'Edit recipe', { glyph: 'edit', id: recipe.id, style: 'quiet' })}
    </div>
    <h3>Estimated nutrition per serving</h3>${metricStrip(recipe)}
    <div class="detail-lines"><h3>Ingredients</h3><p>${esc(recipe.ingredients)}</p><h3>Steps</h3><p>${esc(recipe.steps)}</p>
    <h3>Cooking notes</h3><p>${esc(recipe.notes || 'No cooking notes yet.')}</p></div>`);
}
function metricStrip(food, servings = 1, keys = ['calories', 'protein', 'carbs', 'fat']) {
  const amounts = values(food, servings);
  return `<div class="metric-strip">${keys.map(key => `<div><strong>${key === 'calories' ? Math.round(amounts[key]) : round(amounts[key])}${key === 'calories' ? '' : ' g'}</strong><span>${metrics[key]}</span></div>`).join('')}</div>`;
}
function recipeEditor(recipe = {}) {
  const field = (label, key, type = 'text', attrs = '') => `<label>${label}<input name="${key}" type="${type}" value="${esc(recipe[key])}" ${attrs}></label>`;
  const textarea = (label, key, attrs = '') => `<label>${label}<textarea name="${key}" rows="3" ${attrs}>${esc(recipe[key])}</textarea></label>`;
  modal(recipe.id ? 'Edit recipe' : 'New recipe', `<form id="recipe-form" data-id="${recipe.id || ''}">
    <label class="photo-field">${image(recipe, 'thumb')}<span>Dish photo<input name="photo" type="file" accept="image/*"></span></label>
    ${field('Recipe name', 'name', 'text', 'required maxlength="90"')}
    <div class="fields">
    <label>Category<select name="category">${['Vegetarian', 'Fish', 'Meat', 'Other'].map(value => `<option ${recipe.category === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    <label>Difficulty<select name="difficulty">${['Easy', 'Moderate', 'Challenging'].map(value => `<option ${recipe.difficulty === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label>
    ${field('Time (minutes)', 'minutes', 'number', 'required min="1" max="1440"')}
    ${field('Servings made', 'yield', 'number', 'required min="0.25" step="0.25" max="200"')}
    <label>Rating<select name="rating">${[0, 1, 2, 3, 4, 5].map(value => `<option value="${value}" ${recipe.rating === value ? 'selected' : ''}>${value ? value + ' / 5' : 'Unrated'}</option>`).join('')}</select></label>
    ${field('Cost per serving ($)', 'cost', 'number', 'min="0" step="0.01"')}
    </div>
    ${textarea('Ingredients (one per line)', 'ingredients', 'required placeholder="Spinach — 2 cups"')}
    ${textarea('Steps', 'steps', 'required')}
    ${textarea('Cooking notes', 'notes')}
    <fieldset><legend>Estimated nutrition per serving</legend><div class="fields">${Object.entries(metrics).map(([key, label]) =>
      field(label + (key === 'calories' ? ' (kcal)' : ' (g)'), key, 'number', 'required min="0" step="0.1" max="10000"')).join('')}</div></fieldset>
    <p id="form-error" role="alert"></p>
    <div class="modal-actions"><button class="button primary">Save recipe</button></div>
  </form>`);
}
function savedRecipes() {
  modal('Choose a recipe', `<div class="action-list">${!state.recipes.length ? empty('You haven’t saved any recipes yet.', action('new', 'Create a recipe')) : state.recipes.map(recipe => `<button data-action="log" data-id="${esc(recipe.id)}">${image(recipe, 'thumb')}<strong>${esc(recipe.name)}<small>${recipe.calories} kcal per serving</small></strong>${icon('right')}</button>`).join('')}</div>`);
}
function portionDescription(log) {
  const reference = log.food.reference;
  if (reference?.amount && reference.unit) return round(reference.amount * log.servings) + ' ' + reference.unit;
  return log.servings + (log.servings === 1 ? ' serving' : ' servings');
}
function logForm(food, record) {
  const amount = record?.servings ?? 1;
  modal(record ? 'Edit food entry' : 'Log portion', `<form id="log-form">
    <h3>${esc(food.name)}</h3>
    ${food.source ? `<span class="badge">${esc(sources[food.source])}</span>` : ''}
    ${food.reference ? `<p class="muted">Nutrition reference: ${esc(food.reference.label)}</p>` : ''}
    <div class="fields"><label>Servings<input name="servings" type="number" min="0.001" max="100" step="0.001" value="${amount}" required inputmode="decimal"></label>
    <label>Date<input name="date" type="date" value="${record?.date || selectedDate}" required></label></div>
    <div class="chips">${[0.5, 1, 1.5, 2].map(size => `<button type="button" class="chip" data-action="portion" data-id="${size}" aria-pressed="${amount === size}">${size}×</button>`).join('')}</div>
    ${food.reference?.amount ? `<label>Amount eaten (${food.reference.unit})<input name="weight" type="number" min="0.01" step="any" value="${round(amount * food.reference.amount)}" inputmode="decimal"></label>` : ''}
    <div id="portion-preview" aria-live="polite">${metricStrip(food, amount)}</div>
    <div class="modal-actions">${record ? action('remove-log', 'Delete entry', { id: record.id, style: 'quiet' }) : ''}<button class="button primary">${record ? 'Save changes' : 'Log food'}</button></div>
  </form>`);
  const form = dialog.querySelector('form');
  const update = () => {
    const servings = Number(form.elements.servings.value);
    dialog.querySelector('#portion-preview').innerHTML = metricStrip(food, servings);
    dialog.querySelectorAll('[data-action="portion"]').forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.id) === servings));
  };
  const { servings, weight } = form.elements;
  servings.addEventListener('input', () => {
    if (weight) weight.value = servings.value ? round(Number(servings.value) * food.reference.amount) : '';
    update();
  });
  weight?.addEventListener('input', () => {
    servings.value = weight.value ? (Number(weight.value) / food.reference.amount).toFixed(3) : '';
    update();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = entry(food, Number(form.elements.servings.value), form.elements.date.value);
    state.logs = record ? state.logs.map(log => log.id === record.id ? next : log) : [...state.logs, next];
    selectedDate = next.date;
    screen = 'today';
    finish(record ? 'Food entry updated.' : 'Food logged.');
  });
}
function planForm(recipe) {
  modal('Add to plan', `<form id="plan-form">
    <h3>${esc(recipe.name)}</h3><label>Plan date<input name="date" type="date" value="${planDate}" required></label>
    <div class="modal-actions"><button class="button primary">Save to plan</button></div>
  </form>`);
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    planDate = event.currentTarget.elements.date.value;
    if (!state.plans.some(plan => plan.date === planDate && plan.recipe === recipe.id)) {
      state.plans.push({ id: crypto.randomUUID(), date: planDate, recipe: recipe.id });
    }
    screen = 'plan';
    finish('Meal planned.');
  });
}
async function processPhoto(file, maxDimension = 900) {
  const resource = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = resource;
    await picture.decode();
    const scale = Math.min(1, maxDimension / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(resource);
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action: name, id } = button.dataset;
  const recipe = byId(id);
  switch (name) {
    case 'nav': id === 'add' ? addMenu() : go(id); break;
    case 'add': addMenu(); break;
    case 'close': dialog.close(); break;
    case 'new': recipeEditor(); break;
    case 'recipe': recipeView(recipe); break;
    case 'edit-recipe': recipeEditor(recipe); break;
    case 'saved': savedRecipes(); break;
    case 'log': logForm(recipe); break;
    case 'manual': reviewFood(); break;
    case 'scan': scanFood(); break;
    case 'photo': photoFood(); break;
    case 'edit-log': {
      const record = state.logs.find(log => log.id === id);
      logForm(record.food, record);
      break;
    }
    case 'remove-log':
      state.logs = state.logs.filter(log => log.id !== id);
      finish('Food entry removed.');
      break;
    case 'portion': {
      const input = dialog.querySelector('[name="servings"]');
      input.value = id;
      input.dispatchEvent(new Event('input'));
      break;
    }
    case 'day-back': selectedDate = shift(selectedDate, -1); render(); break;
    case 'day-next': selectedDate = shift(selectedDate, 1); render(); break;
    case 'nutrition': {
      const { logs, totals } = daySummary();
      const fiberNote = logs.some(log => log.food.fiber == null) ? ' Some entries are missing fiber.' : '';
      modal('Nutrition details', `<p>${longDate(selectedDate)}</p>${metricStrip(totals, 1, Object.keys(metrics))}<p class="muted">Totals are estimates based on the portions logged.${fiberNote}</p>`);
      break;
    }
    case 'filter': filter = id; render(); break;
    case 'reset-filters': filter = 'All'; minFiber = 0; query = ''; render(); break;
    case 'more-filters':
      modal('More filters', `<form id="filters-form"><label>Minimum fiber per serving (g)<input name="fiber" type="number" min="0" max="100" value="${minFiber}" required></label><div class="modal-actions"><button class="button primary">Apply filters</button></div></form>`);
      break;
    case 'plan-meal': planForm(recipe); break;
    case 'plan-day': planDate = id; render(); break;
    case 'week-back': planDate = shift(planDate, -7); render(); break;
    case 'week-next': planDate = shift(planDate, 7); render(); break;
    case 'priority': priority = id; render(); break;
    case 'remove-plan':
      state.plans = state.plans.filter(plan => plan.id !== id);
      finish('Meal removed from plan.');
      break;
    case 'pantry':
      state.pantry = state.pantry.some(name => name.toLowerCase() === id.toLowerCase()) ? state.pantry.filter(name => name.toLowerCase() !== id.toLowerCase()) : [...state.pantry, id];
      save();
      render();
      break;
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'recipe-search') {
    query = event.target.value;
    document.querySelector('#menu-results').innerHTML = menuResults();
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'log-date' && event.target.value) {
    selectedDate = event.target.value;
    render();
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['filters-form', 'recipe-form', 'pantry-form'].includes(form.id)) return;
  event.preventDefault();
  const fields = new FormData(form);
  if (form.id === 'filters-form') {
    minFiber = Number(fields.get('fiber'));
    dialog.close();
    render();
    return;
  }
  if (form.id === 'pantry-form') {
    const name = fields.get('ingredient').trim();
    if (name && !state.pantry.some(item => item.toLowerCase() === name.toLowerCase())) {
      state.pantry.push(name);
      save();
    }
    render();
    return;
  }
  const recipe = byId(form.dataset.id);
  const next = { id: recipe?.id || crypto.randomUUID(), photo: recipe?.photo, tags: recipe?.tags || [] };
  for (const key of ['name', 'category', 'difficulty', 'ingredients', 'steps', 'notes']) {
    next[key] = fields.get(key).trim();
  }
  for (const key of ['minutes', 'yield', 'rating', ...Object.keys(metrics)]) {
    next[key] = Number(fields.get(key));
  }
  next.cost = fields.get('cost') === '' ? null : Number(fields.get('cost'));
  const error = form.querySelector('#form-error');
  if (!next.name || !next.ingredients || !next.steps) {
    error.textContent = 'Enter a name, ingredients, and steps.';
    return;
  }
  const file = fields.get('photo');
  if (file.size) {
    const submit = form.querySelector('button[type="submit"], button:not([type])');
    submit.disabled = true;
    try {
      next.photo = await processPhoto(file);
    } catch {
      error.textContent = 'Choose a supported photo, such as JPEG or PNG.';
      return;
    } finally {
      submit.disabled = false;
    }
    if (!form.isConnected || !dialog.open) return;
  }
  state.recipes = recipe ? state.recipes.map(item => item.id === next.id ? next : item) : [next, ...state.recipes];
  screen = 'menu';
  filter = 'All';
  minFiber = 0;
  query = '';
  finish('Recipe saved.');
  recipeView(next);
});
function scanFood() {
  modal('Scan food', `<form id="barcode-form" class="api-form">
    <label>UPC or EAN barcode<input name="barcode" type="text" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="Enter the digits on the package" required></label>
    <label>Or take a barcode photo<input name="photo" type="file" accept="image/*" capture="environment"></label>
    <p role="status"></p>
    <button class="button primary">Look up barcode</button>
    <div class="modal-actions start">
      ${action('photo', 'Use a food or label photo', { glyph: 'camera' })}
      ${action('manual', 'Enter manually', { style: 'quiet' })}
    </div>
  </form>`);
  const form = dialog.querySelector('form');
  const showStatus = message => { form.querySelector('[role="status"]').textContent = message; };
  const submit = form.querySelector('button:not([type])');
  form.elements.photo.addEventListener('change', async () => {
    const file = form.elements.photo.files[0];
    if (!file) return;
    if (file.size > 18_000_000) {
      showStatus('Choose a smaller barcode photo or type the digits.');
      return;
    }
    submit.disabled = true;
    showStatus('Reading barcode…');
    try {
      form.elements.barcode.value = await readBarcode(file);
      showStatus('');
      submit.disabled = false;
      if (form.isConnected && dialog.open) form.requestSubmit();
    } catch {
      showStatus('Couldn’t read the barcode. Try a clear, close-up photo or type the digits.');
    } finally {
      submit.disabled = false;
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    showStatus('Looking up barcode…');
    const result = await foodRequest('/api/food?' + new URLSearchParams({ barcode: form.elements.barcode.value.trim() }));
    if (!form.isConnected || !dialog.open) return;
    if (result.error) {
      showStatus(result.error + ' Try a label photo or enter the nutrition manually.');
      submit.disabled = false;
    } else {
      reviewFood(result);
    }
  });
}

let photoAccessCode = '';
function photoFood() {
  modal('Estimate from a photo', `<form class="api-form">
    <p>Use a readable Nutrition Facts label for packaged food, or a photo of the meal. A meal photo can only give a rough estimate.</p>
    <label>Food or label photo<input name="photo" type="file" accept="image/*" capture="environment" required></label>
    <label>Photo-estimate access code<input type="password" name="access" autocomplete="off" maxlength="256"></label>
    <p>The photo is sent to OpenAI to estimate nutrition. Review the result before logging.</p>
    <p role="status"></p>
    <div class="modal-actions">${action('manual', 'Enter manually', { style: 'quiet' })}<button class="button primary">Send photo to estimate</button></div>
  </form>`);
  const form = dialog.querySelector('form');
  form.elements.access.value = photoAccessCode;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const status = form.querySelector('[role="status"]');
    const submit = form.querySelector('button:not([type])');
    const file = form.elements.photo.files[0];
    if (file.size > 18_000_000) {
      status.textContent = 'Choose a smaller photo.';
      return;
    }
    submit.disabled = true;
    status.textContent = 'Preparing photo…';
    try {
      const image = await processPhoto(file, 1600);
      if (!form.isConnected || !dialog.open) return;
      status.textContent = 'Estimating nutrition…';
      const result = await foodRequest('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + form.elements.access.value },
        body: JSON.stringify({ image }),
      });
      if (!form.isConnected || !dialog.open) return;
      if (result.error) {
        status.textContent = result.error;
      } else {
        photoAccessCode = form.elements.access.value;
        reviewFood(result);
      }
    } catch {
      status.textContent = 'Choose a supported image, such as JPEG or PNG.';
    } finally {
      submit.disabled = false;
    }
  });
}

const sources = { openfoodfacts: 'Open Food Facts', 'photo-label': 'AI-read label', 'photo-estimate': 'AI photo estimate', manual: 'Manual entry' };
function reviewFood(food = {}) {
  const source = food.source || 'manual';
  modal(source === 'manual' ? 'Enter food manually' : 'Review nutrition', `<form class="api-form">
    ${source !== 'manual' ? `<p class="nutrition-source">${source === 'openfoodfacts'
      ? `<a href="https://world.openfoodfacts.org/product/${esc(food.barcode)}" target="_blank" rel="noreferrer">Open Food Facts</a>`
      : sources[source]}${food.note ? ' · ' + esc(food.note) : ''}</p>` : ''}
    <label>Food name<input name="name" required maxlength="150" value="${esc(food.name)}"></label>
    <label>Nutrition reference<input name="reference" required maxlength="80" value="${esc(food.reference?.label || '1 serving')}" placeholder="e.g. 30 g or 1 slice"></label>
    <p>Enter nutrition for that single reference portion. Fiber is optional.</p>
    <div class="fields">${Object.entries(metrics).map(([key, label]) =>
      `<label>${label} (${key === 'calories' ? 'kcal' : 'g'})<input name="${key}" type="number" min="0" max="10000" step="any" inputmode="decimal" value="${esc(food[key])}" ${key === 'fiber' ? '' : 'required'}></label>`).join('')}</div>
    <div class="modal-actions"><button class="button primary">Choose portion</button></div>
  </form>`);
  const form = dialog.querySelector('form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const { name, reference } = form.elements;
    if (!name.value.trim() || !reference.value.trim()) {
      const field = !name.value.trim() ? name : reference;
      field.value = '';
      field.reportValidity();
      return;
    }
    const keepMeasure = reference.value.trim() === food.reference?.label;
    const amounts = Object.fromEntries(Object.keys(metrics).map(key => {
      const value = form.elements[key].value;
      return [key, value === '' ? null : Number(value)];
    }));
    logForm({
      name: name.value.trim(), ...amounts, source, barcode: food.barcode,
      reference: { ...(keepMeasure ? food.reference : {}), label: reference.value.trim() },
    });
  });
}
render();
