# Crônicas de Arton

Mesa virtual de RPG criada por Gabriel Dionizio. A ficha segue a estrutura de **Tormenta RPG clássico** mostrada na referência enviada. A interface e os cenários ilustrativos são originais; o mapa clássico de Arton está em `assets/maps/arton-classico.jpeg`. As fichas oficiais dos livros não foram copiadas.

## Publicar no GitHub Pages

Envie todos os arquivos desta pasta, inclusive `assets/maps`, para a raiz de um repositório. Em **Settings → Pages**, escolha **Deploy from a branch → main → / (root)**. Abra o endereço `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/` depois que a publicação terminar.

O site não precisa de build. A sessão ao vivo usa [PeerJS 1.5.5](https://peerjs.com/client/getting-started), carregado pelo CDN no `index.html`, e a sinalização gratuita do PeerJS Cloud. É necessária conexão com a internet; algumas redes podem bloquear WebRTC.

## Começar uma sessão

1. O mestre abre o endereço publicado e escolhe **Criar minha campanha**. Se já houver campanha salva naquele navegador, ela abre automaticamente.
2. O mestre abre **Convidar jogador** e espera aparecer **Mesa online**. Mantenha essa aba aberta durante a sessão.
3. Envie **o link completo**, com `?convite=...`, aos jogadores. Também é possível enviar só o código; eles podem digitá-lo na tela inicial.
4. Cada jogador entra como **jogador**, cria seu nome de usuário e senha na primeira visita e usa os mesmos dados nas próximas sessões. A senha deve ter pelo menos seis caracteres.
5. Cada jogador cria as próprias fichas. O mestre pode ver todas e também vincular uma ficha existente a um usuário no campo **Ficha do jogador**.

As fichas de outros jogadores, criaturas e anotações do mestre não são enviadas ao navegador do jogador. Os tokens no mapa mostram o nome e retrato do personagem para todos na cena. As senhas são guardadas apenas no navegador do mestre, como hash com sal PBKDF2; não reutilize uma senha importante aqui.

## Recursos

- Fichas editáveis com imagem do personagem, usada também no token, e cálculos de atributos, CA e resistências.
- Inventário, armas com dano e bônus de ataque, talentos, escolhas por nível e dinheiro em tibares. Cada jogador edita esses dados apenas nas próprias fichas.
- Magias cadastradas pelo jogador ou mestre na ficha, com círculo, custo em PM e efeito resumido. Após salvar, **Utilizar** desconta os PM e registra a ação. O mestre valida o gasto de jogadores conectados. Os efeitos e custos são preenchidos pelo grupo conforme a edição do livro usada na mesa.
- Rolagens com personagem, tipo de teste, dado, bônus e total no Registro. Ataques usam o bônus informado na arma; danos aceitam expressões como `1d8+2`.
- Painel do mestre com criaturas próprias, filtro por ND, retratos e colocação de criaturas no mapa.
- Ideias de encontros inspiradas em tipos de criaturas do [Bestiário de Arton clássico](https://jamboeditora.com.br/produto/bestiario-de-arton-digital/). Os ND são **sugestões de cena**, não números oficiais; confira o livro usado pelo grupo.
- A Biblioteca de mapas é exclusiva do mestre. O mapa clássico de Arton usa o JPEG enviado para este projeto; os demais cenários incluídos são ilustrativos.
- Floresta, cavernas, taverna, ruínas, masmorra, costa e porto usam mapas ilustrados locais vistos de cima, com terreno, trilhas e objetos para a mesa.
- A mesa mantém os painéis de grupo, rolagem e anotações na lateral em telas grandes, e pode ser ampliada para preencher a tela. Os controles de zoom e direção têm botões acessíveis por toque; o mestre define o enquadramento dos jogadores.
- No celular, a navegação, as fichas, as magias, a biblioteca e os controles de backup se reorganizam em uma coluna. Os emojis usados nos nomes e controles foram mantidos.
- O mestre pode abrir **Biblioteca de mapas → Criar mapa**, escolher um cenário, gerar uma variação, pintar árvores, pedras, caminhos, água, paredes ou barris e salvar o resultado na mesa. **Exportar PNG** baixa a imagem para compartilhar ou publicar em outro serviço. **Enviar mapa** aceita PNG, JPEG e WebP do próprio dispositivo.
- O mestre pode arrastar o mapa, usar a roda do mouse, os botões de zoom e as setas de direção. O mapa de Arton não tem limite fixo de ampliação; os demais cenários chegam a 400%. O zoom e o enquadramento do mestre são enviados aos jogadores conectados, inclusive enquanto ele usa a roda do mouse.
- Mestre e jogadores podem medir linha, cone de 90° e raio no mapa. A grade mostra 80 quadrados na largura do mapa; cada quadrado vale 1,5 m. A distância é arredondada para cima ao quadrado completo. A linha tem 1,5 m de largura.
- O mestre pode grifar o mapa e desfazer ou limpar os grifos. Os jogadores podem apontar um local com 👆; o dedo fica visível para todos até ser apagado com o botão direito no mapa ou pelo botão do dedo. Ao clicar em um token, o mestre pode abrir a ficha ou remover somente o marcador do mapa.
- As anotações da sessão aparecem ao vivo para todos. Cada jogador cria, edita e exclui suas próprias anotações; o mestre pode editar todas e mantém notas privadas separadas.
- O mestre pode marcar uma ficha como morta e é o único que pode excluir fichas ou mapas da biblioteca. Mapas padrão excluídos podem ser restaurados.
- Na **Biblioteca de mapas**, o mestre pode usar **Trocar mapa de Arton** para carregar uma imagem própria. O arquivo é reduzido e salvo com a campanha no navegador do mestre. Quando a cena está revelada, ele é enviado aos jogadores conectados.
- Rolagem de dados, marcadores móveis, notas do mestre e backup da campanha em JSON.

## Limites desta versão

O GitHub Pages hospeda a interface estática; **o navegador do mestre hospeda a sessão**. Se ele fechar a aba, os jogadores perdem a conexão até a mesa ser reaberta. As contas, senhas e fichas ficam no armazenamento local do mestre; faça backups em JSON. Esta implementação não substitui um backend com autenticação e banco de dados para uso público ou permanente. O fluxo entre computadores foi implementado, mas não pôde ser testado com duas máquinas reais neste ambiente.

O criador mantém um mapa personalizado ativo por campanha. Gerar uma nova variação troca os detalhes gerados sobre o cenário escolhido; trocar de cenário reinicia as pinceladas. As imagens e o mapa criado ocupam armazenamento do navegador, então exporte um backup da campanha e o PNG antes de substituir a cena. A publicação do PNG em outro serviço é feita com o arquivo baixado; o site não envia imagens diretamente a um serviço externo.

Para salvar ou exportar as imagens do criador, abra o site pelo endereço publicado ou por um servidor local. Abrir `index.html` diretamente como arquivo (`file://`) pode impedir o navegador de exportar o canvas.

Um arquivo `.txt` pode servir para importar ou exportar dados, mas não como banco privado de usuários no GitHub Pages: os arquivos publicados são estáticos e acessíveis a quem recebe o endereço, e o navegador não pode gravar neles como um servidor. Por isso, **não publique nomes de usuário e senhas em TXT**. Para sessões persistentes sem depender da aba do mestre, a próxima etapa é um pequeno servidor com banco de dados e autenticação.

O mapa clássico padrão usa o arquivo original enviado para este projeto, sem redução de resolução no site. Para publicar a arte no repositório, confira antes as permissões de uso.

## Referências

- [Ficha editável de Tormenta RPG da Jambô](https://jamboeditora.com.br/wp-content/uploads/2018/05/trpg-ficha_editavel.pdf)
- [Biblioteca Élfica indicada pelo usuário](https://jeffrey-douglas.github.io/Tormenta/html/download.html)
- [Bestiário de Arton clássico da Jambô](https://jamboeditora.com.br/produto/bestiario-de-arton-digital/)
