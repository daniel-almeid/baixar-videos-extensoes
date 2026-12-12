# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). As versões seguem [SemVer](https://semver.org/lang/pt-BR/) e são independentes por extensão.

## 2026-12-12 — Instagram v1.1.1 · Twitter v1.0.1

### Adicionado
- Instalador para **Windows** (`Instalar-Windows.bat`), com suporte a Chrome e Microsoft Edge.
- Instalador para macOS e Linux (`Instalar-Mac.command` / `scripts/mac/instalar.sh`).
- Ícones nos tamanhos 16, 32 e 48 px (barra de ferramentas mais nítida).
- Testes unitários (Node test runner) e testes end-to-end com Playwright carregando as extensões num Chromium real.
- CI no GitHub Actions: lint, validação dos manifests, testes e execução dos instaladores em Windows e macOS.
- Release automático com os `.zip` das extensões ao criar uma tag `v*`.

### Alterado
- Mensagens de "recarregue a página" agora citam o atalho do Windows e do Mac (`F5 ou Cmd+R`).
- Twitter: links colados fazem uma única consulta à API de incorporação (antes repetia a consulta quando o vídeo estava no tweet citado).

## Instagram v1.1.0 · Twitter v1.0.0

- Versões originais criadas por Erick Pereira para macOS.
