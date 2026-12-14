# FUR-005G — Malha deformável experimental

A camada de imagem pode declarar mesh {cols,rows,bindings}. Grade regular de 1–24 subdivisões por eixo, duas faces triangulares por célula. Coordenadas de repouso normalizadas (0–1), independentes de resolução; em framepage referem-se ao quadro individual. Cada vínculo contém controller (ID existente que tem a camada como alvo), pivotX/pivotY normalizados, weights[] em ordem de linha, um peso 0–1 por vértice. Até 32 vínculos por camada. A camada mantém transformação rígida e hierarquia; o controlador vinculado à malha deixa de aplicar a sua transformação rígida naquela camada, evitando duplicação.

A deformação combina deslocamentos de alavanca, slider e XY por peso. Se soma dos pesos exceder 1, normaliza o deslocamento pela soma; abaixo de 1 preserva influência residual da posição original. Transformações são avaliadas no espaço local, antes da hierarquia. Não é skinning esqueletal/IK, não garante ausência de inversão de triângulos nem resolve auto-oclusão.

## Editor

1. Selecione uma camada de imagem e crie controlador.
2. Crie malha 8×8, ajuste grade se necessário; alterar grade apaga vínculos mediante confirmação.
3. Vincule controlador à malha, ajuste pivô relativo.
4. Coloque a imagem em repouso (controladores em zero), desenhe polígono de influência e finalize. Suavização é distância normalizada da borda para dentro. Pode pintar vértice próximo individualmente com peso definido.
5. Saia do modo de edição e mova controlador na linha do tempo. O overlay acompanha vértices deformados; modo de autoria mostra grade de repouso. Não há pintura contínua por pincel nem interpolação de pesos entre keyframes.

Renderização Canvas 2D por recorte triangular e transformação afim, compartilhada com pré-renderização e HTML exportado. Possíveis emendas antialias, custo elevado em malhas densas e sobreposição com dobras extremas; validar em navegador real. O formato .fur não muda. Rig importado remapeia IDs de controladores nas malhas. Testes de matemática, pesos e portabilidade incluídos; inspeção visual e desempenho pendentes.
