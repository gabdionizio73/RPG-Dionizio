# Crônicas de Arton

Mesa virtual de RPG de Gabriel Dionizio.

**Site para jogar:** https://gabdionizio73.github.io/RPG-Dionizio/

O GitHub Pages publica a interface. Contas, campanhas e fichas ficam no servidor online configurado em `config.js`, com banco de dados persistente. O mestre não precisa manter o navegador aberto para os jogadores editarem suas fichas.

## Como usar

1. Abra o site, crie uma conta com email e senha e crie uma campanha.
2. Na campanha, escolha **Convidar jogador** e envie o link gerado.
3. O jogador abre o link, entra ou cria a própria conta e salva sua ficha.
4. Aguarde **Salvo na web** após cada alteração.

Para levar uma campanha da versão antiga, exporte o backup JSON nela e use **Importar campanha** na nova campanha.

## Publicação

Em **Settings → Pages**, selecione **Deploy from a branch → main → / (root)**. O site não precisa de build. `config.js` informa o endereço da API; a API aceita requisições do domínio `https://gabdionizio73.github.io` e usa autenticação por sessão.

O GitHub Pages sozinho não oferece banco de dados ou servidor para gravar campanhas. A API e o banco continuam publicados no Sites. O endereço do Sites aparece no tráfego de rede do navegador, mas os jogadores usam o link `github.io`.
