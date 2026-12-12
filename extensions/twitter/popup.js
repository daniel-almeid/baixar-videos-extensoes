// Janelinha do ícone da extensão: baixa o vídeo da aba atual ou de um link colado.
const X_URL = /^https:\/\/(mobile\.)?(x|twitter)\.com\//;
const statusEl = document.getElementById('status');
const buttons = [document.getElementById('current'), document.getElementById('go')];
const input = document.getElementById('url');

function setStatus(text, kind) {
  statusEl.textContent = text;
  statusEl.className = kind || '';
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

async function run(job) {
  buttons.forEach(b => (b.disabled = true));
  setStatus('Buscando o vídeo…', 'busy');
  try {
    const resp = await job();
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || 'Não deu certo.');
    setStatus(resp.count > 1 ? resp.count + ' vídeos baixando ✓' : 'Download iniciado ✓', 'ok');
  } catch (e) {
    setStatus(e.message, 'error');
  } finally {
    buttons.forEach(b => (b.disabled = false));
  }
}

document.getElementById('current').addEventListener('click', async () => {
  const tab = await activeTab();
  if (!tab || !X_URL.test(tab.url || '')) {
    setStatus('Abra um tweet com vídeo nesta aba.', 'error');
    return;
  }
  run(async () => {
    try {
      return await chrome.tabs.sendMessage(tab.id, { type: 'twdl-current' });
    } catch (e) {
      // Página aberta antes de instalar a extensão: tenta pelo link da aba.
      if (/\/status\/\d+/.test(tab.url)) return chrome.runtime.sendMessage({ type: 'twdl-from-link', url: tab.url });
      throw new Error('Recarregue a aba do Twitter (F5 ou Cmd+R) e tente de novo.');
    }
  });
});

document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  const url = input.value.trim();
  if (!/(x|twitter)\.com\/.+\/status\/\d+/i.test(url)) {
    setStatus('Cole o link de um tweet (x.com/.../status/...).', 'error');
    return;
  }
  run(() => chrome.runtime.sendMessage({ type: 'twdl-from-link', url }));
});

input.focus();

// Ao abrir: avisa se a extensão já está funcionando na aba do X.
(async () => {
  const tab = await activeTab();
  if (!tab || !X_URL.test(tab.url || '')) return;
  try {
    const r = await chrome.tabs.sendMessage(tab.id, { type: 'twdl-ping' });
    if (r && r.ok) setStatus('Ativa nesta aba ✓', 'ok');
  } catch (e) {
    setStatus('Ainda não está ativa nesta aba: aperte F5 (ou Cmd+R) no Twitter.', 'error');
  }
})();
