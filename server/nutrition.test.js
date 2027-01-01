import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProduct, validBarcode } from './nutrition.js';

const perHundred = {
  'energy-kcal_100g': 400, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 10,
};

test('validates retail barcodes without dropping leading zeros', () => {
  assert.equal(validBarcode('3017620422003'), true);
  assert.equal(validBarcode('0030000010006'), true);
  assert.equal(validBarcode('3017620422004'), false);
  assert.equal(validBarcode('3017620422003.json'), false);
  assert.equal(validBarcode(['3017620422003']), false);
});

test('uses label values per serving and preserves missing fiber', () => {
  const food = normalizeProduct({
    product_name: 'Example', serving_size: '2 biscuits (30 g)',
    nutriments: {
      ...perHundred, 'energy-kcal_serving': 125, proteins_serving: 4, carbohydrates_serving: 20, fat_serving: 3,
    },
  }, '3017620422003');
  assert.deepEqual(food.reference, { label: '2 biscuits (30 g)', amount: 30, unit: 'g' });
  assert.equal(food.calories, 125);
  assert.equal(food.fiber, null);
});

test('scales per-100 values when the serving is measured, and leaves zero intact', () => {
  const food = normalizeProduct({
    product_name: 'Example', serving_size: '250 ml',
    nutriments: { ...perHundred, fiber_100g: 0 },
  }, '3017620422003');
  assert.equal(food.reference.unit, 'ml');
  assert.equal(food.calories, 1000);
  assert.equal(food.fiber, 0);
});

test('uses a 100 g reference when there is no reliable serving size', () => {
  const food = normalizeProduct({
    product_name: 'Example', serving_size: '1 slice',
    nutriments: perHundred,
  }, '3017620422003');
  assert.deepEqual(food.reference, { label: '100 g', amount: 100, unit: 'g' });
  assert.equal(food.calories, 400);
});

test('declines incomplete nutrition instead of filling in invented macros', () => {
  assert.equal(normalizeProduct({ product_name: 'Example', nutriments: { proteins_100g: 10 } }, '3017620422003'), null);
});
