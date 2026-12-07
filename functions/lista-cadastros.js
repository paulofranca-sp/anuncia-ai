/* Anuncia aí — função do painel: lista as submissões do Netlify Forms.
   Protegida por senha (env PAINEL_SENHA).
   O token do Netlify fica SÓ no servidor (env NETLIFY_API_TOKEN) — nunca no navegador. */

const SITE_ID = '93b09b5e-2052-4ad4-804a-a00acfadb6fc';
const FORM_ID = '6b171535297c3b5e1d888d70';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, x-painel-senha',
  'Access-Control-Allow-Methods': 'GET, OPTIONS'
};

function json(status, corpo) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
    body: JSON.stringify(corpo)
  };
}

function senhaOk(event) {
  const esperada = process.env.PAINEL_SENHA;
  const enviada = event.headers['x-painel-senha'] || event.headers['X-Painel-Senha'];
  return !!esperada && typeof enviada === 'string' && enviada === esperada;
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' };
  }
  if (!senhaOk(event)) {
    return json(401, { erro: 'Senha incorreta.' });
  }

  try {
    const r = await fetch(
      `https://api.netlify.com/api/v1/sites/${SITE_ID}/forms/${FORM_ID}/submissions`,
      { headers: { Authorization: `Bearer ${process.env.NETLIFY_API_TOKEN}` } }
    );

    if (!r.ok) {
      return json(502, { erro: `O Netlify respondeu ${r.status} ao listar as submissões.` });
    }

    const subs = await r.json();
    const lista = (Array.isArray(subs) ? subs : []).map(s => ({
      id: s.id,
      numero: s.number,
      criado_em: s.created_at,
      dados: s.data || {}
    }));

    // mais recentes primeiro
    lista.sort((a, b) => (b.numero || 0) - (a.numero || 0));

    return json(200, { submissoes: lista });
  } catch (e) {
    return json(500, { erro: 'Falha ao consultar o Netlify: ' + e.message });
  }
};
