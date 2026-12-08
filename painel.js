/* Anuncia aí — painel do Paulo
   1) entra com a senha  2) lista as submissões do Netlify Forms
   3) mostra o resumo ordenado como a Pilar (✓/✗)
   4) botão "Subir para Pilar" → confirmação → função sobe-pilar */

(function () {
  'use strict';

  var API_LISTA = '/.netlify/functions/lista-cadastros';
  var API_SUBE = '/.netlify/functions/sobe-pilar';

  var $ = function (s) { return document.querySelector(s); };
  var senha = sessionStorage.getItem('painel-senha') || '';
  var subidos = JSON.parse(sessionStorage.getItem('painel-subidos') || '{}');

  /* ---------------- resumo no formato da Pilar (ordem das 5 abas) ---------------- */
  var RESUMO = [
    { grupo: '1 · Pessoas', campos: [
      ['proprietario', 'Nome completo'],
      ['email', 'E-mail de contato'],
      ['telefone', 'Telefone'],
      ['responsavel', 'Responsável']
    ]},
    { grupo: '2 · Endereço', campos: [
      ['cep', 'CEP'], ['address', 'Rua / Logradouro'], ['number', 'Número'],
      ['address2', 'Complemento'], ['region', 'Bairro'], ['building', 'Condomínio'],
      ['city', 'Cidade'], ['state', 'Estado'], ['country', 'País']
    ]},
    { grupo: '3 · Detalhes', campos: [
      ['property_type', 'Tipo de imóvel', 'tipo'], ['asking_price', 'Valor de venda'],
      ['rent_price', 'Valor de aluguel'], ['tax', 'IPTU mensal'],
      ['condo_fee', 'Taxa de condomínio'], ['area', 'Área (m²)'],
      ['launch_date', 'Data de construção'], ['floor', 'Andar'], ['bedrooms', 'Quartos'],
      ['suites', 'Suítes'], ['bathrooms', 'Banheiros'], ['parking_spots', 'Vagas'],
      ['features', 'Características', 'features']
    ]},
    { grupo: '4 · Autorização', campos: [
      ['autorizacao', 'Autorização de divulgação']
    ]}
  ];

  /* ---------------- utilidades ---------------- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function temValor(v) { return v !== undefined && v !== null && String(v).trim() !== ''; }

  function rotulo(campo, valor) {
    if (campo === 'property_type') {
      var tipos = (window.PILAR_DADOS && window.PILAR_DADOS.propertyTypes) || {};
      return tipos[valor] || valor;
    }
    if (campo === 'features') {
      try {
        var ids = JSON.parse(valor);
        if (Array.isArray(ids)) {
          var feats = (window.PILAR_DADOS && window.PILAR_DADOS.features) || {};
          return ids.map(function (id) { return feats[id] ? feats[id].name : id; });
        }
      } catch (e) { /* valor inválido */ }
      return [];
    }
    return valor;
  }

  function dataBR(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return iso; }
  }

  async function api(caminho, opcoes) {
    opcoes = opcoes || {};
    var r = await fetch(caminho, {
      method: opcoes.metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'x-painel-senha': senha },
      body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined
    });
    var body = null;
    try { body = await r.json(); } catch (e) { /* sem corpo */ }
    if (!r.ok) {
      var erro = (body && (body.erro || body.detalhe)) || ('Erro ' + r.status);
      var err = new Error(erro);
      err.status = r.status;
      err.detalhe = body && body.detalhe;
      throw err;
    }
    return body;
  }

  /* ---------------- render ---------------- */
  function resumoHTML(dados) {
    var html = '';
    RESUMO.forEach(function (g) {
      html += '<div class="grupo-resumo"><h4>' + esc(g.grupo) + '</h4><table>';
      g.campos.forEach(function (c) {
        var campo = c[0], rot = c[1], tipo = c[2];
        var valor = dados[campo];
        var preenchido = temValor(valor);
        var conteudo;

        if (tipo === 'features') {
          var lista = preenchido ? rotulo('features', valor) : [];
          if (lista.length) {
            conteudo = '<span class="sinal sim">✓</span> ' + lista.length + ' marcada(s)' +
              '<div class="resumo-features">' + esc(lista.join(' · ')) + '</div>';
            preenchido = true;
          } else {
            conteudo = '<span class="sinal nao">✗</span> <span class="valor-vazio">nenhuma</span>';
            preenchido = false;
          }
        } else if (preenchido) {
          var txt = tipo === 'tipo' ? rotulo('property_type', valor) : valor;
          conteudo = '<span class="sinal sim">✓</span> ' + esc(txt);
        } else {
          conteudo = '<span class="sinal nao">✗</span> <span class="valor-vazio">não informado</span>';
        }

        html += '<tr><th>' + esc(rot) + '</th><td>' + conteudo + '</td></tr>';
      });
      html += '</table></div>';
    });
    return html;
  }

  function itemHTML(sub) {
    var d = sub.dados || {};
    var tipo = d.property_type ? rotulo('property_type', d.property_type) : '—';
    var partes = [tipo];
    if (temValor(d.area)) partes.push(d.area + ' m²');
    if (temValor(d.region)) partes.push(d.region);
    partes.push(dataBR(sub.criado_em));

    var enviado = !!subidos[sub.id];
    var badge = enviado
      ? '<span class="badge">já subido ✓</span>'
      : '<span class="badge cinza">aguardando</span>';

    return '' +
      '<div class="item" id="item-' + esc(sub.id) + '">' +
        '<div class="item-cab" data-id="' + esc(sub.id) + '">' +
          '<div class="item-info">' +
            '<div class="item-nome">' + esc(d.proprietario || 'Sem nome') + '</div>' +
            '<div class="item-sub">' + esc(partes.filter(Boolean).join(' · ')) +
              (temValor(d.asking_price) ? ' · R$ ' + esc(d.asking_price) : '') + '</div>' +
          '</div>' + badge +
        '</div>' +
        '<div class="item-corpo" hidden></div>' +
      '</div>';
  }

  /* ---------------- estado ---------------- */
  var submissoes = [];

  async function carregar() {
    $('#btnAtualizar').disabled = true;
    try {
      var r = await api(API_LISTA);
      submissoes = r.submissoes || [];
      render();
      $('#erro-login').textContent = '';
    } catch (e) {
      if (e.status === 401) {
        // senha errada → volta pra tela de login
        sessionStorage.removeItem('painel-senha');
        senha = '';
        mostrarTela('login');
        $('#erro-login').textContent = 'Senha incorreta. Tente de novo.';
      } else {
        mostrarAviso('Não consegui carregar: ' + e.message, true);
      }
    } finally {
      $('#btnAtualizar').disabled = false;
    }
  }

  function mostrarTela(tela) {
    $('#tela-login').hidden = tela !== 'login';
    $('#tela-lista').hidden = tela !== 'lista';
  }

  function mostrarAviso(txt, erro) {
    var a = $('#aviso');
    a.hidden = !txt;
    a.textContent = txt || '';
    a.style.color = erro ? 'var(--erro)' : 'var(--tinta-suave)';
  }

  function render() {
    var lista = $('#lista');
    $('#contagem').textContent = submissoes.length === 0
      ? 'nenhum cadastro'
      : (submissoes.length === 1 ? '1 cadastro' : submissoes.length + ' cadastros');

    $('#vazio').hidden = submissoes.length > 0;
    lista.innerHTML = submissoes.map(itemHTML).join('');

    lista.querySelectorAll('.item-cab').forEach(function (cab) {
      cab.addEventListener('click', function () { alternar(cab.getAttribute('data-id')); });
    });
  }

  function alternar(id) {
    var item = document.getElementById('item-' + id);
    if (!item) return;
    var corpo = item.querySelector('.item-corpo');
    var aberto = !corpo.hidden;

    if (aberto) {
      corpo.hidden = true;
      item.classList.remove('aberto');
      return;
    }

    var sub = submissoes.filter(function (s) { return s.id === id; })[0];
    if (!sub) return;

    var enviado = !!subidos[id];
    corpo.innerHTML = resumoHTML(sub.dados || {}) +
      '<div class="acao-item">' +
        '<button class="btn-primario" data-subir="' + esc(id) + '"' + (enviado ? ' disabled' : '') + '>' +
          (enviado ? 'Já subido pra Pilar ✓' : 'Subir para Pilar →') +
        '</button>' +
      '</div>' +
      '<p class="resumo-features">A Pilar cria o imóvel <strong>sem publicar</strong> — você revisa e publica no app dele.</p>';

    corpo.hidden = false;
    item.classList.add('aberto');

    var btn = corpo.querySelector('[data-subir]');
    if (btn && !enviado) {
      btn.addEventListener('click', function () { pedirConfirmacao(id); });
    }
  }

  /* ---------------- subir pra Pilar ---------------- */
  var pendente = null;

  function pedirConfirmacao(id) {
    var sub = submissoes.filter(function (s) { return s.id === id; })[0];
    if (!sub) return;
    pendente = id;
    var d = sub.dados || {};

    var itens = [
      ['Proprietário', d.proprietario],
      ['Tipo', d.property_type ? rotulo('property_type', d.property_type) : null],
      ['Endereço', [d.address, d.number, d.region, d.city].filter(temValor).join(', ')],
      ['Valor de venda', d.asking_price ? 'R$ ' + d.asking_price : null],
      ['Área', d.area ? d.area + ' m²' : null]
    ].filter(function (x) { return temValor(x[1]); });

    $('#modal-texto').innerHTML =
      '<p class="resultado-p">O imóvel vai ser criado na Pilar <strong>como rascunho, sem publicar em lugar nenhum</strong>. ' +
      'Depois você abre o app da Pilar pra revisar e publicar.</p>' +
      '<ul class="lista-confirmacao">' +
        itens.map(function (x) { return '<li><b>' + esc(x[0]) + ':</b> ' + esc(x[1]) + '</li>'; }).join('') +
      '</ul>';

    $('#modal').hidden = false;
  }

  async function subir() {
    if (!pendente) return;
    var id = pendente;
    $('#modal').hidden = true;
    var btn = document.querySelector('[data-subir="' + id + '"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Subindo…'; }
    mostrarAviso('');

    try {
      var r = await api(API_SUBE, { metodo: 'POST', corpo: { id: id } });
      subidos[id] = r.commercial_id || 'sim';
      sessionStorage.setItem('painel-subidos', JSON.stringify(subidos));

      var avisos = '';
      if (r.aviso) avisos += '<p class="resultado-p">⚠️ ' + esc(r.aviso) + '</p>';
      avisos += '<p class="resultado-p">Cadastrado <strong>sem publicar</strong>. ' +
        'Abra a Pilar pra revisar e publicar quando quiser.</p>';

      $('#resultado-corpo').innerHTML =
        '<h2 class="resultado-titulo ok">Subiu pra Pilar! 🎉</h2>' +
        '<div class="resultado-dados">Código: <strong>' + esc(r.commercial_id || '—') + '</strong></div>' +
        avisos;

      $('#resultado').hidden = false;
      // re-renderiza a lista: o cartão ganha o selo "já subido ✓"
      render();
    } catch (e) {
      $('#resultado-corpo').innerHTML =
        '<h2 class="resultado-titulo erro">Não deu pra subir</h2>' +
        '<p class="resultado-p">' + esc(e.message) + '</p>' +
        (e.detalhe ? '<div class="resultado-dados">' + esc(e.detalhe) + '</div>' : '') +
        '<p class="resultado-p">O cadastro continua guardado aqui no painel — pode tentar de novo depois.</p>';
      $('#resultado').hidden = false;
      var b = document.querySelector('[data-subir="' + id + '"]');
      if (b) { b.disabled = false; b.textContent = 'Tentar de novo →'; }
    } finally {
      pendente = null;
    }
  }

  /* ---------------- eventos ---------------- */
  function entrar() {
    var v = $('#senha').value;
    if (!v) { $('#erro-login').textContent = 'Digite a senha.'; return; }
    senha = v;
    sessionStorage.setItem('painel-senha', v);
    $('#erro-login').textContent = '';
    mostrarTela('lista');
    // se a senha estiver errada, carregar() volta pra tela do login com o aviso
    carregar();
  }

  $('#btnEntrar').addEventListener('click', entrar);
  $('#senha').addEventListener('keydown', function (e) { if (e.key === 'Enter') entrar(); });

  $('#btnAtualizar').addEventListener('click', function () { carregar(); });

  $('#btnSair').addEventListener('click', function () {
    sessionStorage.removeItem('painel-senha');
    senha = '';
    $('#senha').value = '';
    mostrarTela('login');
  });

  $('#modal-nao').addEventListener('click', function () { $('#modal').hidden = true; pendente = null; });
  $('#modal-sim').addEventListener('click', subir);
  $('#resultado-fechar').addEventListener('click', function () { $('#resultado').hidden = true; });

  /* ---------------- início ---------------- */
  if (senha) {
    mostrarTela('lista');
    carregar();
  } else {
    mostrarTela('login');
  }
})();
