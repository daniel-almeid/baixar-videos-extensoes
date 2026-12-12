// Funções que não mexem na página: usadas pelo content.js e pelo background.js.
(function (root) {
  'use strict';

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const NOT_CODES = new Set(['audio', 'explore', 'saved', 'tagged', 'liked_by']);

  // Posts de contas privadas têm 28 caracteres a mais no fim do código.
  function baseCode(code) {
    return code.length > 28 ? code.slice(0, code.length - 28) : code;
  }

  // Converte o código do link (ex.: /reel/DAbC123xyz/) no ID numérico do post.
  function shortcodeToPk(code) {
    let id = 0n;
    for (const ch of baseCode(code)) {
      const i = ALPHABET.indexOf(ch);
      if (i < 0) return null;
      id = id * 64n + BigInt(i);
    }
    return id > 0n ? id.toString() : null;
  }

  // Lê um link/caminho do Instagram e diz o que baixar.
  function parseTarget(urlOrPath) {
    let u;
    try {
      u = new URL(String(urlOrPath).trim(), 'https://www.instagram.com');
    } catch (e) {
      return null;
    }
    if (!/(^|\.)instagram\.com$/.test(u.hostname)) return null;
    const path = u.pathname;
    if (path.startsWith('/share/')) return null; // link de compartilhamento: o código não é o do post
    const imgIndex = parseInt(u.searchParams.get('img_index') || '', 10) || null;

    let m = path.match(/^\/stories\/highlights\/(\d+)/);
    if (m) return { kind: 'highlight', id: m[1] };

    m = path.match(/^\/stories\/[^/]+\/(\d+)/);
    if (m) return { kind: 'media', pk: m[1], code: m[1] };

    m = path.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    if (m && !NOT_CODES.has(m[1])) {
      const pk = shortcodeToPk(m[1]);
      if (pk) return { kind: 'media', pk, code: baseCode(m[1]), imgIndex };
    }
    return null;
  }

  // Maior resolução disponível do vídeo.
  function bestVideoUrl(item) {
    const list = (item && item.video_versions) || [];
    let best = null;
    for (const v of list) {
      if (!v || !v.url) continue;
      const area = (v.width || 0) * (v.height || 0);
      if (!best || area > best.area) best = { url: v.url, area };
    }
    return best ? best.url : null;
  }

  // Lista os vídeos de um post (1 vídeo, ou vários num carrossel).
  function videoEntries(item) {
    const out = [];
    if (item && Array.isArray(item.carousel_media) && item.carousel_media.length) {
      item.carousel_media.forEach((c, i) => {
        const url = bestVideoUrl(c);
        if (url) out.push({ url, duration: c.video_duration, index: i + 1 });
      });
    } else if (item) {
      const url = bestVideoUrl(item);
      if (url) out.push({ url, duration: item.video_duration, index: 0 });
    }
    return out;
  }

  // Com vários vídeos, acha o que está tocando pela duração (só se houver um único candidato).
  function pickByDuration(entries, duration, tolerance) {
    if (!entries || entries.length < 2) return null;
    if (!(duration > 0) || !isFinite(duration)) return null;
    const tol = tolerance || 0.75;
    const close = entries.filter(e => typeof e.duration === 'number' && Math.abs(e.duration - duration) <= tol);
    return close.length === 1 ? close[0] : null;
  }

  function makeFilename(user, code, index) {
    const clean = s => String(s || '').replace(/[^A-Za-z0-9._-]/g, '_').replace(/^[._]+/, '').slice(0, 80) || 'video';
    return 'Instagram/' + clean(user) + '_' + clean(code) + (index ? '_' + index : '') + '.mp4';
  }

  // Só deixa baixar de servidores do Instagram/Meta.
  function isAllowedVideoUrl(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && /(^|\.)(cdninstagram\.com|fbcdn\.net|instagram\.com)$/.test(u.hostname);
    } catch (e) {
      return false;
    }
  }

  root.IGDL = { shortcodeToPk, parseTarget, bestVideoUrl, videoEntries, pickByDuration, makeFilename, isAllowedVideoUrl };
})(globalThis);
