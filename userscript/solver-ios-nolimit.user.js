// ==UserScript==
// @name         Solver Overlay (Auto-Read + Stealth)
// @namespace    local.solver.overlay
// @version      1.1.0
// @description  Reads page question, answers, and toggles full stealth mode
// @match        *://*/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';

  if (window.__solverOverlayLoaded) return;
  window.__solverOverlayLoaded = true;

  const CFG_KEY = 'solver_api_config_v1';
  const STEALTH_KEY = 'solver_stealth_v1';
  const defaultCfg = { endpoint: '', apiKey: '', model: 'gpt-4o-mini' };

  function readVal(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        const v = GM_getValue(key, '');
        if (v !== '' && v !== undefined && v !== null) return v;
      }
    } catch (_) {}
    try {
      const v = localStorage.getItem(key);
      if (v !== null) return v;
    } catch (_) {}
    return fallback;
  }

  function writeVal(key, val) {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(key, val);
    } catch (_) {}
    try {
      localStorage.setItem(key, val);
    } catch (_) {}
  }

  function getCfg() {
    try {
      return Object.assign({}, defaultCfg, JSON.parse(readVal(CFG_KEY, '{}')));
    } catch (_) {
      return Object.assign({}, defaultCfg);
    }
  }

  function extractScreenQuestion(hostEl) {
    const selectors = [
      '.test-content',
      '.question-view',
      '.quiz-container',
      'main',
      'article',
      'body'
    ];
    let root = document.body;
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.innerText && el.innerText.trim().length > 20) {
        root = el;
        break;
      }
    }

    const clone = root.cloneNode(true);
    clone.querySelectorAll('#solver-overlay-host, script, style, noscript, nav, footer').forEach((n) => n.remove());

    const lines = (clone.innerText || '')
      .split('\n')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const unique = [];
    for (const line of lines) {
      if (unique[unique.length - 1] !== line) unique.push(line);
    }
    return unique.join('\n').slice(0, 2500);
  }

  function mountUI() {
    const parent = document.body || document.documentElement;
    if (!parent) return;

    const host = document.createElement('div');
    host.id = 'solver-overlay-host';
    host.style.cssText =
      'position:fixed;right:12px;bottom:84px;z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;';

    let root = host;
    try {
      root = host.attachShadow({ mode: 'open' });
    } catch (_) {
      root = host;
    }

    root.innerHTML = `
      <style>
        .wrap.stealth { display:none; }
        .bar { display:flex; gap:6px; justify-content:flex-end; }
        .btn {
          background:#111827;color:#fff;border:1px solid #475569;border-radius:999px;
          padding:9px 13px;font-size:13px;box-shadow:0 6px 20px rgba(0,0,0,.35);
        }
        .ghost { padding:9px 11px; background:#1e293b; }
        .panel {
          display:none;width:min(340px,calc(100vw - 24px));background:#0f172a;color:#e2e8f0;
          border:1px solid #334155;border-radius:14px;padding:12px;margin-bottom:8px;
        }
        .panel.open { display:block; }
        textarea, input {
          width:100%;box-sizing:border-box;background:#1e293b;color:#f8fafc;
          border:1px solid #475569;border-radius:8px;padding:8px;font-size:12px;margin-top:6px;
        }
        .row { display:flex;gap:8px;margin-top:8px; }
        .action {
          flex:1;background:#2563eb;color:#fff;border:0;border-radius:8px;
          padding:9px 10px;font-size:12px;font-weight:600;
        }
        .secondary { background:#334155; }
        .out {
          margin-top:10px;max-height:220px;overflow:auto;white-space:pre-wrap;
          background:#020617;border:1px solid #1e293b;border-radius:8px;padding:8px;font-size:12px;
        }
      </style>
      <div class="wrap" id="wrap">
        <div class="panel" id="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:600;font-size:13px;">Solver</span>
            <button class="btn ghost" id="hideBtn" type="button" style="padding:4px 9px;font-size:11px;">Невидимка</button>
          </div>
          <textarea id="prompt" rows="4" placeholder="Натисни «Дати відповідь» — текст зчитається сам..."></textarea>
          <div class="row">
            <button class="action secondary" id="scan" type="button">Зчитати</button>
            <button class="action" id="answer" type="button">Дати відповідь</button>
          </div>
          <div class="out" id="out">Готово.</div>
          <details style="margin-top:8px;font-size:11px;color:#94a3b8;">
            <summary>API</summary>
            <input id="endpoint" placeholder="https://api.example.com/v1/chat/completions" />
            <input id="model" placeholder="Модель" />
            <input id="apiKey" type="password" placeholder="API Key" />
            <button class="action secondary" id="saveCfg" type="button" style="margin-top:6px;width:100%;">Зберегти</button>
          </details>
        </div>
        <div class="bar">
          <button class="btn ghost" id="stealthQuick" type="button" title="Невидимка">👁</button>
          <button class="btn" id="toggle" type="button">Solver</button>
        </div>
      </div>
    `;

    parent.appendChild(host);

    const $ = (id) => (root.getElementById ? root.getElementById(id) : host.querySelector('#' + id));
    const wrap = $('wrap');
    const panel = $('panel');
    const promptEl = $('prompt');
    const outEl = $('out');

    let isStealth = readVal(STEALTH_KEY, '0') === '1';
    function applyStealth() {
      if (wrap) wrap.classList.toggle('stealth', isStealth);
      writeVal(STEALTH_KEY, isStealth ? '1' : '0');
    }
    applyStealth();

    if (typeof GM_registerMenuCommand === 'function') {
      try {
        GM_registerMenuCommand('Перемкнути невидимку Solver', () => {
          isStealth = !isStealth;
          applyStealth();
        });
      } catch (_) {}
    }

    document.addEventListener('keydown', (e) => {
      if (e.altKey && String(e.key).toLowerCase() === 's') {
        isStealth = !isStealth;
        applyStealth();
      }
    });

    const cfg = getCfg();
    if ($('endpoint')) $('endpoint').value = cfg.endpoint;
    if ($('model')) $('model').value = cfg.model;
    if ($('apiKey')) $('apiKey').value = cfg.apiKey;

    $('toggle')?.addEventListener('click', () => panel?.classList.toggle('open'));
    $('stealthQuick')?.addEventListener('click', () => {
      isStealth = true;
      applyStealth();
    });
    $('hideBtn')?.addEventListener('click', () => {
      isStealth = true;
      applyStealth();
    });

    $('scan')?.addEventListener('click', () => {
      const text = extractScreenQuestion(host);
      if (promptEl) promptEl.value = text;
      if (outEl) outEl.textContent = text ? 'Екран зчитано.' : 'Текст на сторінці не знайдено.';
    });

    $('saveCfg')?.addEventListener('click', () => {
      writeVal(
        CFG_KEY,
        JSON.stringify({
          endpoint: ($('endpoint')?.value || '').trim(),
          model: ($('model')?.value || '').trim() || 'gpt-4o-mini',
          apiKey: ($('apiKey')?.value || '').trim()
        })
      );
      if (outEl) outEl.textContent = 'Налаштування збережено.';
    });

    $('answer')?.addEventListener('click', () => {
      const cur = getCfg();
      let text = (promptEl?.value || '').trim();
      if (!text) {
        text = extractScreenQuestion(host);
        if (promptEl) promptEl.value = text;
      }
      if (!text) {
        if (outEl) outEl.textContent = 'Не вдалося зчитати питання з екрана.';
        return;
      }
      if (!cur.endpoint) {
        if (outEl) outEl.textContent = 'Вкажи endpoint у розділі API (без нього запит нікуди не піде).';
        return;
      }

      if (outEl) outEl.textContent = 'Зчитую та шукаю відповідь...';
      const payload = JSON.stringify({
        model: cur.model,
        messages: [
          { role: 'system', content: 'Дай коротку та точну відповідь на запитання з тесту.' },
          { role: 'user', content: text }
        ]
      });
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        cur.apiKey ? { Authorization: 'Bearer ' + cur.apiKey } : {}
      );

      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'POST',
          url: cur.endpoint,
          headers,
          data: payload,
          onload(res) {
            try {
              const d = JSON.parse(res.responseText);
              if (outEl) outEl.textContent = d?.choices?.[0]?.message?.content ?? d?.output_text ?? res.responseText;
            } catch (_) {
              if (outEl) outEl.textContent = res.responseText;
            }
          },
          onerror() {
            if (outEl) outEl.textContent = 'Помилка мережі або запиту.';
          }
        });
      } else {
        fetch(cur.endpoint, { method: 'POST', headers, body: payload })
          .then((r) => r.text())
          .then((t) => {
            try {
              const d = JSON.parse(t);
              if (outEl) outEl.textContent = d?.choices?.[0]?.message?.content ?? d?.output_text ?? t;
            } catch (_) {
              if (outEl) outEl.textContent = t;
            }
          })
          .catch(() => {
            if (outEl) outEl.textContent = 'Помилка fetch / CORS.';
          });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI, { once: true });
  } else {
    mountUI();
  }
})();
