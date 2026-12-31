function jsonError(message, status = 500) {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function forwardToAppsScript(request, url, env, method) {
  const targetBase = (env.APPS_SCRIPT_URL || '').trim();
  const internalKey = (env.INTERNAL_API_SECRET || '').trim();

  if (!targetBase || !internalKey) {
    return jsonError('Faltan APPS_SCRIPT_URL o INTERNAL_API_SECRET en Cloudflare Pages.', 500);
  }

  const targetUrl = new URL(targetBase);
  targetUrl.searchParams.set('internalKey', internalKey);

  let upstreamRes;

  if (method === 'GET') {
    ['action', 'id', '_t'].forEach((key) => {
      const val = url.searchParams.get(key);
      if (val !== null) targetUrl.searchParams.set(key, val);
    });
    upstreamRes = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'follow'
    });
  } else {
    const rawBody = await request.text();
    if (!rawBody) return jsonError('Petición vacía.', 400);

    upstreamRes = await fetch(targetUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: rawBody,
      redirect: 'follow'
    });
  }

  const rawText = await upstreamRes.text();
  return new Response(rawText, {
    status: upstreamRes.ok ? 200 : upstreamRes.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestGet({ request, env }) {
  try {
    return await forwardToAppsScript(request, new URL(request.url), env, 'GET');
  } catch {
    return jsonError('Error conectando con el backend del buzón.', 502);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    return await forwardToAppsScript(request, new URL(request.url), env, 'POST');
  } catch {
    return jsonError('Error enviando datos al backend del buzón.', 502);
  }
}
