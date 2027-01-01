import test from 'node:test';
import assert from 'node:assert/strict';
import estimate from '../api/estimate.mjs';

function invoke(headers, body = { image: 'data:image/jpeg;base64,/9j/AAAA' }) {
  const response = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; },
  };
  return estimate({ method: 'POST', headers, body }, response).then(() => response);
}

test('accepts code-free same-origin uploads and caps upstream calls', async context => {
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-value';
  context.after(() => {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });
  const upstream = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    output: [{ content: [{ type: 'output_text', text: JSON.stringify({
      name: 'Apple', basis: 'visual', reference: '1 apple', calories: 95, protein: 0.5,
      carbs: 25, fat: 0.3, fiber: 4.4, note: 'Medium apple assumed.',
    }) }] }],
  })));
  const headers = { host: 'test.example', origin: 'https://test.example', 'content-type': 'application/json' };
  assert.equal((await invoke({ ...headers, origin: 'https://other.example' })).code, 403);
  assert.equal((await invoke(headers, { image: 'invalid' })).code, 400);
  assert.equal(upstream.mock.callCount(), 0);

  for (let index = 0; index < 30; index++) {
    const response = await invoke(headers);
    assert.equal(response.code, 200);
    assert.equal(response.data.source, 'photo-estimate');
  }
  assert.equal((await invoke(headers)).code, 429);
  assert.equal(upstream.mock.callCount(), 30);
});
