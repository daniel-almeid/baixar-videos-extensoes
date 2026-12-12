// Busca os dados do tweet e salva o vídeo em Downloads/Twitter.
importScripts('lib.js');

async function lookup(id) {
  if (!/^\d{5,25}$/.test(String(id))) throw new Error('Link de tweet inválido.');
  const url = 'https://cdn.syndication.twimg.com/tweet-result?id=' + id + '&token=' + TWDL.syndicationToken(id) + '&lang=pt';
  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error('Sem conexão com o Twitter.');
  }
  if (res.status === 404) throw new Error('Tweet não encontrado (apagado, privado ou restrito).');
  if (res.status === 429) throw new Error('O Twitter limitou as consultas. Espere alguns minutos.');
  if (!res.ok) throw new Error('O Twitter respondeu com erro (' + res.status + ').');
  let data = null;
  try { data = await res.json(); } catch (e) { /* vazio */ }
  if (!data || data.__typename === 'TweetTombstone') throw new Error('Este tweet não pode ser lido (restrito ou com aviso de conteúdo).');
  return TWDL.videosFromSyndication(data);
}

function download(url, filename) {
  if (!TWDL.isAllowedVideoUrl(url)) return Promise.reject(new Error('Endereço de vídeo inválido.'));
  return chrome.downloads
    .download({ url, filename, conflictAction: 'uniquify', saveAs: false })
    .catch(err => { throw new Error('O Chrome recusou o download: ' + ((err && err.message) || err)); });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || sender.id !== chrome.runtime.id) return;

  if (msg.type === 'twdl-lookup') {
    lookup(msg.id)
      .then(videos => sendResponse({ ok: true, videos }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.type === 'twdl-download') {
    download(msg.url, msg.filename)
      .then(id => sendResponse({ ok: true, id }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  // Link colado no ícone: baixa os vídeos do tweet (ou só o /video/N indicado).
  if (msg.type === 'twdl-from-link') {
    (async () => {
      const t = TWDL.parseTweet(msg.url);
      if (!t) throw new Error('Link não reconhecido. Use o link do tweet (x.com/.../status/...).');
      const all = await lookup(t.id);
      let videos = all.filter(v => v.tweetId === t.id);
      if (!videos.length) videos = all; // vídeo pode estar no tweet citado
      if (!videos.length) throw new Error('Este tweet não tem vídeo.');
      if (t.index) {
        const one = videos.find(v => v.index === t.index);
        if (one) videos = [one];
      }
      for (const v of videos) await download(v.url, TWDL.makeFilename(v.user || t.user, v.tweetId, v.index, videos.length));
      return videos.length;
    })()
      .then(count => sendResponse({ ok: true, count }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});
