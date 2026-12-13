<div align="center">

<img src="extensions/instagram/icons/icon128.png" width="72" alt="">&nbsp;&nbsp;<img src="extensions/twitter/icons/icon128.png" width="72" alt="">

# Baixar Vídeos — Instagram e Twitter / X

Extensões para **Google Chrome** e **Microsoft Edge** que colocam um botão **⬇ Baixar** nos vídeos do Instagram e do X.
Funciona no **Windows**, **macOS** e **Linux**.

[![CI](https://github.com/daniel-almeid/baixar-videos-extensoes/actions/workflows/ci.yml/badge.svg)](https://github.com/daniel-almeid/baixar-videos-extensoes/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/daniel-almeid/baixar-videos-extensoes?label=download)](https://github.com/daniel-almeid/baixar-videos-extensoes/releases/latest)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)

<img src="docs/popup-instagram.png" width="300" alt="Janela da extensão do Instagram">&nbsp;&nbsp;&nbsp;<img src="docs/popup-twitter.png" width="300" alt="Janela da extensão do Twitter / X">

</div>

## Recursos

| | Instagram | Twitter / X |
| --- | --- | --- |
| Botão **Baixar** em cima do vídeo | ✅ posts, Reels, Stories e destaques | ✅ vídeos e GIFs, inclusive em tweets citados |
| Qualidade | Maior resolução disponível | Maior bitrate em MP4 |
| Carrossel / vários vídeos | Baixa o que está na tela (ou todos) | Baixa o vídeo clicado |
| Colar um link no ícone da extensão | ✅ (com o Instagram aberto e logado) | ✅ funciona até com o X fechado (tweets públicos) |
| Pasta de destino | `Downloads/Instagram` | `Downloads/Twitter` |

Sem servidores de terceiros, sem anúncios e sem coleta de dados — veja [SECURITY.md](SECURITY.md).

## Instalação

### 1. Baixe

Vá em **[Releases](https://github.com/daniel-almeid/baixar-videos-extensoes/releases/latest)** e baixe o `baixar-videos-completo-vX.Y.Z.zip` (ou clique em **Code → Download ZIP** nesta página). Extraia o `.zip`.

### 2. Rode o instalador

<table>
<tr><th>🪟 Windows</th><th>🍎 macOS / 🐧 Linux</th></tr>
<tr><td valign="top">

Clique duas vezes em **`Instalar-Windows.bat`**.

Ele copia as extensões para `%LOCALAPPDATA%\BaixarVideos`, abre o Chrome em `chrome://extensions` e já deixa o caminho da pasta copiado.

Usa o **Edge**? No PowerShell:
```powershell
.\scripts\windows\instalar.ps1 -Navegador edge
```

</td><td valign="top">

Clique duas vezes em **`Instalar-Mac.command`**
(ou no Terminal: `bash Instalar-Mac.command`).

Pasta de instalação:
- macOS: `~/Library/Application Support/BaixarVideos`
- Linux: `~/.local/share/BaixarVideos`

> Se o macOS bloquear o arquivo, clique com o botão direito → **Abrir**.

</td></tr>
</table>

> Depois de instalado, você pode apagar o `.zip` e a pasta extraída. **Não apague a pasta `BaixarVideos`**: o navegador lê as extensões direto dela.

### 3. Ative no navegador (uma vez só)

1. Em `chrome://extensions` (ou `edge://extensions`), ligue o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e escolha a pasta `BaixarVideos\instagram`.
3. Repita com a pasta `BaixarVideos\twitter`.
4. Recarregue as abas do Instagram e do X que já estavam abertas.
5. Opcional: no ícone de quebra-cabeça 🧩, fixe as duas extensões.

<details>
<summary><b>Instalação manual (sem instalador)</b></summary>

Siga o passo 3 escolhendo direto as pastas `extensions/instagram` e `extensions/twitter` do projeto extraído. Nesse caso, não mova nem apague a pasta do projeto depois.
</details>

## Como usar

- **Na página:** passe o mouse no vídeo e clique em **⬇ Baixar** (canto superior esquerdo). Aparece *"Download iniciado ✓"*.
- **Pelo ícone da extensão:** *Baixar o vídeo desta aba* ou cole um link de post, Reel, Story ou tweet.

## Atualizar

Baixe a versão nova, rode o instalador de novo e clique em **↻ Recarregar** na extensão em `chrome://extensions`. Depois recarregue as abas abertas.

## Problemas comuns

| Mensagem / sintoma | Solução |
| --- | --- |
| "Recarregue a página…" | Aperte F5 (Windows) ou Cmd+R (Mac) na aba. Sempre necessário depois de instalar ou atualizar. |
| "Faça login no Instagram…" | O navegador precisa estar logado no Instagram. |
| Tweet com aviso de conteúdo sensível | Só baixa pelo botão na página, com o X aberto e logado. Pelo link colado não funciona. |
| "O Instagram/Twitter limitou as consultas" | Espere alguns minutos. |
| Parou de funcionar de repente | O site provavelmente mudou. [Abra uma issue](https://github.com/daniel-almeid/baixar-videos-extensoes/issues/new/choose). |

## Como funciona

```
extensions/
├── instagram/   content.js → botão na página · lib.js → links e escolha do vídeo · background.js → download
└── twitter/     inject.js  → lê as respostas da API que o próprio X já recebeu (o player usa "blob:")
                 content.js → botão · lib.js → links/mídia · background.js → API de incorporação + download
```

- **Instagram:** converte o código do link (`/reel/ABC…`) no ID do post e consulta `/api/v1/media/<id>/info/` com o login da aba. Se a API falhar, usa o arquivo que o próprio player está tocando.
- **X:** o player toca o vídeo como `blob:`, então a extensão identifica a mídia pela capa (`pbs.twimg.com/…_thumb/<id>`) e procura o MP4 original nas respostas do site ou em `cdn.syndication.twimg.com`.
- O download sempre passa pelo service worker, que **só aceita** endereços HTTPS dos servidores oficiais de vídeo.

## Desenvolvimento

```bash
npm install
npm run check      # ESLint + validação dos manifests + 21 testes unitários
npm run test:e2e   # Playwright: carrega as extensões num Chromium real
npm run build      # gera dist/*.zip
```

O CI roda tudo isso a cada push, além de executar os instaladores em máquinas **Windows** e **macOS** reais. Detalhes em [CONTRIBUTING.md](CONTRIBUTING.md).

## Aviso legal

Projeto independente, sem vínculo com Meta, Instagram ou X Corp. Use para baixar conteúdo **seu** ou que você tenha permissão para salvar, respeitando os direitos autorais e os termos de uso de cada plataforma.

## Créditos

- **Erick Pereira** — autor original das extensões (versão para macOS).
- **Daniel Almeida Andrade** — versão multiplataforma (Windows, Edge e Linux), testes automatizados, CI e manutenção.
- - X: @erickin_p e @danieldevx

Licença [MIT](LICENSE).
