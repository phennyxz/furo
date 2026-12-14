# FUR-005F — Biblioteca de rigs e poses

No painel Rigs e poses, selecione uma camada raiz e exporte seu conjunto de descendentes como personagem.rig.json. O formato furo-rig v1 inclui imagens autocontidas, hierarquia, pivôs, transformações locais e controladores internos, amostrados no instante atual. Não inclui animações temporais, áudio, scripts, zonas mundiais, poses do projeto ou controladores que atravessam o limite do conjunto (estes são rejeitados). A raiz é desvinculada de pai externo sem preservar transformação mundial.

Importar rig cria IDs novos e remapeia todos os vínculos, permitindo múltiplas instâncias independentes. As camadas importadas ocupam toda a duração do projeto; o arquivo de entrada tem limite de 64 MiB na interface.

Salvar pose atual registra transformações locais de todas as camadas de imagem e valores de controladores, no projeto .furo. Aplicar pose grava keyframes no instante atual, preservando outros instantes. Poses são vinculadas aos IDs do projeto; não são retargeting entre personagens nem biblioteca de ciclos de movimento. Se uma camada ou controlador foi excluído, aplicar a pose falha explicitamente. A biblioteca é persistida ao salvar o projeto; não há autosave.

Testes Node cobrem captura, remapeamento, aplicação não destrutiva e rejeições. A validação interativa no navegador e a deformação por malhas permanecem pendentes.
