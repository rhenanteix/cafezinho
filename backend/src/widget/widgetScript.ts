/**
 * O script embutível do widget (Fase 4 — P1-1), servido em GET /api/widget.js.
 *
 * É JavaScript puro, sem dependências: quem cola a tag <script> no próprio
 * site não precisa instalar nada. A tag carrega `data-slug` do criador e
 * o script descobre a origem da API a partir do próprio `src` — funciona
 * atrás do proxy do Next (`/api/widget.js`) ou direto na API.
 *
 * O que ele faz: busca a config pública do criador, respeita as regras de
 * URL e os limites de frequência (guardados em localStorage/sessionStorage
 * no site do criador), mostra o pedido no formato configurado (canto,
 * banner ou centro) e abre o mesmo fluxo Pix da página pública: valores,
 * QR Code (imagem servida por /api/widget/qr), copia-e-cola e "já paguei".
 *
 * O que ele NÃO faz: som, bloqueio da página, ou pedir sem limite — o
 * visitante fecha fácil, pode dizer "não mostrar mais", e os tetos da
 * config (máx por visita, voltar em N dias, máx total) sempre valem.
 *
 * A lógica de decisão (URL + frequência) é espelhada em
 * `frontend/src/models/widget.ts`, que é a versão testada em unidade —
 * qualquer mudança de regra precisa mudar nos dois lugares.
 *
 * Personagem próprio do Cafezinho: uma xícara simpática com falas
 * originais em pt-BR. Nada de "tio", "mandolate" ou "pirralho" aqui.
 *
 * Atenção ao editar: este arquivo é um template literal — o código do
 * widget NÃO pode conter crase (`) nem ${, para não quebrar a string.
 */

export const WIDGET_SCRIPT = `(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) {
    var scripts = document.querySelectorAll('script[src*="widget.js"]');
    script = scripts[scripts.length - 1];
  }
  if (!script) return;
  var slug = script.getAttribute('data-slug');
  if (!slug) return;
  var apiBase = '';
  try { apiBase = new URL(script.src).origin; } catch (e) { apiBase = window.location.origin; }
  var API = apiBase + '/api';

  var STORE_KEY = 'cafezinho:widget:' + slug;
  var VISIT_KEY = 'cafezinho:widget:' + slug + ':visita';
  var AMOUNTS = [300, 500, 700, 1000, 1500];

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return { total: 0, lastShownAt: 0, lastClosedAt: 0, never: false };
      var s = JSON.parse(raw);
      return { total: s.total || 0, lastShownAt: s.lastShownAt || 0, lastClosedAt: s.lastClosedAt || 0, never: !!s.never };
    } catch (e) { return { total: 0, lastShownAt: 0, lastClosedAt: 0, never: false }; }
  }
  function saveState(s) { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {} }
  function visitCount() { try { return parseInt(window.sessionStorage.getItem(VISIT_KEY) || '0', 10) || 0; } catch (e) { return 0; } }
  function bumpVisit() { try { window.sessionStorage.setItem(VISIT_KEY, String(visitCount() + 1)); } catch (e) {} }

  // Regras de URL: "nunca mostrar" sempre vence; "onde mostrar" vazio = em toda parte.
  function urlAllowed(cfg) {
    var href = window.location.href;
    var hide = cfg.hideUrls || [];
    for (var i = 0; i < hide.length; i++) { if (hide[i] && href.indexOf(hide[i]) !== -1) return false; }
    var show = cfg.showUrls || [];
    if (!show.length) return true;
    for (var j = 0; j < show.length; j++) { if (show[j] && href.indexOf(show[j]) !== -1) return true; }
    return false;
  }

  // Teto de frequência: desligado, "nunca mais", máx total, voltar em N
  // dias, máx por visita e intervalo entre pedidos — tudo respeitado.
  // "Pedir de novo em N dias" vale entre visitas: um fechamento desta
  // visita não conta (senão o pedido nunca voltaria na mesma visita e o
  // "máx por visita" seria inalcançável). Dentro da visita, quem manda é
  // o intervalo entre pedidos.
  function canShow(cfg, state, visit, now, visitStartedAt) {
    if (!cfg.enabled) return false;
    if (state.never) return false;
    if (state.total >= cfg.maxTotal) return false;
    if (state.lastClosedAt && state.lastClosedAt < visitStartedAt && now - state.lastClosedAt < cfg.remindAfterDays * 86400000) return false;
    if (visit >= cfg.maxPerVisit) return false;
    if (state.lastShownAt && now - state.lastShownAt < cfg.intervalSeconds * 1000) return false;
    return true;
  }

  // BR Code (payload Pix, padrão BCB) — versão compacta do
  // frontend/src/models/pix.ts, sem dependências.
  function crc16(input) {
    var crc = 0xffff;
    for (var i = 0; i < input.length; i++) {
      crc ^= input.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc;
  }
  function emv(id, value) { return id + String(value.length).padStart(2, '0') + value; }
  function cleanText(value, max) {
    return value.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^A-Za-z0-9 .'-]/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, max);
  }
  function normalizeKey(key, type) {
    var t = key.trim();
    if (type === 'cpf' || type === 'cnpj') return t.replace(/\\D/g, '');
    if (type === 'phone') { var d = t.replace(/\\D/g, ''); return '+' + (d.indexOf('55') === 0 ? d : '55' + d); }
    if (type === 'email') return t.toLowerCase();
    return t.toLowerCase();
  }
  function buildBrCode(pix, amountCents) {
    var key = normalizeKey(pix.key, pix.keyType);
    var name = cleanText(pix.name, 25);
    var city = cleanText(pix.city, 15);
    if (!key || !name || !city) return null;
    var gui = emv('00', 'br.gov.bcb.pix') + emv('01', key);
    var payload = emv('00', '01') + emv('26', gui) + emv('52', '0000') + emv('53', '986');
    if (amountCents) payload += emv('54', (amountCents / 100).toFixed(2));
    payload += emv('58', 'BR') + emv('59', name) + emv('60', city) + emv('62', emv('05', '***')) + '6304';
    return payload + crc16(payload).toString(16).toUpperCase().padStart(4, '0');
  }

  function formatBRL(cents) { return 'R$ ' + (cents / 100).toFixed(2).replace('.', ','); }
  function firstName(name) { return (name || 'o criador').split(' ')[0]; }
  function fillPhrase(phrase, name) { return phrase.split('{nome}').join(firstName(name)); }
  function esc(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  var CUP_SVG = '<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true"><path d="M24 16c0-3 3-3 3-6M34 16c0-3 3-3 3-6" stroke="#a78bfa" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M14 24h32v12a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12V24z" fill="#7c3aed"/><path d="M46 26h3a6 6 0 0 1 0 12h-4" stroke="#7c3aed" stroke-width="4" fill="none"/><circle cx="26" cy="33" r="2.6" fill="#fff"/><circle cx="38" cy="33" r="2.6" fill="#fff"/><path d="M27 39c2.4 2.4 7.6 2.4 10 0" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>';

  var CSS = '.cfz-root{position:fixed;z-index:2147483000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#292524;font-size:15px;line-height:1.45}' +
    '.cfz-root button{font-family:inherit;cursor:pointer}' +
    '.cfz-bubble{position:fixed;right:20px;bottom:20px;width:68px;height:68px;border-radius:50%;border:0;background:#fff;box-shadow:0 8px 28px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;padding:0}' +
    '.cfz-bubble:hover{transform:scale(1.06)}' +
    '.cfz-badge{position:absolute;top:-4px;right:-4px;min-width:22px;height:22px;border-radius:11px;background:#dc2626;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 5px}' +
    '.cfz-bar{position:fixed;top:0;left:0;right:0;background:#fff;box-shadow:0 2px 16px rgba(0,0,0,.15);display:flex;align-items:center;gap:12px;padding:10px 16px}' +
    '.cfz-bar p{flex:1;margin:0;font-size:14px}' +
    '.cfz-card{background:#fff;border-radius:20px;box-shadow:0 16px 48px rgba(0,0,0,.25);width:340px;max-width:calc(100vw - 32px);padding:20px}' +
    '.cfz-card.cf-center{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%)}' +
    '.cfz-card.cf-corner{position:fixed;right:20px;bottom:100px}' +
    '.cfz-card.cf-banner{position:fixed;left:50%;top:64px;transform:translateX(-50%)}' +
    '.cfz-head{display:flex;align-items:flex-start;gap:10px}' +
    '.cfz-head h3{margin:0;font-size:16px}' +
    '.cfz-head p{margin:2px 0 0;font-size:13px;color:#78716c}' +
    '.cfz-close{margin-left:auto;border:0;background:transparent;font-size:20px;line-height:1;color:#78716c;padding:4px}' +
    '.cfz-phrase{margin:14px 0 0;font-size:15px}' +
    '.cfz-goal{margin:12px 0 0;font-size:13px;color:#57534e}' +
    '.cfz-goalbar{height:8px;border-radius:4px;background:#e7e5e4;margin-top:6px;overflow:hidden}' +
    '.cfz-goalbar i{display:block;height:100%;background:#7c3aed;border-radius:4px}' +
    '.cfz-amounts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}' +
    '.cfz-amounts button{border:1px solid #e7e5e4;background:#fafaf9;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:700;color:#292524}' +
    '.cfz-amounts button.cf-on{background:#7c3aed;border-color:#7c3aed;color:#fff}' +
    '.cfz-custom{display:flex;gap:8px;margin-top:10px}' +
    '.cfz-custom input{flex:1;border:1px solid #e7e5e4;border-radius:12px;padding:10px 12px;font-size:15px;min-width:0}' +
    '.cfz-qr{text-align:center;margin-top:14px}' +
    '.cfz-qr img{width:180px;height:180px;border-radius:12px}' +
    '.cfz-qr p{margin:8px 0 0;font-size:14px;font-weight:700}' +
    '.cfz-qr small{color:#78716c}' +
    '.cfz-copy{margin-top:10px;width:100%;border:0;border-radius:999px;background:#292524;color:#fff;padding:11px;font-size:14px;font-weight:700}' +
    '.cfz-paid{margin-top:10px;width:100%;border:0;border-radius:999px;background:#7c3aed;color:#fff;padding:11px;font-size:14px;font-weight:700}' +
    '.cfz-form{margin-top:12px;display:flex;flex-direction:column;gap:8px}' +
    '.cfz-form input,.cfz-form textarea{border:1px solid #e7e5e4;border-radius:12px;padding:10px 12px;font-size:14px;font-family:inherit}' +
    '.cfz-note{margin:12px 0 0;font-size:12px;color:#a8a29e;text-align:center}' +
    '.cfz-note button{border:0;background:none;color:#a8a29e;text-decoration:underline;font-size:12px;padding:0}' +
    '.cfz-ok{margin-top:14px;background:#ecfdf5;border-radius:12px;padding:12px;font-size:14px;color:#065f46;text-align:center}' +
    '.cfz-err{margin-top:10px;background:#fef2f2;border-radius:12px;padding:10px;font-size:13px;color:#991b1b;text-align:center}';

  var state = loadState();
  var cfg = null;
  var root = null;
  var timer = null;
  var panelOpen = false;
  var amountCents = 500;
  var customMode = false;
  // Início desta visita (sessionStorage: sobrevive ao reload na mesma
  // aba, some ao fechar a aba). Separa o fechamento "desta visita" do
  // fechamento "de outra visita" para a regra de voltar em N dias.
  var visitStartedAt = 0;
  try {
    visitStartedAt = parseInt(window.sessionStorage.getItem(VISIT_KEY + ':inicio') || '0', 10) || 0;
    if (!visitStartedAt) { visitStartedAt = Date.now(); window.sessionStorage.setItem(VISIT_KEY + ':inicio', String(visitStartedAt)); }
  } catch (e) { visitStartedAt = Date.now(); }

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }

  function hideAll() { if (root) { root.remove(); root = null; } panelOpen = false; }

  function closeWidget(never) {
    state.lastClosedAt = Date.now();
    if (never) state.never = true;
    saveState(state);
    hideAll();
    scheduleNext();
  }

  function scheduleNext() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!cfg) return;
    var now = Date.now();
    // Bloqueios que encerram de vez (nesta visita ou para sempre): não
    // agenda nada. O intervalo entre pedidos NÃO entra aqui — ele é
    // temporário e o timer abaixo é justamente para esperá-lo.
    if (!cfg.enabled || state.never || state.total >= cfg.maxTotal) return;
    if (visitCount() >= cfg.maxPerVisit) return;
    if (state.lastClosedAt && state.lastClosedAt < visitStartedAt && now - state.lastClosedAt < cfg.remindAfterDays * 86400000) return;
    timer = setTimeout(tryShow, cfg.intervalSeconds * 1000);
  }

  // Tenta mostrar agora; se só o intervalo estiver bloqueando, agenda
  // outra tentativa para quando ele passar.
  function tryShow() {
    if (!cfg) return;
    if (canShow(cfg, state, visitCount(), Date.now(), visitStartedAt)) { showWidget(); return; }
    scheduleNext();
  }

  function showWidget() {
    hideAll();
    state.total += 1;
    state.lastShownAt = Date.now();
    saveState(state);
    bumpVisit();
    root = document.createElement('div');
    root.className = 'cfz-root';
    document.body.appendChild(root);
    var attempt = Math.min(visitCount() - 1, cfg.phrases.length - 1);
    var phrase = fillPhrase(cfg.phrases[Math.max(0, attempt)], cfg.name);
    if (cfg.format === 'banner') {
      var bar = el('<div class="cfz-bar">' + CUP_SVG + '<p>' + esc(phrase) + '</p><button type="button" class="cfz-paid" style="width:auto;margin:0;padding:9px 16px">Pagar um café</button><button type="button" class="cfz-close" aria-label="Fechar">×</button></div>');
      bar.querySelector('.cfz-paid').addEventListener('click', function () { openPanel(phrase); });
      bar.querySelector('.cfz-close').addEventListener('click', function () { closeWidget(false); });
      root.appendChild(bar);
    } else if (cfg.format === 'center') {
      openPanel(phrase);
    } else {
      var bubble = el('<button type="button" class="cfz-bubble" aria-label="Pagar um café para ' + esc(firstName(cfg.name)) + '">' + CUP_SVG + (cfg.showBadge ? '<span class="cfz-badge">' + (attempt + 1) + '</span>' : '') + '</button>');
      bubble.addEventListener('click', function () { openPanel(phrase); });
      root.appendChild(bubble);
    }
  }

  function openPanel(phrase) {
    if (!root) { root = document.createElement('div'); root.className = 'cfz-root'; document.body.appendChild(root); }
    var old = root.querySelector('.cfz-card');
    if (old) old.remove();
    var oldBubble = root.querySelector('.cfz-bubble');
    if (oldBubble) oldBubble.remove();
    var oldBar = root.querySelector('.cfz-bar');
    if (oldBar) oldBar.remove();
    panelOpen = true;
    var goalHtml = '';
    if (cfg.goal) {
      goalHtml = '<div class="cfz-goal">Meta: ' + esc(cfg.goal.title) + ' — ' + formatBRL(cfg.goal.raisedCents) + ' de ' + formatBRL(cfg.goal.targetCents) + '<div class="cfz-goalbar"><i style="width:' + Math.min(100, cfg.goal.percent) + '%"></i></div></div>';
    }
    var amountsHtml = AMOUNTS.map(function (c) { return '<button type="button" data-cents="' + c + '"' + (c === amountCents && !customMode ? ' class="cf-on"' : '') + '>' + formatBRL(c) + '</button>'; }).join('');
    var card = el('<div class="cfz-card cf-' + cfg.format + '" role="dialog" aria-label="Pagar um café">' +
      '<div class="cfz-head">' + CUP_SVG + '<div><h3>Pague um café para ' + esc(firstName(cfg.name)) + '</h3><p>O Pix vai direto para ' + esc(cfg.pix.name) + '</p></div><button type="button" class="cfz-close" aria-label="Fechar">×</button></div>' +
      '<p class="cfz-phrase">' + esc(phrase) + '</p>' + goalHtml +
      '<div class="cfz-amounts">' + amountsHtml + '<button type="button" data-custom="1"' + (customMode ? ' class="cf-on"' : '') + '>Outro valor</button></div>' +
      '<div class="cfz-custom" style="display:' + (customMode ? 'flex' : 'none') + '"><input type="text" inputmode="decimal" placeholder="Ex: 12,50" aria-label="Outro valor em reais"><button type="button" class="cfz-paid" style="width:auto;margin:0;padding:10px 16px">Aplicar</button></div>' +
      '<div class="cfz-qr"></div>' +
      '<button type="button" class="cfz-copy">Copiar código Pix</button>' +
      '<button type="button" class="cfz-paid cfz-toggle">Já paguei — avisar ' + esc(firstName(cfg.name)) + '</button>' +
      '<div class="cfz-form" style="display:none"><input type="text" maxlength="60" placeholder="Seu nome (opcional)" aria-label="Seu nome"><textarea rows="2" maxlength="140" placeholder="Deixe um recado (opcional)" aria-label="Mensagem"></textarea><button type="button" class="cfz-paid" style="margin:0">Confirmar que paguei</button></div>' +
      '<div class="cfz-msg"></div>' +
      '<p class="cfz-note">Sem som, sem cadastro — só o café. <button type="button">Não mostrar mais</button></p></div>');
    root.appendChild(card);

    card.querySelector('.cfz-close').addEventListener('click', function () { closeWidget(false); });
    card.querySelector('.cfz-note button').addEventListener('click', function () { closeWidget(true); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeWidget(false); });

    var qrBox = card.querySelector('.cfz-qr');
    var copyBtn = card.querySelector('.cfz-copy');
    function renderQr() {
      var br = buildBrCode(cfg.pix, customMode ? null : amountCents);
      if (!br) { qrBox.innerHTML = '<p class="cfz-err">Não foi possível gerar o QR Code agora.</p>'; copyBtn.style.display = 'none'; return; }
      copyBtn.style.display = '';
      var shown = customMode ? null : amountCents;
      qrBox.innerHTML = '<img src="' + API + '/widget/qr?payload=' + encodeURIComponent(br) + '" alt="QR Code Pix">' +
        (shown ? '<p>' + formatBRL(shown) + '</p><small>para ' + esc(cfg.pix.name) + ' • ' + esc(cfg.pix.city) + '</small>' : '<p>Digite um valor acima para gerar o QR Code.</p>');
      copyBtn.setAttribute('data-br', br);
      copyBtn.textContent = 'Copiar código Pix';
    }
    card.querySelectorAll('.cfz-amounts button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-custom')) {
          customMode = true;
          card.querySelector('.cfz-custom').style.display = 'flex';
          card.querySelector('.cfz-custom input').focus();
        } else {
          customMode = false;
          amountCents = parseInt(btn.getAttribute('data-cents'), 10);
          card.querySelector('.cfz-custom').style.display = 'none';
        }
        card.querySelectorAll('.cfz-amounts button').forEach(function (b) { b.classList.remove('cf-on'); });
        btn.classList.add('cf-on');
        renderQr();
      });
    });
    card.querySelector('.cfz-custom button').addEventListener('click', function () {
      var raw = card.querySelector('.cfz-custom input').value.replace(/[^\\d.,]/g, '').replace(/\\./g, '').replace(',', '.');
      var value = Math.round(parseFloat(raw || '0') * 100);
      if (value >= 100) { amountCents = value; renderQr(); }
    });
    copyBtn.addEventListener('click', function () {
      var br = copyBtn.getAttribute('data-br');
      if (!br) return;
      function done() { copyBtn.textContent = 'Código copiado!'; setTimeout(function () { copyBtn.textContent = 'Copiar código Pix'; }, 2000); }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(br).then(done, function () {}); }
      else { var ta = document.createElement('textarea'); ta.value = br; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
    });
    var paidBtn = card.querySelector('.cfz-toggle');
    var form = card.querySelector('.cfz-form');
    var msg = card.querySelector('.cfz-msg');
    paidBtn.addEventListener('click', function () {
      form.style.display = form.style.display === 'none' ? 'flex' : 'none';
      if (form.style.display === 'flex') form.querySelector('input').focus();
    });
    form.querySelector('.cfz-paid').addEventListener('click', function () {
      var name = form.querySelector('input').value.trim() || null;
      var text = form.querySelector('textarea').value.trim() || null;
      var key = 'widget-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      fetch(API + '/widget/' + encodeURIComponent(slug) + '/supports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountCents: amountCents, supporterName: name, message: text, showPublic: true, idempotencyKey: key })
      }).then(function (res) {
        if (!res.ok) throw new Error('fail');
        return res.json();
      }).then(function () {
        form.style.display = 'none';
        msg.innerHTML = '<div class="cfz-ok">Apoio registrado, valeu! ' + esc(firstName(cfg.name)) + ' vai confirmar o recebimento no painel.</div>';
      }).catch(function () {
        msg.innerHTML = '<div class="cfz-err">Não foi possível registrar o apoio. Tente de novo.</div>';
      });
    });
    renderQr();
  }

  function boot() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    fetch(API + '/widget/' + encodeURIComponent(slug) + '/config')
      .then(function (res) { if (!res.ok) throw new Error('config'); return res.json(); })
      .then(function (data) {
        if (!data || !data.enabled || !data.pix) return;
        cfg = data;
        if (!urlAllowed(cfg)) return;
        // A primeira aparição respeita o atraso configurado; se o
        // intervalo ainda estiver correndo (reload na mesma visita),
        // tryShow agenda a próxima tentativa sozinho.
        timer = setTimeout(tryShow, cfg.firstDelaySeconds * 1000);
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();`;
