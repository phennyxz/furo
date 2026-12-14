# FUR-004A — Leitor seletivo FUR

Incremento inicial do consumidor, não player visual. js/zip-reader.js lê Blob/File por slice; inspeciona EOCD, diretório central e cabeçalhos locais, rejeita sobreposição, nomes inseguros, entradas duplicadas, dados não indexados, métodos/flags não suportados e CRC divergente na extração. Suporta apenas ZIP32 stored emitido pelo produtor de referência, sem DEFLATE, ZIP64, extras, comentários de entrada ou atributos externos. Limites padrão: 1 GiB envelope, 128 MiB entrada, 16 MiB diretório, 20 mil entradas; manifestos têm cotas próprias. Não é leitor SDP genérico.

js/fur-reader.js verifica inventário, SHA-256 dos manifestos e relações temporais, classificação, licença, geometria, trilhas e referências. Pacotes assinados são rejeitados nesta versão, sem ignorar assinatura. Perfil legado sem identificação é rejeitado. Apenas atlas PNG; legendas e perfis adicionais não suportados. A validação manual cobre o subconjunto documentado, não equivale à validação integral por JSON Schema nem à homologação.

## API

Carregar player.js, prerender.js, zip-store.js, filmepage.js, zip-reader.js e fur-reader.js nesta ordem. Exemplo:

```js
const archive = await new Furo.FurReader.Archive(file).open();
console.log(archive.declaration, archive.manifest.metadata);
const frame = await archive.readFrame(1250); // milissegundos
console.log(frame.x, frame.y, frame.width, frame.height, frame.bytes);
console.log(archive.verification);
await archive.verifyAll(); // opcional: verifica todos os hashes, não decodifica mídia
```

open lê os controles e índices, não os dados de todos os atlas/áudios. at(t) resolve quadro e região sem leitura de mídia. readFrame verifica hash, CRC e dimensões IHDR PNG antes de retornar bytes; não valida integralmente o PNG nem o decodifica. read(path) verifica bytes inventariados; não executa conteúdo. verification.complete significa todos os hashes do inventário verificados, não segurança, autenticidade ou validade de codecs. Use apenas uma operação open por instância, sem reabertura concorrente. Instâncias devem ser descartadas após falha de abertura.

FUR-004B: cache limitado e renderização Canvas. FUR-004C: relógio e áudio sincronizado. FUR-004D: interface e integração. Testes de navegador, comparação com schema e validação cruzada SDP continuam pendentes.
