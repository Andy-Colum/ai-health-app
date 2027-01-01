export function respond(response, status, body, cache = 'no-store') {
  response.setHeader('Cache-Control', cache);
  return response.status(status).json(body);
}

export function method(request, response, allowed) {
  if (request.method === allowed) return true;
  response.setHeader('Allow', allowed);
  respond(response, 405, { message: 'Method not allowed.' });
  return false;
}
