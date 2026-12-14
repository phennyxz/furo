# Formato .furo — v1

JSON UTF-8 autocontido, não ZIP. Tempos em segundos, coordenadas em pixels, rotações em graus. Origem no canto superior esquerdo, x para direita, y para baixo.

Projeto mínimo:
```json
{"format":"furo","version":1,"name":"Cena","width":960,"height":540,"duration":8,"background":"#242936","assets":[],"layers":[],"camera":[]}
```

Dimensões inteiras de 64 a 4096; duração positiva até 3600 segundos.

## Recursos

assets: array de objetos com id único, name, type (image, audio ou script), data. Imagens PNG/JPEG/WebP e áudio em data URLs base64; scripts em texto JS.

## Camadas

layers: array em ordem de desenho, com id único, name, asset (ID do recurso), start, end, transform, keys, parallax, hidden opcional e volume para áudio (0–1). Camadas posteriores aparecem por cima. Intervalos gráficos incluem extremidades, áudio exclui fim.

Transformação padrão: x=0, y=0, scaleX=1, scaleY=1, rotation=0, opacity=1. Origem local da imagem no canto superior esquerdo. Parallax padrão 1; 0 elimina influência do deslocamento da câmera, não do zoom.

## Keyframes

Cada keyframe possui time absoluto, propriedades numéricas e easing opcional. Interpolação linear, smooth (smoothstep) ou hold, escolhida no keyframe de destino. Fora da faixa usa o valor da extremidade mais próxima; propriedade sem keyframes usa transformação base.
```json
[{"time":0,"x":40,"y":300},{"time":4,"x":600,"y":300,"easing":"smooth"}]
```
camera contém keyframes x, y, zoom (defaults 0,0,1), com zoom aplicado ao centro do palco.

## Framepages

sheet: enabled, cols, rows, margin, gap, fps, frames, pose, loop.
```json
{"enabled":true,"cols":4,"rows":2,"margin":0,"gap":0,"fps":8,"frames":[0,1,2,3],"pose":"corrida","loop":true}
```
Índices começam em zero, ordem linha a linha; tempo relativo a start; loop false mantém último quadro. Grade regular, margens e espaçamentos uniformes. Para trocar pose use outra camada com intervalo apropriado.

## Validação

Furo.validate confere cabeçalho, limites principais, prefixos de recursos, IDs, referências e intervalos básicos. Não valida exaustivamente todas as propriedades, tamanho dos dados ou scripts. Não constitui homologação de segurança. Mudanças incompatíveis devem definir nova versão e migração.
