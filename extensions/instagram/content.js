// Roda dentro do instagram.com: põe o botão "Baixar" nos vídeos e busca o arquivo original.
(() => {
  'use strict';

  const { parseTarget, videoEntries, pickByDuration, makeFilename, bestVideoUrl } = globalThis.IGDL;
  const APP_ID = '936619743392459'; // ID público do site do Instagram, exigido pela API
  const RELOAD_MSG = 'Recarregue a página do Instagram (F5 ou Cmd+R) e tente de novo.';
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 19h14"/></svg>';

  const isStories = () => location.pathname.startsWith('/stories/');

  // ---------- API do Instagram (usa o login desta aba) ----------

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function api(path) {
    const headers = { 'X-IG-App-ID': APP_ID, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' };
    const csrf = getCookie('csrftoken');
    if (csrf) headers['X-CSRFToken'] = csrf;
    try {
      const claim = sessionStorage.getItem('www-claim-v2');
      if (claim) headers['X-IG-WWW-Claim'] = claim;
    } catch (e) { /* sem acesso ao sessionStorage */ }

    let res;
    try {
      res = await fetch(location.origin + path, { credentials: 'include', headers });
    } catch (e) {
      throw new Error('Sem conexão com o Instagram.');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* resposta não é JSON */ }

    if (res.status === 401 || res.status === 403 || (data && data.require_login)) {
      throw new Error('Faça login no Instagram neste Chrome e tente de novo.');
    }
    if (res.status === 429) throw new Error('O Instagram limitou as consultas. Espere alguns minutos.');
    if (res.status === 404) throw new Error('Post não encontrado (apagado, privado ou expirado).');
    if (!res.ok || !data) throw new Error('O Instagram respondeu com erro (' + res.status + ').');
    if (data.status === 'fail') throw new Error(data.message || 'O Instagram recusou a consulta.');
    return data;
  }

  // Descobre o(s) arquivo(s) de vídeo para um post/reel/story.
  async function resolveFiles(target, videoEl) {
    if (target.kind === 'highlight') {
      const data = await api('/api/v1/feed/reels_media/?reel_ids=highlight:' + target.id);
      const reel = (data.reels && data.reels['highlight:' + target.id]) || (data.reels_media && data.reels_media[0]);
      const entries = ((reel && reel.items) || [])
        .map(it => ({ url: bestVideoUrl(it), duration: it.video_duration, user: it.user && it.user.username, code: it.pk }))
        .filter(e => e.url);
      if (!entries.length) throw new Error('Este destaque não tem vídeo.');
      const one = entries.length === 1 ? entries[0] : pickByDuration(entries, videoEl && videoEl.duration);
      if (!one) throw new Error('Não identifiquei qual vídeo do destaque está aberto. Deixe o vídeo tocar e tente de novo.');
      const owner = one.user || (reel && reel.user && reel.user.username) || 'destaque';
      return [{ url: one.url, filename: makeFilename(owner, one.code, 0) }];
    }

    const data = await api('/api/v1/media/' + target.pk + '/info/');
    const item = data.items && data.items[0];
    if (!item) throw new Error('Post não encontrado.');
    const user = (item.user && item.user.username) || 'instagram';
    const code = item.code || target.code;

    let entries = videoEntries(item);
    if (!entries.length) throw new Error('Este post não tem vídeo (só foto).');
    if (entries.length > 1) {
      // Carrossel: tenta baixar só o vídeo que está na tela; se não der, baixa todos.
      const byDuration = videoEl ? pickByDuration(entries, videoEl.duration) : null;
      const byIndex = !videoEl && target.imgIndex ? entries.find(e => e.index === target.imgIndex) : null;
      const one = byDuration || byIndex;
      if (one) entries = [one];
    }
    return entries.map(e => ({ url: e.url, filename: makeFilename(user, code, e.index) }));
  }

  // ---------- Download ----------

  function requestDownload(file) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({ type: 'igdl-download', url: file.url, filename: file.filename }, resp => {
          if (chrome.runtime.lastError) return reject(new Error(RELOAD_MSG));
          if (!resp || !resp.ok) return reject(new Error((resp && resp.error) || 'O download falhou.'));
          resolve();
        });
      } catch (e) {
        reject(new Error(RELOAD_MSG)); // extensão foi atualizada com a aba aberta
      }
    });
  }

  async function downloadFiles(files) {
    for (const f of files) await requestDownload(f);
    return files.length;
  }

  // Plano B: se a API falhar, tenta o arquivo que o próprio player está tocando.
  function directSrc(videoEl) {
    const src = videoEl && (videoEl.currentSrc || videoEl.src);
    return src && /^https:/.test(src) ? src : null;
  }

  async function downloadFor(target, videoEl) {
    try {
      if (!target) throw new Error('Não achei o link deste vídeo. Abra o post (clique na data) e tente de novo.');
      return await downloadFiles(await resolveFiles(target, videoEl));
    } catch (err) {
      const src = directSrc(videoEl);
      if (src) {
        try {
          return await downloadFiles([{ url: src, filename: makeFilename('instagram', 'video_' + Date.now(), 0) }]);
        } catch (e) { /* mostra o erro original */ }
      }
      throw err;
    }
  }

  // ---------- Qual post é este vídeo? ----------

  function findTarget(video) {
    if (isStories()) return parseTarget(location.href);

    const link = video.closest('a[href]');
    let t = link && parseTarget(link.getAttribute('href'));
    if (t) return t;

    const article = video.closest('article');
    if (article) {
      for (const a of article.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')) {
        t = parseTarget(a.getAttribute('href'));
        if (t) return t;
      }
    }
    return parseTarget(location.href);
  }

  // Vídeo que ocupa mais espaço na tela (usado pelo botão do ícone da extensão).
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
    let el = document.getElementById('igdl-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'igdl-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.className = 'igdl-show' + (isError ? ' igdl-error' : '');
    clearTimeout(el._igdlTimer);
    el._igdlTimer = setTimeout(() => el.classList.remove('igdl-show'), isError ? 6000 : 3000);
  }

  // ---------- Botões ----------
  // Ficam numa camada própria por cima da página (fora do player do Instagram),
  // para o site não conseguir esconder nem cortar o botão.

  const buttons = new Map(); // vídeo -> botão
  let layer = null;

  function getLayer() {
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div');
      layer.id = 'igdl-layer';
      (document.body || document.documentElement).appendChild(layer);
    }
    return layer;
  }

  function makeButton(video) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'igdl-btn';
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
        const n = await downloadFor(findTarget(video), video);
        toast(n > 1 ? n + ' vídeos do carrossel baixando ✓' : 'Download iniciado ✓');
      } catch (err) {
        toast((err && err.message) || String(err), true);
      } finally {
        btn.disabled = false;
        label.textContent = 'Baixar';
      }
    });
    return btn;
  }

  // Janelas grandes abertas por cima (ex.: post aberto sobre o feed).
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
    if (r.width < 140 || r.height < 100) return false; // miniaturas
    if (r.bottom < 60 || r.right < 60 || r.top > innerHeight - 60 || r.left > innerWidth - 60) return false; // fora da tela
    if (dialogs.some(d => !d.contains(video))) return false; // coberto por outra janela
    const cs = getComputedStyle(video);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) !== 0;
  }

  function update() {
    const dialogs = bigDialogs();
    const story = isStories();
    const main = story ? mainVideo() : null;
    for (const [video, btn] of buttons) {
      if (!video.isConnected) {
        btn.remove();
        buttons.delete(video);
        continue;
      }
      const r = video.getBoundingClientRect();
      const show = isShown(video, r, dialogs) && (!story || video === main);
      if (!show) {
        btn.hidden = true;
        continue;
      }
      // Canto superior esquerdo da parte visível do vídeo (nos Stories, abaixo do nome do perfil).
      const top = Math.max(r.top, 0) + (story ? 72 : 12);
      const left = Math.max(r.left, 0) + 12;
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
  setInterval(update, 500); // acompanha carrosséis e Reels que mudam sem rolar a página
  scan();

  // ---------- Pedidos vindos do ícone da extensão ----------

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;

    if (msg.type === 'igdl-ping') {
      sendResponse({ ok: true, videos: document.querySelectorAll('video').length });
      return;
    }

    if (msg.type !== 'igdl-from-url') return;
    const target = parseTarget(msg.url);
    if (!target && !msg.currentPage) {
      sendResponse({
        ok: false,
        error: 'Link não reconhecido. Use link de post, Reel ou Story. Links "/share/" precisam ser abertos antes.'
      });
      return;
    }
    downloadFor(target, msg.currentPage ? mainVideo() : null)
      .then(count => sendResponse({ ok: true, count }))
      .catch(err => sendResponse({ ok: false, error: (err && err.message) || String(err) }));
    return true;
  });
})();
