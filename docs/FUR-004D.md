# FUR-004D — Runtime e integração

## Distribuição

Node.js 22: execute npm test e npm run build na raiz. O build concatena os módulos na ordem de dependências e gera dist/furo-runtime.js para uso como script clássico em navegador. Não é pacote npm publicado, nem ESM. O arquivo inclui o runtime legado e exportadores auxiliares por dependência atual; não inclui o editor. GitHub Actions executa testes e build e publica o artefato quando a execução é bem-sucedida.

## Integração

```html
<script src="furo-runtime.js"></script>
<canvas id="cutscene"></canvas>
```

```js
const cutscene = new Furo.FilmepageHost.Cutscene(canvas, {
  suspend: () => game.disableControls(),
  restore: () => game.enableControls(),
  onFinish: ({reason, error}) => game.cutsceneFinished(reason, error)
});
await cutscene.prepare(file); // Blob/File local, antes do gesto
// Em handler de clique/toque:
await cutscene.play();
// Para pular:
cutscene.cancel();
```

O adaptador assume callbacks síncronos do jogo e restaura controles uma vez por sessão ativa em conclusão, erro ou cancelamento. O jogo deve prover as funções, gerir foco, visibilidade, pause do jogo e recursos próprios. Prepare não suspende controles. Play suspende apenas quando solicitado. Autoplay depende de gesto e política do navegador. Para quadros ambientais use FilmepagePlayer diretamente com setLoop(true), volume e dispose quando desmontar cena. Tempos FUR em milissegundos; player legado .furo usa segundos.

O runtime usa Blob/File e não implementa streaming HTTP Range. Para recurso remoto, obtenha Blob com fetch respeitando origem, CORS e limites de tamanho antes da abertura. Não execute conteúdo ativo. Validação de hashes não prova autoria. Assinaturas, DEFLATE, legendas, áudio segmentado e deriva contínua continuam pendentes. Não houve mudança no repositório Azimute nem teste de jogo real. CI e validação em navegador precisam ser confirmados antes de release.

## Aceite

Testes de ciclo de vida adicionados; confirmar resultado do CI, exportar e abrir FUR real com áudio, testar cancelamento e erro em jogo, Chrome/Firefox/mobile, uso de memória e sincronismo. FUR-005 permanece fora deste incremento.
