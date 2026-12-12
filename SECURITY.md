# Segurança e privacidade

## O que as extensões fazem com seus dados

- **Não coletam nada.** Não há servidor próprio, analytics nem telemetria.
- A extensão do Instagram consulta a API do próprio `instagram.com` usando o login que já existe na aba.
- A extensão do X lê as respostas que o próprio site já recebeu e, para links colados, a API pública de incorporação `cdn.syndication.twimg.com`.
- Downloads só são aceitos de servidores oficiais (`cdninstagram.com`, `fbcdn.net`, `video.twimg.com`), com HTTPS. Qualquer outro endereço é recusado pelo service worker.
- Permissões pedidas: `downloads` e acesso apenas aos domínios listados no `manifest.json`.

## Reportar uma vulnerabilidade

Abra uma *issue* sem detalhes que permitam explorar a falha e peça um contato privado, ou use a aba **Security → Report a vulnerability** do repositório.
