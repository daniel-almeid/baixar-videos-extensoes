# Como contribuir

Instagram e X mudam o site com frequência. Quando algo quebrar, um ajuste pequeno costuma resolver.

## Ambiente

Precisa de [Node.js](https://nodejs.org/) 20 ou mais novo.

```bash
npm install
npm run check        # lint + validação dos manifests + testes unitários
npx playwright install chromium
npm run test:e2e     # carrega as extensões num Chromium real
npm run build        # gera os .zip em dist/
```

## Testar no navegador

1. Abra `chrome://extensions` (ou `edge://extensions`) e ligue o **Modo do desenvolvedor**.
2. **Carregar sem compactação** → escolha `extensions/instagram` ou `extensions/twitter` direto do repositório.
3. Depois de editar um arquivo, clique no ícone de recarregar da extensão e recarregue a aba do site.

Erros do service worker aparecem em `chrome://extensions` → **Erros**; erros do botão na página, no console da aba (F12).

## Onde mexer

| Problema | Arquivo |
| --- | --- |
| Botão não aparece / aparece no lugar errado | `content.js` (funções `isShown` e `update`) |
| Link não reconhecido | `lib.js` (`parseTarget` / `parseTweet`) — adicione um teste em `tests/unit/` |
| Vídeo errado ou em baixa qualidade | `lib.js` (`bestVideoUrl` / `bestMp4`) |
| Download recusado | `lib.js` (`isAllowedVideoUrl`) e `host_permissions` do `manifest.json` |

## Antes de abrir o Pull Request

- Rode `npm run check`.
- Suba a `version` no `manifest.json` da extensão alterada e registre no `CHANGELOG.md`.
- Para publicar uma versão: em **Releases → Draft a new release**, crie a tag `vX.Y.Z` e publique. O GitHub Actions anexa os `.zip` automaticamente.
