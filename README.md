# Furo v1 — Animation Studio

Editor local de animação de imagens para web. Não é um editor de vídeo rasterizado: o player compõe imagens, spritesheets, câmera e áudio em tempo real, com Canvas 2D. A profundidade é simulada por ordem de camadas, escala e parallax.

## Executar

Na pasta extraída: `python3 -m http.server 8080` e abra `http://localhost:8080`. Nenhuma instalação npm. Clique em Exemplo para testar imagens PNG demonstrativas (não são artes oficiais de Sardas).

## Fluxo

1. Importe imagens PNG/JPEG/WebP, áudio ou JS. Use + para criar uma camada. A ordem das camadas determina a sobreposição.
2. Defina duração, dimensões e cor. Selecione camada, início e fim. Para spritesheets, configure grade, margem, espaçamento, FPS e sequência de índices começando em zero. Cada camada possui uma pose; para mudar pose, use outra camada com intervalo correspondente.
3. Posicione o cursor temporal, crie keyframe e edite propriedades. Arraste no palco para mover a camada selecionada. Adicione outro keyframe em outro instante. Interpolação linear, smooth ou hold (definida no destino). A câmera permite deslocamento e zoom; parallax controla a influência do deslocamento.
4. Play, pause, seek, stop e loop. Salve `.furo` (JSON autocontido, imagens e áudio em data URLs). Reabra pelo editor. Exportar player gera HTML autocontido; requer servidor HTTP para ler o código do player durante a exportação.

## Integração prevista com Azimute

O HTML exportado pode ser carregado em iframe com sandbox apropriado ou o `js/player.js` pode ser integrado diretamente ao runtime, com um canvas próprio. Exemplo:

```js
const player = new Furo.Player(canvas, {onEnd: () => emitirEvento('cutscene.concluida')});
await player.load(projeto); // JSON .furo já lido
player.setLoop(false);
player.play();
```

Para quadro ambiental, configure loop e dimensione o canvas no quadro. Para cutscene, o Azimute deve pausar controles do jogo, iniciar o player e restaurar controles no callback. O HTML exportado também emite `furo:end` na própria janela; comunicação com iframe exige adaptador explícito. A integração não foi implementada no Azimute.

## Formato v1

`format: "furo"`, `version: 1`, `name`, `width`, `height`, `duration` em segundos, `background`, `assets[]`, `layers[]`, `camera[]`. Assets possuem `id`, `name`, `type` (image/audio/script), `data` (data URL ou texto JS). Camadas possuem `id`, `name`, `asset`, `start`, `end`, `transform`, `keys`, `parallax`, `hidden` opcional; spritesheets usam `sheet` com `enabled`, `cols`, `rows`, `margin`, `gap`, `fps`, `frames`, `pose`, `loop`. Transform: x/y em pixels, scaleX/Y, rotation em graus, opacity 0–1. Keyframes usam `time` e propriedades animadas; câmera usa x/y/zoom. Áudio usa `volume`.

## Scripts e segurança

Scripts importados são armazenados como texto e NÃO executam no editor. O player exportado exige autorização manual para habilitá-los. API experimental: código recebe `ctx`, `time` (tempo local), `width`, `height`, `layer`, `state` (transform). Ex.: `ctx.fillStyle='white'; ctx.fillRect(time*20,10,8,8);`. O código executa a cada render e deve ser determinístico. `new Function` não é isolamento: só autorize código próprio/confiável. Para pacotes de terceiros mantenha scripts desativados e use origem isolada, sandbox/CSP conforme política do integrador. Não há sandbox de scripts nesta versão.

## Limitações

Sem exportação MP4/WebM, rig esqueletal, máscara de recorte, edição de áudio avançada, múltiplas tomadas como objetos independentes ou integração pronta com Azimute. Áudio depende das políticas de autoplay do navegador. Projetos grandes ocupam memória; salve backups. Não há autosave. Grade regular de sprites. Testes unitários: `node tests/player.test.js`.

## Runtime FUR v1.1 (experimental)

`npm test` executa a suíte Node; `npm run build` gera `dist/furo-runtime.js` para inclusão em jogos. Veja [FUR-004D](docs/FUR-004D.md). O player `.fur` utiliza milissegundos e difere do player de projeto `.furo` (segundos). A validação em navegador e integração real com Azimute continuam pendentes.
