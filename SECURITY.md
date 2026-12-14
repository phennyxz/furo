# Segurança

Furo v1 é um protótipo local. Projetos .furo podem incluir JavaScript arbitrário. A importação não executa scripts no editor. trustedScripts é false por padrão; o player HTML oferece autorização manual.

new Function não é isolamento. Scripts autorizados têm acesso ao ambiente da página. Não autorize código de terceiros ou origem desconhecida. HTML exportado recebido de terceiros também é código executável, não mídia passiva.

Integradores devem manter scripts desabilitados, isolar origens e usar iframe sandbox e CSP adequados, validar estrutura e tamanho dos dados, limitar consumo de recursos e não conceder acesso a credenciais ou serviços do aplicativo. A validação atual é parcial. Não há sandbox próprio nem restrição de rede.

Assinatura, homologação Inspect e empacotamento VLG são integrações futuras, não garantias da versão atual. Reporte falhas ao mantenedor por canal privado quando disponível.
