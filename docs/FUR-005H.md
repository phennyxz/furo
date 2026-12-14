# FUR-005H — Cenas, tomadas e transições

Incremento experimental de organização narrativa, retrocompatível com projetos .furo v1. O campo opcional sequence contém scenes[{id,name}] e takes[{id,sceneId,name,start,end,transition:{type,duration},camera?,layerIds?}]. Sem sequence, permanece a linha do tempo original. As tomadas formam partição ordenada e contígua de [0,duration] em segundos; a primeira usa corte. Cenas são agrupamentos nomeados, não relógios independentes. Assets, camadas, rigs, controladores e áudio continuam compartilhados no relógio global. Uma tomada pode ter câmera própria (keyframes em segundos globais) e seleção explícita de camadas visuais; sem seleção, todas as camadas temporalmente ativas são consideradas. Áudio permanece global.

## Autoria

No painel Cenas e tomadas, habilitar organização, posicionar cursor e dividir tomada. Renomear cena/tomada, selecionar cena existente ou criar nova, selecionar câmera própria e editar keyframes pelo inspetor de câmera, escolher camadas visuais e transição de entrada. Navegação pelo início de cada tomada; união com anterior mantém câmera/seleção da anterior. Duração total altera apenas o fim da última tomada, sem reordenar clips. Não há timelines locais independentes, arraste de ordem de tomadas, biblioteca de takes ou edição de áudio por cena.

## Transições

cut: troca imediata; fade: quadro final da tomada anterior escurece até preto e tomada atual clareia; dissolve: mistura ponderada do quadro final anterior com imagem corrente; slide: deslocamento horizontal do quadro final anterior para imagem corrente. Duração consome início da tomada receptora, não altera duração total. O quadro de saída é congelado imediatamente antes do corte; não há sobreposição de movimento de duas tomadas ou crossfade de áudio. Fade inclui preto mesmo com exportação alpha. Dissolve e slide usam até dois canvases auxiliares de resolução do projeto. O callback de frame ocorre uma vez após composição; overlays do editor não fazem parte da exportação.

O renderizador compartilhado aplica as transições no player HTML, PNG, Framepage e FUR. Pré-render preserva dependências de rigs e fontes anteriores do corte; por segurança, em produção com sequence rejeita scripts visuais não ocultos sem autorização. O formato .fur e seu player permanecem inalterados. O painel e composição visual em navegador real ainda precisam ser validados; os testes Node verificam regras temporais, seleção de câmera e chamadas de composição simuladas.
