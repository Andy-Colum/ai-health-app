import { normalizeProduct, validBarcode } from '../server/nutrition.js';
import { method, respond } from '../server/http.js';

const fields = 'product_name,product_name_en,nutriments,serving_size,serving_quantity,serving_quantity_unit';

export default async function handler(request, response) {
  if (!method(request, response, 'GET')) return;
  const { barcode } = request.query;
  if (!validBarcode(barcode)) return respond(response, 400, { message: 'Enter a valid UPC or EAN barcode.' });

  try {
    const url = new URL(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`);
    url.searchParams.set('fields', fields);
    const result = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AIHealthApp/1.0 (https://github.com/Andy-Colum/ai-health-app)',
      },
      signal: AbortSignal.timeout(6500),
    });
    if (result.status === 404) {
      return respond(response, 404, { message: 'Open Food Facts has no match for this barcode.' });
    }
    if (!result.ok) return respond(response, 503, { message: 'Open Food Facts is temporarily unavailable.' });
    const { product, status } = await result.json();
    if (status === 0) return respond(response, 404, { message: 'Open Food Facts has no match for this barcode.' });
    const food = normalizeProduct(product, barcode);
    if (!food) return respond(response, 422, { message: 'This product is missing nutrition details in Open Food Facts.' });
    return respond(response, 200, food, 'public, max-age=300, s-maxage=3600');
  } catch {
    return respond(response, 503, { message: 'Open Food Facts is temporarily unavailable.' });
  }
}
