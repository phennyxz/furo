# Integração Azimute — proposta

A integração com https://github.com/phennyxz/azimute ainda não está implementada. O contrato abaixo usa a API existente do player.

Carregue js/player.js. Furo.Player(canvas, options) aceita trustedScripts (false por padrão), onFrame(time) e onEnd(). Furo também exporta sample, frameAt, validate e defaults.

| API | Semântica |
|---|---|
| await load(project) | Valida e prepara recursos, reinicia tempo |
| play() | Inicia ou retoma |
| pause() | Suspende reprodução e áudio |
| seek(seconds) | Posiciona tempo e renderiza |
| stop() | Pausa e volta ao início |
| setLoop(boolean) | Configura repetição |
| render(time) | Desenha no tempo informado |
| errors | Falhas coletadas |

load pode lançar erro de validação; erros individuais de mídia podem ser registrados sem rejeitar a promessa. Verifique errors. onEnd ocorre ao concluir sem loop, não em stop manual.

```js
async function iniciarCutscene(canvas, projeto, liberarControles) {
  const player = new Furo.Player(canvas, {
    trustedScripts: false,
    onEnd: liberarControles
  });
  try {
    await player.load(projeto);
    if (player.errors.length) throw Error(player.errors.join("; "));
    player.setLoop(false);
    player.play();
    return () => { player.stop(); liberarControles(); };
  } catch (e) {
    player.pause();
    liberarControles();
    throw e;
  }
}
```

O jogo deve suspender controles durante a cutscene e restaurá-los na conclusão, cancelamento ou falha. Gerencie foco, encerramento único e limpeza; não há dispose específico na v1.

Para um quadro animado ou ambiente use canvas próprio dimensionado no cenário e setLoop(true). Pause quando sair da cena. Posicionamento e oclusão relativa ao jogador são responsabilidades do Azimute.

HTML exportado disponibiliza window.furoPlayer e emite furo:end na própria janela. Não existe protocolo postMessage implementado; iframe requer adaptador explícito, isolamento e validação das mensagens. Não autorize scripts desconhecidos.

## Primeiro caso de uso

Prólogo de Gatinho a Passeio: fundos da casa de Ana com arquitetura fixa; Sardas (gato branco e laranja), Stur (rato branco) e Ana como sprites independentes. Perseguição na sala/cozinha, seguida da fala de Ana sobre duas semanas na colônia de férias. O projeto de animação final ainda não foi produzido.

## Runtime Filmepage v1.1

Para cutscenes pré-renderizadas `.fur`, utilize `Furo.FilmepageHost.Cutscene` e o contrato de [FUR-004D](FUR-004D.md). Prepare o Blob antes do gesto; chame play no gesto; cancel encerra e restaura controles. Para quadros ambientais, use `Furo.FilmepagePlayer` diretamente. Não confundir segundos do legado `.furo` com milissegundos de `.fur`.
