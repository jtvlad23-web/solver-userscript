// ==UserScript==
// @name         Solver Overlay (No Lock / No Limit)
// @namespace    local.solver.overlay
// @version      1.0.0
// @description  Floating helper panel without local password or client-side quota
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

(function () {
  'use strict';

  if (window.__solverOverlayLoaded) return;
  window.__solverOverlayLoaded = true;

  const CONFIG_KEY = 'solver_api_config';
  const defaultConfig = {
    endpoint: '',
    apiKey: '',
    model: 'gpt-4o-mini'
  };

  function getConfig() {
    try {
      return Object.assign({}, defaultConfig, JSON.parse(GM_getValue(CONFIG_KEY, '{}')));
    } catch (_) {
      return Object.assign({}, defaultConfig);
    }
  }

  function saveConfig(cfg) {
    GM_setValue(CONFIG_KEY, JSON.stringify(cfg));
  }

  // UI
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      .btn {
        background:#111827;color:#fff;border:1px solid #374151;border-radius:999px;
        padding:10px 14px;font-size:13px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.25);
      }
      .panel {
        display:none;width:min(340px,calc(100vw - 24px));background:#0f172a;color:#e2e8f0;
        border:1px solid #334155;border-radius:14px;padding:12px;margin-bottom:8px;
        box-shadow:0 12px 32px rgba(0,0,0,.45);
      }
      .panel.open { display:block; }
      textarea, input {
        width:100%;box-sizing:border-box;background:#1e293b;color:#f8fafc;
        border:1px solid #475569;border-radius:8px;padding:8px;font-size:12px;margin-top:6px;
      }
      .row { display:flex;gap:8px;margin-top:8px; }
      .action {
        flex:1;background:#2563eb;color:#fff;border:0;border-radius:8px;
        padding:8px 10px;font-size:12px;cursor:pointer;
      }
      .secondary { background:#334155; }
      .out {
        margin-top:10px;max-height:220px;overflow:auto;white-space:pre-wrap;
        background:#020617;border:1px solid #1e293b;border-radius:8px;padding:8px;font-size:12px;
      }
    </style>
    <div class="panel" id="panel">
      <div style="font-weight:600;font-size:13px;">Helper (без пароля та лічильника)</div>
      <textarea id="prompt" rows="3" placeholder="Встав текст питання або виділи на сторінці..."></textarea>
      <div class="row">
        <button class="action secondary" id="grab">Взяти виділення</button>
        <button class="action" id="run">Відповісти</button>
      </div>
      <div class="out" id="out">Готово.</div>
      <details style="margin-top:8px;font-size:11px;color:#94a3b8;">
        <summary style="cursor:pointer;">Налаштування API</summary>
        <input id="endpoint" placeholder="https://api.example.com/v1/chat/completions" />
        <input id="model" placeholder="Модель" />
        <input id="apiKey" type="password" placeholder="API Key (опційно)" />
        <button class="action secondary" id="saveCfg" style="margin-top:6px;width:100%;">Зберегти</button>
      </details>
    </div>
    <button class="btn" id="toggle">Solver</button>
  `;

  document.documentElement.appendChild(host);

  const $ = (id) => shadow.getElementById(id);
  const cfg = getConfig();
  $('endpoint').value = cfg.endpoint;
  $('model').value = cfg.model;
  $('apiKey').value = cfg.apiKey;

  $('toggle').addEventListener('click', () => {
    $('panel').classList.toggle('open');
  });

  $('grab').addEventListener('click', () => {
    const sel = window.getSelection ? window.getSelection().toString().trim() : '';
    if (sel) $('prompt').value = sel;
  });

  $('saveCfg').addEventListener('click', () => {
    saveConfig({
      endpoint: $('endpoint').value.trim(),
      model: $('model').value.trim() || 'gpt-4o-mini',
      apiKey: $('apiKey').value.trim()
    });
    $('out').textContent = 'Налаштування збережено.';
  });

  $('run').addEventListener('click', () => {
    const current = getConfig();
    const prompt = $('prompt').value.trim();
    if (!prompt) {
      $('out').textContent = 'Спочатку введи або виділи текст.';
      return;
    }
    if (!current.endpoint) {
      $('out').textContent = 'Вкажи endpoint у налаштуваннях API (або підключи свій локальний сервер).';
      return;
    }

    $('out').textContent = 'Запит виконується...';

    GM_xmlhttpRequest({
      method: 'POST',
      url: current.endpoint,
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        current.apiKey ? { Authorization: 'Bearer ' + current.apiKey } : {}
      ),
      data: JSON.stringify({
        model: current.model,
        messages: [{ role: 'user', content: prompt }]
      }),
      onload(res) {
        try {
          const data = JSON.parse(res.responseText);
          const text =
            data?.choices?.[0]?.message?.content ??
            data?.output_text ??
            res.responseText;
          $('out').textContent = text;
        } catch (_) {
          $('out').textContent = res.responseText;
        }
      },
      onerror() {
        $('out').textContent = 'Помилка мережі або CORS.';
      }
    });
  });
})();
