# Guia de autoria

Clone o repositório, entre em furo, execute python3 -m http.server 8080 e abra http://localhost:8080. Clique em Exemplo para testar.

Prepare backgrounds sem personagens, balões ou textos incorporados. Importe atores e objetos em PNG/WebP com transparência. Para oclusão, forneça recortes separados como camadas de primeiro plano. Fixe a planta e mobiliário antes de gerar diferentes tomadas; preserve a posição dos objetos, proporções e direção da luz.

1. Defina dimensões e duração.
2. Importe imagens, áudio ou JS.
3. Clique em + no recurso para criar uma camada.
4. Ajuste ordem, início e fim.
5. Configure framepage (grade, margem, gap, FPS, índices) quando aplicável.
6. Selecione tempo inicial, crie keyframe e ajuste transformação ou arraste a imagem.
7. Avance o tempo e crie outro keyframe; escolha interpolação.
8. Anime câmera e parallax.
9. Crie camadas de áudio com intervalos e volume.
10. Revise, salve .furo e exporte player HTML.

Salve manualmente com frequência. O editor deve estar servido via HTTP para a exportação ler js/player.js.

Scripts autorizados recebem ctx, time (relativo ao início da camada), width, height, layer e state. Devem ser determinísticos em função do tempo. Não executam no editor. Consulte SECURITY.md antes de usar.
