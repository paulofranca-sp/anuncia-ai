/* Anuncia aí — função: sobe uma submissão pro Pilar (Opção B do plano).
   POST https://api.soupilar.com.br/properties/ com envelope { property, image_count } (§8.1).

   ⚠️ CRIA SEM PUBLICAR (§8.2) — destinations: [] e networks: [].
   Publicação é passo manual, separado, no app da Pilar. Aqui nunca publicamos.

   O token da Pilar fica em env PILAR_TOKEN (expira ~21 dias; renovar no login do app).
   Se a API mudar e rejeitar um campo, a função tenta de novo sem ele e avisa o que ficou de fora. */

const SITE_ID = '93b09b5e-2052-4ad4-804a-a00acfadb6fc';
const FORM_ID = '6b171535297c3b5e1d888d70';
const PILAR_API = 'https://api.soupilar.com.br';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, x-painel-senha',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// rótulos PT-BR dos tipos da Pilar (fonte: GET /enums)
const TIPOS = {
  apartment: 'Apartamento', commercial: 'Comercial', commercial_building: 'Prédio',
  commercial_point: 'Ponto Comercial', commercial_set: 'Conjunto Comercial',
  condo_house: 'Casa de condomínio', condo_land: 'Terreno em condomínio', duplex: 'Duplex',
  farm: 'Fazenda', flat: 'Flat', garden: 'Garden', house: 'Casa',
  industrial_warehouse: 'Galpão Industrial', land: 'Terreno', loft: 'Loft',
  penthouse: 'Cobertura', small_farm: 'Chácara', studio: 'Studio',
  triplex: 'Triplex', village_house: 'Casa de vila'
};

// Coordenadas aproximadas por capital — fallback só se a geocodificação falhar
const FALLBACK_UF = {
  SP: [-23.5505, -46.6333], RJ: [-22.9068, -43.1729], MG: [-19.9167, -43.9345],
  BA: [-12.9714, -38.5014], PR: [-25.4284, -49.2733], RS: [-30.0346, -51.2177],
  CE: [-3.7319, -38.5267], DF: [-15.7975, -47.8919], PE: [-8.0476, -34.8770],
  GO: [-16.6869, -49.2648], SC: [-27.5954, -48.5480], ES: [-20.3155, -40.3128]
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

/* "3.900.000,00" → 3900000 · "120" → 120 · "R$ 1.500" → 1500 */
function num(v) {
  if (v === undefined || v === null) return undefined;
  let s = String(v).trim().replace(/[^\d.,-]/g, '');
  if (!s) return undefined;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function temValor(v) {
  return v !== undefined && v !== null && String(v).trim() !== '';
}

async function geocodificar(d) {
  const partes = [];
  if (temValor(d.address)) partes.push(`${d.address}${temValor(d.number) ? ', ' + d.number : ''}`);
  if (temValor(d.region)) partes.push(d.region);
  if (temValor(d.city)) partes.push(d.city);
  if (temValor(d.state)) partes.push(d.state);
  if (temValor(d.country)) partes.push(d.country);
  const q = partes.join(', ');

  try {
    const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&q=' + encodeURIComponent(q);
    const r = await fetch(url, { headers: { 'User-Agent': 'anuncia-ai/1.0 (Paulo Franca Imoveis)' } });
    if (r.ok) {
      const achou = await r.json();
      if (Array.isArray(achou) && achou[0]) {
        return { lat: Number(achou[0].lat), lng: Number(achou[0].lon), exato: true };
      }
    }
  } catch (e) { /* cai no fallback */ }

  const fb = FALLBACK_UF[String(d.state || '').toUpperCase()] || FALLBACK_UF.SP;
  return { lat: fb[0], lng: fb[1], exato: false };
}

/* Monta o payload aceito pelo POST (testado na §8.1).
   Campos "extras" entram também — se a API rejeitar, a função remove e tenta de novo. */
async function montaPayload(d) {
  const tipoLabel = TIPOS[d.property_type] || d.property_type || 'Imóvel';
  const geo = await geocodificar(d);

  const quartos = num(d.bedrooms);
  const area = num(d.area);
  const endereco = [d.address, d.number].filter(temValor).join(', ');

  let titulo = tipoLabel;
  if (temValor(d.region)) titulo += ` em ${d.region}`;
  if (area) titulo += ` — ${area} m²`;

  const desc = [
    `${tipoLabel} em ${[d.region, d.city, d.state].filter(temValor).join(', ') || 'São Paulo'}.`,
    area ? `Área de ${area} m².` : '',
    quartos ? `${quartos} quarto(s).` : '',
    temValor(d.parking_spots) ? `${num(d.parking_spots)} vaga(s).` : '',
    temValor(d.asking_price) ? `Valor: R$ ${d.asking_price}.` : ''
  ].filter(Boolean).join(' ');

  const payload = {
    property: {
      title: titulo,
      property_type: d.property_type,
      address: d.address,
      number: d.number,
      region: d.region,
      city: d.city,
      state: d.state,
      country: temValor(d.country) ? d.country : 'Brasil',
      zipcode: d.cep,
      lat: geo.lat,
      lng: geo.lng,
      asking_price: num(d.asking_price),
      area: area,
      ad: {
        title: titulo,
        description: desc,
        display_address: 'region',
        hide_prices: false,
        destinations: []
      }
    },
    image_count: 0
  };

  const p = payload.property;

  // --- extras (aceitos pela maioria dos tipos; removidos automaticamente se a API recusar)
  if (temValor(d.address2)) p.address2 = d.address2;
  if (temValor(d.building)) p.building = d.building;
  if (area) p.total_area = area;
  if (temValor(d.rent_price)) p.rent_price = num(d.rent_price);
  if (temValor(d.tax)) p.tax = num(d.tax);
  if (temValor(d.condo_fee)) p.condo_fee = num(d.condo_fee);
  if (temValor(d.bedrooms)) p.bedrooms = num(d.bedrooms);
  if (temValor(d.suites)) p.suites = num(d.suites);
  if (temValor(d.bathrooms)) p.bathrooms = num(d.bathrooms);
  if (temValor(d.parking_spots)) p.parking_spots = num(d.parking_spots);
  if (temValor(d.floor)) p.floor = num(d.floor) !== undefined ? num(d.floor) : d.floor;
  if (temValor(d.launch_date)) p.launch_date = d.launch_date;

  let features = [];
  if (temValor(d.features)) {
    try {
      const parsed = JSON.parse(d.features);
      if (Array.isArray(parsed)) features = parsed;
    } catch (e) { /* features inválidas → ignora */ }
  }
  if (features.length) p.features = features;

  // Nome do proprietário + autorização ficam nas notas internas (campo `people`
  // exige contact_id da Pilar, que não temos aqui).
  p.notes = [
    `Proprietário: ${d.proprietario || '—'}`,
    temValor(d.responsavel) ? `Responsável: ${d.responsavel}` : '',
    temValor(d.address2) ? `Complemento: ${d.address2} (a Pilar não aceita address2)` : '',
    `Autorização de divulgação: ${String(d.autorizacao || '').toLowerCase() === 'sim' ? 'sim' : 'não'}`,
    `Cadastrado no Anuncia aí em ${new Date().toLocaleString('pt-BR')}`
  ].filter(Boolean).join('\n');

  return payload;
}

/* Campos que a API não aceitou, ex.: "Additional properties ... ('name' was unexpected)" */
function camposRejeitados(body) {
  const texto = typeof body === 'string' ? body : JSON.stringify(body || {});
  const achados = new Set();
  // aceita dígitos também (ex.: 'address2') — bug corrigido em 09/12/2026
  const re1 = /'([a-z0-9_]+)' was unexpected/gi;
  let m;
  while ((m = re1.exec(texto)) !== null) achados.add(m[1]);
  const re2 = /Additional properties[^)]*\(([^)]+)\)/g;
  while ((m = re2.exec(texto)) !== null) {
    const interno = m[1].match(/'([a-z0-9_]+)'/gi) || [];
    interno.forEach(x => achados.add(x.replace(/'/g, '')));
  }
  // campos que JÁ são proibidos conhecidos (§8.1) — remove de qualquer nível
  ['name', 'company_id', 'images', 'transaction_type'].forEach(x => achados.add(x));
  return [...achados];
}

function apagaCampos(obj, campos) {
  if (!obj || typeof obj !== 'object') return;
  for (const c of campos) delete obj[c];
}

async function postPilar(payload) {
  const token = process.env.PILAR_TOKEN;
  const r = await fetch(`${PILAR_API}/properties/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload)
  });
  const txt = await r.text();
  let body;
  try { body = JSON.parse(txt); } catch { body = txt; }
  return { status: r.status, body };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return json(405, { erro: 'Método não permitido.' });
  }
  if (!senhaOk(event)) {
    return json(401, { erro: 'Senha incorreta.' });
  }
  if (!process.env.PILAR_TOKEN) {
    return json(500, { erro: 'Token da Pilar não configurado (env PILAR_TOKEN).' });
  }

  let submissaoId;
  try {
    submissaoId = JSON.parse(event.body || '{}').id;
  } catch (e) {
    return json(400, { erro: 'Corpo inválido.' });
  }
  if (!submissaoId) return json(400, { erro: 'Faltou o id da submissão.' });

  try {
    // 1) busca a submissão no Netlify (fonte da verdade — não confia no navegador)
    const rs = await fetch(
      `https://api.netlify.com/api/v1/sites/${SITE_ID}/forms/${FORM_ID}/submissions/${submissaoId}`,
      { headers: { Authorization: `Bearer ${process.env.NETLIFY_API_TOKEN}` } }
    );
    if (!rs.ok) return json(502, { erro: `Não achei essa submissão no Netlify (${rs.status}).` });
    const sub = await rs.json();
    const d = sub.data || {};

    // 2) monta o payload
    let payload = await montaPayload(d);

    // 3) envia; se a API recusar campo, remove e tenta de novo (máx. 4 tentativas)
    let tentativa;
    let removidos = [];
    for (let i = 0; i < 4; i++) {
      tentativa = await postPilar(payload);

      if (tentativa.status === 201) {
        const b = tentativa.body || {};
        return json(200, {
          ok: true,
          commercial_id: b.commercial_id,
          property_id: b.property_id,
          criado_em: b.created_at,
          publicado: false,
          lat: payload.property.lat,
          lng: payload.property.lng,
          campos_removidos: removidos,
          aviso: removidos.length
            ? `A Pilar não aceitou estes campos, ficaram de fora: ${removidos.join(', ')}.`
            : null
        });
      }

      if (tentativa.status === 401) {
        return json(401, {
          erro: 'Token da Pilar expirou ou é inválido. Renove: entre no app da Pilar e cole o novo token (env PILAR_TOKEN).'
        });
      }

      const rejeitados = camposRejeitados(tentativa.body).filter(c => !removidos.includes(c));
      if (tentativa.status === 400 && rejeitados.length) {
        removidos = [...removidos, ...rejeitados];
        apagaCampos(payload.property, rejeitados);
        apagaCampos(payload.property && payload.property.ad, rejeitados);
        continue; // tenta de novo sem esses campos
      }

      // qualquer outro erro → devolve com mensagem clara
      const msg = typeof tentativa.body === 'string'
        ? tentativa.body.slice(0, 400)
        : JSON.stringify(tentativa.body || {}).slice(0, 400);
      return json(502, {
        erro: `A Pilar respondeu ${tentativa.status}.`,
        detalhe: msg,
        payload_enviado: payload
      });
    }

    return json(502, { erro: 'A Pilar continuou recusando o payload após 4 tentativas.', detalhe: JSON.stringify(tentativa.body || {}).slice(0, 400) });
  } catch (e) {
    return json(500, { erro: 'Falha ao enviar pra Pilar: ' + e.message });
  }
};
