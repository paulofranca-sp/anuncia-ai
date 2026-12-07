/* Netlify Function — recebe o POST do form e retorna 200.
   Submissões ficam no painel Netlify > Forms > Submissions.
   Se preferir, troque por um POST pro Pilar API depois. */

exports.handler = async function (event) {
  // CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    // body pode vir como JSON ou urlencoded
    let dados = {};
    if (event.headers['content-type']?.includes('application/json')) {
      dados = JSON.parse(event.body || '{}');
    } else {
      dados = Object.fromEntries(new URLSearchParams(event.body || ''));
    }

    // log pra debug (aparece em Netlify > Logs > Functions)
    console.log('ANUNCIA_AI_SUBMISSAO', JSON.stringify(dados));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true, recebido: dados.proprietario || 'anon' })
    };
  } catch (e) {
    console.error('ERRO', e.message);
    return { statusCode: 400, body: JSON.stringify({ ok: false, erro: e.message }) };
  }
};
