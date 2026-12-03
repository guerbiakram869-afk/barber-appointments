export async function onRequest({ request, env }) {
  let apiOrigin;

  try {
    apiOrigin = new URL(env.API_ORIGIN);
  } catch {
    return new Response('API_ORIGIN must be set to the Render API origin.', { status: 500 });
  }

  if (apiOrigin.protocol !== 'https:') {
    return new Response('API_ORIGIN must use HTTPS.', { status: 500 });
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiOrigin.origin);
  const upstreamRequest = new Request(targetUrl, request);
  return fetch(upstreamRequest);
}
