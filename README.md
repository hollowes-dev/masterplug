# Master Plug

App para Mac que busca plugins e insere no canal selecionado do Logic Pro.

- **Instalador:** `downloads/Master-Plug.dmg`
- **Atualização:** o app lê `latest.json` e baixa `master-plug-VERSAO.json.gz` da raiz. O repositório precisa ser público.
- **Nova versão:** mude `version` em `package.json` e rode `node release.js . "nota 1\nnota 2"`.
- **Testes:** `node test/run.js` (Logic simulado).
