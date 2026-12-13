const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'transfer-encoding',
]);

const RESPONSE_SKIP_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'set-cookie',
  'transfer-encoding',
]);

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  const rawOrigin = process.env.RENDER_BACKEND_ORIGIN?.trim();
  let backendOrigin;

  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.href !== `${parsed.origin}/`) {
      throw new Error('Invalid origin');
    }
    backendOrigin = parsed.origin;
  } catch {
    res.status(500).json({ message: 'RENDER_BACKEND_ORIGIN must be set to a valid HTTPS origin in Vercel.' });
    return;
  }

  const incomingUrl = new URL(req.url || '/api/proxy', 'http://localhost');
  const proxiedPath = incomingUrl.searchParams.get('__path') || '';
  incomingUrl.searchParams.delete('__path');
  const query = incomingUrl.searchParams.toString();
  const targetUrl = new URL(`/api/${proxiedPath}${query ? `?${query}` : ''}`, backendOrigin);

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (!value || HOP_BY_HOP_HEADERS.has(key.toLowerCase())) continue;
    headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }

  const method = (req.method || 'GET').toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readRequestBody(req);

  const upstream = await fetch(targetUrl, {
    method,
    headers,
    body,
    redirect: 'manual',
  });

  res.status(upstream.status);

  upstream.headers.forEach((value, key) => {
    if (!RESPONSE_SKIP_HEADERS.has(key.toLowerCase())) {
      res.setHeader(key, value);
    }
  });

  const setCookies = typeof upstream.headers.getSetCookie === 'function'
    ? upstream.headers.getSetCookie()
    : [];
  if (setCookies.length > 0) {
    res.setHeader('set-cookie', setCookies);
  }

  const payload = Buffer.from(await upstream.arrayBuffer());
  res.send(payload);
}
