// Janelinha do ícone da extensão: baixa o vídeo da aba atual ou de um link colado.
const IG_URL = /^https:\/\/www\.instagram\.com\//;
const statusEl = document.getElementById('status');
const buttons = [document.getElementById('current'), document.getElementById('go')];
const input = document.getElementById('url');

function setStatus(text, kind) {
  statusEl.textContent = text;
  statusEl.className = kind || '';
}

function setBusy(busy) {
  buttons.forEach(b => (b.disabled = busy));
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

// Para links colados: usa a aba atual se for do Instagram, senão qualquer aba do Instagram aberta.
async function anyInstagramTab() {
  const tab = await activeTab();
  if (tab && IG_URL.test(tab.url || '')) return tab;
  const tabs = await chrome.tabs.query({ url: 'https://www.instagram.com/*' });
  return tabs[0] || null;
}

async function run(tab, url, currentPage) {
  setBusy(true);
  setStatus('Buscando o vídeo…', 'busy');
  try {
    let resp;
    try {
      resp = await chrome.tabs.sendMessage(tab.id, { type: 'igdl-from-url', url, currentPage });
    } catch (e) {
      throw new Error('Recarregue a aba do Instagram (F5 ou Cmd+R) e tente de novo.');
    }
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || 'Não deu certo.');
    setStatus(resp.count > 1 ? resp.count + ' vídeos baixando ✓' : 'Download iniciado ✓', 'ok');
  } catch (e) {
    setStatus(e.message, 'error');
  } finally {
    setBusy(false);
  }
}

document.getElementById('current').addEventListener('click', async () => {
  const tab = await activeTab();
  if (!tab || !IG_URL.test(tab.url || '')) {
    setStatus('Abra um post, Reel ou Story do Instagram nesta aba.', 'error');
    return;
  }
  run(tab, tab.url, true);
});

document.getElementById('form').addEventListener('submit', async e => {
  e.preventDefault();
  const url = input.value.trim();
  if (!/instagram\.com\//i.test(url)) {
    setStatus('Cole um link do instagram.com.', 'error');
    return;
  }
  const tab = await anyInstagramTab();
  if (!tab) {
    setStatus('Abra o instagram.com numa aba (logado) e tente de novo.', 'error');
    return;
  }
  run(tab, url, false);
});

input.focus();

// Ao abrir: avisa se a extensão já está funcionando na aba do Instagram.
(async () => {
  const tab = await activeTab();
  if (!tab || !IG_URL.test(tab.url || '')) return;
  try {
    const r = await chrome.tabs.sendMessage(tab.id, { type: 'igdl-ping' });
    if (r && r.ok) setStatus('Ativa nesta aba ✓', 'ok');
  } catch (e) {
    setStatus('Ainda não está ativa nesta aba: aperte F5 (ou Cmd+R) no Instagram.', 'error');
  }
})();
