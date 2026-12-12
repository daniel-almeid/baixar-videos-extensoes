// Roda dentro do x.com: põe o botão "Baixar" em cada vídeo/GIF e baixa o MP4 original.
(() => {
  'use strict';

  const { parseTweet, mediaKey, makeFilename } = globalThis.TWDL;
  const RELOAD_MSG = 'Recarregue a página do Twitter (F5 ou Cmd+R) e tente de novo.';
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 19h14"/></svg>';

  // ---------- Endereços MP4 já conhecidos (chave da mídia -> vídeo) ----------

  const known = new Map();
  function remember(items) {
    for (const it of items || []) {
      if (!it || !it.key || !it.url) continue;
      const old = known.get(it.key) || {};
      known.set(it.key, { url: it.url, user: it.user || old.user || null, tweetId: it.tweetId || old.tweetId || null, index: it.index || old.index });
    }
  }

  // Vem do inject.js (respostas que o próprio site recebeu).
  addEventListener('message', e => {
    if (e.source !== window || !e.data || e.data.source !== 'twdl-page') return;
    remember(e.data.items);
  });

  // ---------- Conversa com o background ----------

  function send(msg) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(msg, resp => {
          if (chrome.runtime.lastError) return reject(new Error(RELOAD_MSG));
          if (!resp || !resp.ok) return reject(new Error((resp && resp.error) || 'Não deu certo.'));
          resolve(resp);
        });
      } catch (e) {
        reject(new Error(RELOAD_MSG)); // extensão foi atualizada com a aba aberta
      }
    });
  }

  // ---------- De qual tweet é este vídeo? ----------

  // Tweets candidatos, do mais provável ao menos provável.
  function candidateTweets(video) {
    const out = [];
    const seen = new Set();
    const add = href => {
      const t = parseTweet(href);
      if (t && !seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    };
    const article = video.closest('article');
    if (article) {
      // Tweet citado: o vídeo fica dentro de um bloco clicável próprio.
      const quote = video.closest('div[role="link"]');
      if (quote && article.contains(quote)) quote.querySelectorAll('a[href*="/status/"]').forEach(a => add(a.getAttribute('href')));
      const time = article.querySelector('a[href*="/status/"] time');
      if (time) add(time.closest('a').getAttribute('href'));
      article.querySelectorAll('a[href*="/status/"]').forEach(a => add(a.getAttribute('href')));
    }
    add(location.href);
    return out;
  }

  async function resolveVideo(video) {
    const key = mediaKey(video.poster);
    if (key && known.has(key)) return known.get(key);

    const tweets = candidateTweets(video);
    if (!tweets.length) throw new Error('Não achei o tweet deste vídeo. Abra o tweet (clique na data) e tente de novo.');

    let lastErr = null;
    for (const t of tweets.slice(0, 4)) {
      try {
        const { videos } = await send({ type: 'twdl-lookup', id: t.id });
        remember(videos.map(v => ({ ...v, user: v.user || t.user })));
        if (key && known.has(key)) return known.get(key);
        if (!key && videos.length === 1) return videos[0];
      } catch (e) {
        lastErr = e;
      }
    }
    // GIF: o endereço do MP4 sai direto do nome da capa.
    if (key && /tweet_video_thumb/.test(video.poster)) {
      return { url: 'https://video.twimg.com/tweet_video/' + key + '.mp4', user: tweets[0].user, tweetId: tweets[0].id };
    }
    throw lastErr || new Error('Não encontrei o arquivo deste vídeo. Abra o tweet e tente de novo.');
  }

  async function downloadVideo(video) {
    const v = await resolveVideo(video);
    const t = candidateTweets(video)[0] || {};
    await send({ type: 'twdl-download', url: v.url, filename: makeFilename(v.user || t.user, v.tweetId || t.id, v.index, v.index > 1 ? 2 : 1) });
  }

  // Vídeo que ocupa mais espaço na tela (usado pelo ícone da extensão).
  function mainVideo() {
    let best = null;
    let bestArea = 0;
    for (const v of document.querySelectorAll('video')) {
      const r = v.getBoundingClientRect();
      const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (w * h > bestArea) {
        bestArea = w * h;
        best = v;
      }
    }
    return best;
  }

  // ---------- Interface na página ----------

  function toast(text, isError) {
    let el = document.getElementById('twdl-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'twdl-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.className = 'twdl-show' + (isError ? ' twdl-error' : '');
    clearTimeout(el._twdlTimer);
    el._twdlTimer = setTimeout(() => el.classList.remove('twdl-show'), isError ? 6000 : 3000);
  }

  // ---------- Botões ----------
  // Ficam numa camada própria por cima da página (fora do player do X),
  // para o site não conseguir esconder nem cortar o botão.

  const buttons = new Map(); // vídeo -> botão
  let layer = null;

  function getLayer() {
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div');
      layer.id = 'twdl-layer';
      (document.body || document.documentElement).appendChild(layer);
    }
    return layer;
  }

  function makeButton(video) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'twdl-btn';
    btn.title = 'Baixar este vídeo';
    btn.hidden = true;
    btn.innerHTML = ICON + '<span>Baixar</span>';

    const stop = e => e.stopPropagation();
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(t =>
      btn.addEventListener(t, stop)
    );

    btn.addEventListener('click', async e => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;
      const label = btn.querySelector('span');
      btn.disabled = true;
      label.textContent = 'Baixando…';
      try {
        await downloadVideo(video);
        toast('Download iniciado ✓');
      } catch (err) {
        toast((err && err.message) || String(err), true);
      } finally {
        btn.disabled = false;
        label.textContent = 'Baixar';
      }
    });
    return btn;
  }

  // Janelas grandes abertas por cima (ex.: vídeo aberto em tela cheia sobre a timeline).
  function bigDialogs() {
    const out = [];
    const screenArea = innerWidth * innerHeight;
    for (const d of document.querySelectorAll('[role="dialog"]')) {
      const r = d.getBoundingClientRect();
      if (r.width * r.height > screenArea * 0.3) out.push(d);
    }
    return out;
  }

  function isShown(video, r, dialogs) {
    if (r.width < 120 || r.height < 80) return false; // miniaturas
    if (r.bottom < 60 || r.right < 60 || r.top > innerHeight - 60 || r.left > innerWidth - 60) return false; // fora da tela
    if (dialogs.some(d => !d.contains(video))) return false; // coberto por outra janela
    const cs = getComputedStyle(video);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) !== 0;
  }

  function update() {
    const dialogs = bigDialogs();
    for (const [video, btn] of buttons) {
      if (!video.isConnected) {
        btn.remove();
        buttons.delete(video);
        continue;
      }
      const r = video.getBoundingClientRect();
      if (!isShown(video, r, dialogs)) {
        btn.hidden = true;
        continue;
      }
      // Canto superior esquerdo da parte visível do vídeo (abaixo da barra do topo do X).
      const top = Math.max(r.top, 56) + 10;
      const left = Math.max(r.left, 0) + 10;
      if (top > r.bottom - 40) {
        btn.hidden = true;
        continue;
      }
      btn.style.transform = 'translate(' + Math.round(left) + 'px, ' + Math.round(top) + 'px)';
      btn.hidden = false;
    }
  }

  function scan() {
    scanTimer = null;
    for (const video of document.querySelectorAll('video')) {
      if (!buttons.has(video)) {
        const btn = makeButton(video);
        getLayer().appendChild(btn);
        buttons.set(video, btn);
      }
    }
    update();
  }

  let scanTimer = null;
  let framePending = false;
  function scheduleUpdate() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      update();
    });
  }

  new MutationObserver(() => {
    if (!scanTimer) scanTimer = setTimeout(scan, 250);
  }).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('scroll', scheduleUpdate, { capture: true, passive: true });
  addEventListener('resize', scheduleUpdate, { passive: true });
  setInterval(update, 500);
  scan();

  // ---------- Pedidos vindos do ícone da extensão ----------

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;
    if (msg.type === 'twdl-ping') {
      sendResponse({ ok: true, videos: document.querySelectorAll('video').length });
      return;
    }
    if (msg.type !== 'twdl-current') return;
    const video = mainVideo();
    if (!video) {
      sendResponse({ ok: false, error: 'Nenhum vídeo visível nesta aba.' });
      return;
    }
    downloadVideo(video)
      .then(() => sendResponse({ ok: true, count: 1 }))
      .catch(err => sendResponse({ ok: false, error: (err && err.message) || String(err) }));
    return true;
  });
})();
