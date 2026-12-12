// Recebe o pedido da página e salva o vídeo em Downloads/Instagram.
importScripts('lib.js');

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'igdl-download') return;
  if (sender.id !== chrome.runtime.id) return;

  if (!IGDL.isAllowedVideoUrl(msg.url)) {
    sendResponse({ ok: false, error: 'Endereço de vídeo inválido.' });
    return;
  }

  chrome.downloads
    .download({ url: msg.url, filename: msg.filename, conflictAction: 'uniquify', saveAs: false })
    .then(id => sendResponse({ ok: true, id }))
    .catch(err => sendResponse({ ok: false, error: 'O Chrome recusou o download: ' + ((err && err.message) || err) }));
  return true;
});
