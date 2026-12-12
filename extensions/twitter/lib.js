// Funções que não mexem na página: usadas pelo content.js, background.js e popup.js.
(function (root) {
  'use strict';

  // ID do tweet a partir de um link (x.com/usuario/status/123..., twitter.com/..., /i/status/...).
  function parseTweet(urlOrPath) {
    let u;
    try {
      u = new URL(String(urlOrPath).trim(), 'https://x.com');
    } catch (e) {
      return null;
    }
    if (!/(^|\.)(x\.com|twitter\.com)$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/(?:([A-Za-z0-9_]+)\/status(?:es)?|i\/(?:web\/)?status)\/(\d+)(?:\/(?:video|photo)\/(\d+))?/);
    if (!m) return null;
    return { user: m[1] && m[1] !== 'i' ? m[1] : null, id: m[2], index: m[3] ? parseInt(m[3], 10) : null };
  }

  // Chave da mídia a partir da capa do vídeo (o player do X mostra o vídeo como "blob:", mas a capa traz o ID).
  // Ex.: pbs.twimg.com/amplify_video_thumb/2131.../img/abc.jpg  -> "2131..."
  //      pbs.twimg.com/tweet_video_thumb/GdX1abc.jpg           -> "GdX1abc" (GIF)
  function mediaKey(url) {
    if (!url) return null;
    const m = String(url).match(/pbs\.twimg\.com\/(?:amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb|media)\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : null;
  }

  // Token exigido pela API pública de incorporação de tweets.
  function syndicationToken(id) {
    return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
  }

  // Maior qualidade em MP4.
  function bestMp4(variants) {
    let best = null;
    for (const v of variants || []) {
      if (!v || !v.url || v.content_type !== 'video/mp4') continue;
      const rate = v.bitrate || 0;
      if (!best || rate > best.rate) best = { url: v.url, rate };
    }
    return best ? best.url : null;
  }

  // Lista os vídeos de um objeto de mídia do X (formato da API do site ou da incorporação).
  function videosFromMedia(list, user, tweetId) {
    const out = [];
    let n = 0;
    for (const m of list || []) {
      n++;
      if (!m || !m.video_info) continue;
      const url = bestMp4(m.video_info.variants);
      if (!url) continue;
      out.push({ key: mediaKey(m.media_url_https), url, user: user || null, tweetId, index: n, gif: m.type === 'animated_gif' });
    }
    return out;
  }

  // Vídeos de uma resposta da API de incorporação (inclui tweet citado).
  function videosFromSyndication(json) {
    if (!json) return [];
    const own = videosFromMedia(json.mediaDetails, json.user && json.user.screen_name, json.id_str);
    const q = json.quoted_tweet;
    const quoted = q ? videosFromMedia(q.mediaDetails, q.user && q.user.screen_name, q.id_str) : [];
    return own.concat(quoted);
  }

  function makeFilename(user, tweetId, index, total) {
    const clean = s => String(s || '').replace(/[^A-Za-z0-9._-]/g, '_').replace(/^[._]+/, '').slice(0, 80) || 'video';
    return 'Twitter/' + clean(user || 'twitter') + '_' + clean(tweetId || Date.now()) + (total > 1 && index ? '_' + index : '') + '.mp4';
  }

  // Só deixa baixar dos servidores de vídeo do X.
  function isAllowedVideoUrl(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && /(^|\.)(video\.twimg\.com)$/.test(u.hostname);
    } catch (e) {
      return false;
    }
  }

  root.TWDL = { parseTweet, mediaKey, syndicationToken, bestMp4, videosFromMedia, videosFromSyndication, makeFilename, isAllowedVideoUrl };
})(globalThis);
