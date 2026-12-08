/* Anuncia aí — app de cadastro de imóvel
   Fase 1: formulário multi-etapa (5 abas da Pilar). Não depende da API. */
(function () {
  'use strict';

  var DADOS = window.PILAR_DADOS;
  var TOTAL = 5;
  var atual = 1;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------------- features ---------------- */

  function ordenarFeatures() {
    var ordem = ['differentials', 'rooms', 'external_area', 'facilities'];
    var saida = [];
    ordem.forEach(function (cat) {
      var lista = Object.keys(DADOS.features)
        .filter(function (k) { return DADOS.features[k].category === cat; })
        .sort(function (a, b) {
          return DADOS.features[a].name.localeCompare(DADOS.features[b].name, 'pt-BR');
        });
      saida.push({ chave: cat, nome: DADOS.categories[cat], itens: lista });
    });
    return saida;
  }

  function renderFeatures() {
    var tipo = $('#property_type').value;
    var guardadas = JSON.parse($('#features-input').value || '[]');
    var grupos = $('#features-grupos');
    var visiveis = 0;

    grupos.innerHTML = '';

    ordenarFeatures().forEach(function (g) {
      var itens = g.itens.filter(function (k) {
        return DADOS.features[k].canBeFoundOn.indexOf(tipo) !== -1;
      });
      if (!itens.length) return;
      visiveis += itens.length;

      var sec = document.createElement('div');
      sec.className = 'grupo';
      var h = document.createElement('h4');
      h.textContent = g.nome + ' (' + itens.length + ')';
      sec.appendChild(h);

      var grade = document.createElement('div');
      grade.className = 'grade-checks';

      itens.forEach(function (k) {
        var f = DADOS.features[k];
        var lab = document.createElement('label');
        lab.className = 'check';
        var inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.value = k;
        inp.name = 'feature_' + k;
        inp.checked = guardadas.indexOf(k) !== -1;
        inp.addEventListener('change', sincronizaFeatures);
        var sp = document.createElement('span');
        sp.textContent = f.name;
        lab.appendChild(inp);
        lab.appendChild(sp);
        grade.appendChild(lab);
      });

      sec.appendChild(grade);
      grupos.appendChild(sec);
    });

    $('#features-vazio').hidden = visiveis > 0;
    $('#features-contagem').textContent = visiveis + ' disponíveis para este tipo';
  }

  function sincronizaFeatures() {
    var marcadas = $$('#features-grupos input:checked').map(function (i) { return i.value; });
    $('#features-input').value = JSON.stringify(marcadas);
  }

  /* ---------------- preços ---------------- */

  function soNumero(v) { return String(v).replace(/\D/g, ''); }

  function formataMoeda(el) {
    var n = soNumero(el.value);
    el.value = n ? Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
  }

  function valorNumerico(el) {
    var n = soNumero(el.value);
    return n ? Number(n) / 100 : null;
  }

  /* ---------------- CEP ---------------- */

  function formataCep(el) {
    var n = soNumero(el.value).slice(0, 8);
    el.value = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n;
  }

  function buscaCep() {
    var cep = soNumero($('#cep').value);
    if (cep.length !== 8) {
      mostraErro('cep', 'Digite um CEP com 8 dígitos.');
      return;
    }
    limpaErro('cep');
    var btn = $('#buscarCep');
    btn.disabled = true;
    btn.textContent = 'Buscando…';

    fetch('https://viacep.com.br/ws/' + cep + '/json/')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.erro) throw new Error('CEP não encontrado');
        $('#address').value = d.logradouro || '';
        $('#region').value = d.bairro || '';
        $('#city').value = d.localidade || '';
        $('#state').value = d.uf || '';
        $('#country').value = 'Brasil';
        if (!d.bairro) mostraErro('region', 'Informe o bairro — o CEP não trouxe.');
        $('#number').focus();
      })
      .catch(function () {
        mostraErro('cep', 'Não encontrou. Preencha o endereço manualmente.');
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = 'Buscar CEP';
      });
  }

  /* ---------------- erros ---------------- */

  function mostraErro(campo, msg) {
    var alvo = document.querySelector('.erro[data-para="' + campo + '"]');
    var input = document.getElementById(campo);
    if (alvo) alvo.textContent = msg;
    if (input) input.classList.add('invalido');
  }

  function limpaErro(campo) {
    var alvo = document.querySelector('.erro[data-para="' + campo + '"]');
    var input = document.getElementById(campo);
    if (alvo) alvo.textContent = '';
    if (input) input.classList.remove('invalido');
  }

  function validaEtapa(n) {
    var erros = 0;
    var campos = [];

    if (n === 1) campos = ['proprietario', 'email', 'telefone'];
    if (n === 2) campos = ['cep', 'number', 'region'];
    if (n === 3) campos = ['property_type', 'asking_price', 'area'];

    campos.forEach(function (c) {
      limpaErro(c);
      var el = document.getElementById(c);
      if (!el) return;
      var v = String(el.value || '').trim();
      if (!v) { mostraErro(c, 'Campo obrigatório.'); erros++; return; }
      if (c === 'cep' && soNumero(v).length !== 8) { mostraErro(c, 'CEP incompleto.'); erros++; }
      if (c === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { mostraErro(c, 'E-mail inválido.'); erros++; }
      if (c === 'telefone' && soNumero(v).length < 10) { mostraErro(c, 'Telefone incompleto (DDD + número).'); erros++; }
      if (c === 'area' && Number(v) <= 0) { mostraErro(c, 'Informe a área em m².'); erros++; }
      if (c === 'asking_price' && valorNumerico(el) <= 0) { mostraErro(c, 'Informe o valor.'); erros++; }
    });

    if (n === 4 && !$('#autorizacao').checked) {
      mostraErro('autorizacao', 'Marque a autorização para continuar.');
      erros++;
    } else if (n === 4) {
      limpaErro('autorizacao');
    }

    if (erros) {
      var primeiro = document.querySelector('.etapa.atual .invalido, .etapa.atual .erro:not(:empty)');
      if (primeiro && primeiro.focus) primeiro.focus();
      else if (primeiro) primeiro.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return erros === 0;
  }

  /* ---------------- revisão ---------------- */

  function rotulo(sel) {
    var el = $(sel);
    if (!el) return '—';
    return String(el.value || '').trim() || '—';
  }

  function grana(v) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
  }

  function montaResumo() {
    var tipo = $('#property_type');
    var tipoNome = tipo.options[tipo.selectedIndex] ? tipo.options[tipo.selectedIndex].text : '—';

    var linhas = [
      ['Proprietário', rotulo('#proprietario')],
      ['E-mail', rotulo('#email')],
      ['Telefone', rotulo('#telefone')],
      ['Tipo', tipoNome],
      ['Endereço', [rotulo('#address'), rotulo('#number')].filter(function (x) { return x !== '—'; }).join(', ') || '—'],
      ['Bairro', rotulo('#region')],
      ['Cidade/UF', [rotulo('#city'), rotulo('#state')].filter(function (x) { return x !== '—'; }).join('/') || '—'],
      ['CEP', rotulo('#cep')],
      ['Valor de venda', grana(valorNumerico($('#asking_price')))],
      ['Valor de aluguel', grana(valorNumerico($('#rent_price')))],
      ['IPTU', grana(valorNumerico($('#tax')))],
      ['Condomínio', grana(valorNumerico($('#condo_fee')))],
      ['Área', rotulo('#area') + ' m²'],
      ['Quartos / Suítes / Banheiros / Vagas',
        [rotulo('#bedrooms'), rotulo('#suites'), rotulo('#bathrooms'), rotulo('#parking_spots')].join(' / ')],
      ['Autorização de divulgação', $('#autorizacao').checked ? 'Sim' : 'Não']
    ];

    var feats = JSON.parse($('#features-input').value || '[]');
    linhas.push(['Características (' + feats.length + ')',
      feats.length
        ? feats.map(function (k) { return DADOS.features[k].name; }).join(' · ')
        : '—']);

    var html = '<table class="tabela-resumo">';
    linhas.forEach(function (l) {
      html += '<tr><th>' + l[0] + '</th><td>' + String(l[1]).replace(/</g, '&lt;') + '</td></tr>';
    });
    html += '</table>';
    $('#resumo').innerHTML = html;
  }

  /* ---------------- navegação ---------------- */

  function mostra(n) {
    atual = n;
    $$('.etapa').forEach(function (fs) {
      var num = Number(fs.dataset.etapa);
      fs.hidden = num !== n;
      fs.classList.toggle('atual', num === n);
    });
    $$('#progresso li').forEach(function (li) {
      var num = Number(li.dataset.etapa);
      li.classList.toggle('atual', num === n);
      li.classList.toggle('feito', num < n);
    });

    $('#btnVoltar').hidden = n === 1;
    $('#btnAvancar').hidden = n === TOTAL;
    $('#btnEnviar').hidden = n !== TOTAL;

    if (n === TOTAL) montaResumo();
    if (n === 3) renderFeatures();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function avanca() {
    if (!validaEtapa(atual)) return;
    if (atual < TOTAL) mostra(atual + 1);
  }

  function volta() {
    if (atual > 1) mostra(atual - 1);
  }

  /* ---------------- envio (Netlify Forms via fetch) ---------------- */

  function envia(e) {
    e.preventDefault();
    if (!validaEtapa(atual)) return;

    var btn = $('#btnEnviar');
    btn.disabled = true;
    $('#enviando').hidden = false;

    var fd = new FormData($('#form'));

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fd).toString()
    })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        $('#form').hidden = true;
        $('.intro').hidden = true;
        $('#sucesso').hidden = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(function () {
        $('#enviando').hidden = false;
        $('#enviando').textContent = 'Não deu pra enviar agora. Tente de novo em instantes — ou fale com o Paulo pelo WhatsApp.';
        $('#enviando').classList.add('falhou');
        btn.disabled = false;
      });
  }

  /* ---------------- init ---------------- */

  function init() {
    // tipos de propriedade
    var sel = $('#property_type');
    sel.innerHTML = '<option value="">Selecione…</option>';
    Object.keys(DADOS.propertyTypes)
      .sort(function (a, b) { return DADOS.propertyTypes[a].localeCompare(DADOS.propertyTypes[b], 'pt-BR'); })
      .forEach(function (k) {
        var o = document.createElement('option');
        o.value = k;
        o.textContent = DADOS.propertyTypes[k];
        sel.appendChild(o);
      });

    renderFeatures();
    sel.addEventListener('change', renderFeatures);

    $('#btnAvancar').addEventListener('click', avanca);
    $('#btnVoltar').addEventListener('click', volta);
    $('#form').addEventListener('submit', envia);
    $('#buscarCep').addEventListener('click', buscaCep);

    $('#cep').addEventListener('input', function () { formataCep(this); limpaErro('cep'); });
    $('#cep').addEventListener('blur', function () {
      if (soNumero(this.value).length === 8) buscaCep();
    });

    ['asking_price', 'rent_price', 'tax', 'condo_fee'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('blur', function () { formataMoeda(this); });
      el.addEventListener('input', function () { limpaErro(id); });
    });

    $$('#form input, #form select').forEach(function (el) {
      el.addEventListener('input', function () { if (el.id) limpaErro(el.id); });
    });

    $('#btnNovo').addEventListener('click', function () { window.location.reload(); });

    mostra(1);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
