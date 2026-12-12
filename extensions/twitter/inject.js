// Roda no contexto da própria página do X: lê as respostas que o site já recebe
// e anota o endereço MP4 de cada vídeo (funciona até para vídeos que só aparecem logado).
(() => {
  'use strict';
  if (window.__twdlHooked) return;
  window.__twdlHooked = true;

  function keyOf(url) {
    const m = String(url || '').match(/pbs\.twimg\.com\/(?:amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb|media)\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : null;
  }

  function collect(node, out, depth, ctx) {
    if (!node || typeof node !== 'object' || depth > 60) return;
    if (Array.isArray(node)) {
      for (const x of node) collect(x, out, depth + 1, ctx);
      return;
    }
    // Objeto de tweet: guarda id e @ para nomear o arquivo.
    if (node.legacy && node.rest_id && (node.legacy.extended_entities || node.legacy.entities)) {
      const u = node.core && node.core.user_results && node.core.user_results.result;
      const sn = u && ((u.core && u.core.screen_name) || (u.legacy && u.legacy.screen_name));
      ctx = { id: node.rest_id, user: sn || null };
    }
    if (node.video_info && Array.isArray(node.video_info.variants) && node.media_url_https) {
      let best = null;
      for (const v of node.video_info.variants) {
        if (v && v.url && v.content_type === 'video/mp4' && (!best || (v.bitrate || 0) > best.bitrate)) best = { url: v.url, bitrate: v.bitrate || 0 };
      }
      const key = keyOf(node.media_url_https);
      if (best && key) out.push({ key, url: best.url, user: ctx && ctx.user, tweetId: ctx && ctx.id });
      return;
    }
    for (const k in node) {
      const v = node[k];
      if (v && typeof v === 'object') collect(v, out, depth + 1, ctx);
    }
  }

  function handle(text) {
    if (typeof text !== 'string' || text.indexOf('video_info') < 0) return;
    try {
      const out = [];
      collect(JSON.parse(text), out, 0, null);
      if (out.length) window.postMessage({ source: 'twdl-page', items: out }, location.origin);
    } catch (e) { /* resposta não é JSON */ }
  }

  const isApi = url => /\/(i\/api|graphql)\//.test(String(url || ''));

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__twdlUrl = url;
    return origOpen.apply(this, arguments);
  };
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    if (isApi(this.__twdlUrl)) {
      this.addEventListener('load', () => {
        try {
          if (this.responseType === '' || this.responseType === 'text') handle(this.responseText);
          else if (this.responseType === 'json') handle(JSON.stringify(this.response));
        } catch (e) { /* ignora */ }
      });
    }
    return origSend.apply(this, arguments);
  };

  const origFetch = window.fetch;
  window.fetch = function (input) {
    const p = origFetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : input && input.url;
      if (isApi(url)) p.then(r => r.clone().text()).then(handle).catch(() => {});
    } catch (e) { /* ignora */ }
    return p;
  };
})();
