// BugLaw form -> Telegram relay (Cloudflare Worker, free plan).
// The website POSTs the case as JSON here; this sends it to your Telegram chat.
// The bot token lives only in the Worker's secret settings, never in the website code.
//
// Settings (Worker -> Settings -> Variables and Secrets):
//   TG_BOT_TOKEN    secret  the token from @BotFather
//   TG_CHAT_ID      text    your chat id (see README)
//   ALLOWED_ORIGIN  text    the site's address once live, e.g. https://flyingstraus.github.io
//                           (no trailing slash). Leave it out while testing.

const FIELDS = [
  ['platform', 'Platform'],
  ['program', 'Program'],
  ['report', 'Report link'],
  ['decision', 'What they decided'],
  ['fair', 'What they think is fair'],
  ['contact', 'How to reach them'],
];

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': allowed,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });
    if (allowed !== '*' && origin !== allowed) return new Response('Forbidden', { status: 403, headers: cors });

    let d;
    try { d = await req.json(); } catch { return new Response('Bad request', { status: 400, headers: cors }); }
    if (d.website) return new Response('ok', { headers: cors }); // hidden field: only bots fill it

    const clip = (v) => String(v ?? '').trim().slice(0, 600);
    if (!clip(d.contact)) return new Response('Missing contact', { status: 400, headers: cors });

    const lines = ['New BugLaw case', ''];
    for (const [key, label] of FIELDS) lines.push(`${label}: ${clip(d[key]) || '—'}`);
    lines.push('', `Sent: ${new Date().toISOString()}`);

    const tg = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text: lines.join('\n'), disable_web_page_preview: true }),
    });
    return new Response(tg.ok ? 'ok' : 'telegram error', { status: tg.ok ? 200 : 502, headers: cors });
  },
};
