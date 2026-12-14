# Arquitetura — Furo v1

Furo, abreviação de Furo de Agulha, alude à câmera pinhole improvisada em lata. É um editor independente de animações web: imagens, sprites, áudio e instruções temporais são compostos em tempo real, em vez de armazenar vídeo rasterizado. Azimute define a autoria espacial e interativa; Furo define a autoria temporal e audiovisual.

| Componente | Função |
|---|---|
| index.html | Interface do editor |
| style.css | Apresentação e layout |
| js/editor.js | Biblioteca, timeline, edição, importação e exportação |
| js/player.js | Validação, interpolação, mídia, Canvas 2D e reprodução |
| tests/player.test.js | Testes das funções puras |

Sem dependências externas ou build. Node.js é necessário somente para os testes. O editor deve ser servido por HTTP local.

O relógio usa performance.now e requestAnimationFrame. O player compõe o fundo e as camadas em ordem, aplicando zoom central, deslocamento de câmera ponderado por parallax, translação, rotação, escala e opacidade. O áudio é sincronizado ao tempo local da camada. Trata-se de 2.5D por sobreposição e escala, não geometria tridimensional. A exportação HTML incorpora player e projeto; .furo é o projeto editável JSON autocontido.

A demonstração usa imagens PNG geradas pelo editor, não artes oficiais do jogo. Uma única timeline por projeto; cortes podem ser simulados alternando camadas. Máscaras, rig, tomadas independentes, autosave e exportação MP4/WebM não estão implementados.
