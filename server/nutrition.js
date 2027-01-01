export const nutrientKeys = ['calories', 'protein', 'carbs', 'fat', 'fiber'];

export function validBarcode(value) {
  if (typeof value !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === check;
}

function numeric(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function readNutrients(nutriments, suffix, scale = 1) {
  const kj = numeric(nutriments['energy-kj_' + suffix] ?? nutriments['energy_' + suffix]);
  const values = [
    numeric(nutriments['energy-kcal_' + suffix]) ?? (kj === null ? null : kj / 4.184),
    numeric(nutriments['proteins_' + suffix]),
    numeric(nutriments['carbohydrates_' + suffix]),
    numeric(nutriments['fat_' + suffix]),
    numeric(nutriments['fiber_' + suffix]),
  ];
  if (values.slice(0, 4).includes(null)) return null;
  return Object.fromEntries(nutrientKeys.map((key, index) => [
    key, values[index] === null ? null : Math.round(values[index] * scale * 1000) / 1000,
  ]));
}

export function normalizeProduct(product, barcode) {
  const name = (product?.product_name_en || product?.product_name || '').trim().slice(0, 150);
  if (!name || !product.nutriments) return null;

  const rawLabel = (product.serving_size || '').trim().slice(0, 80);
  const labelMeasure = rawLabel.match(/(?:^|[\s(])(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i);
  const apiUnit = product.serving_quantity_unit?.toLowerCase();
  const unit = labelMeasure?.[2].toLowerCase() || (apiUnit === 'ml' ? 'ml' : 'g');
  const weight = labelMeasure ? Number(labelMeasure[1].replace(',', '.')) : numeric(product.serving_quantity);
  const hasMeasure = weight > 0 && (labelMeasure || apiUnit === 'g' || apiUnit === 'ml');
  let amount = hasMeasure ? weight : null;
  let label = rawLabel || (hasMeasure ? weight + ' ' + unit : '1 serving');
  let nutrients = (rawLabel || hasMeasure) && readNutrients(product.nutriments, 'serving');

  if (!nutrients) {
    amount = hasMeasure ? weight : 100;
    label = hasMeasure && rawLabel ? rawLabel : amount + ' ' + unit;
    nutrients = readNutrients(product.nutriments, '100g', amount / 100);
  }
  if (!nutrients) return null;

  return {
    name, ...nutrients, source: 'openfoodfacts', barcode,
    reference: { label, amount, unit: amount ? unit : null },
  };
}
