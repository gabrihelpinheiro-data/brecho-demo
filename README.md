# Brecho da Maria

Sistema web de demonstracao para gerenciamento de um brecho.

Este projeto apresenta uma interface completa para organizar pecas, fornecedoras, vendas, acertos e devolucoes. Ele foi preparado como uma demonstracao publica e utiliza somente dados ficticios armazenados no navegador.

## Demonstracao online

Depois de ativar o GitHub Pages, o projeto pode ser acessado pelo endereco gerado pelo GitHub:

`https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`

## Funcionalidades

- Login visual para entrar na demonstracao.
- Painel inicial com indicadores do brecho.
- Cadastro e consulta de pecas.
- Organizacao por fornecedora.
- Filtros por situacao, nome e fornecedora.
- Registro de vendas.
- Controle de valores a acertar.
- Registro de acertos.
- Controle de devolucoes.
- Historico de movimentacoes.
- Relatorios de vendas, repasses e margem.
- Geracao de listas e contratos em PDF.
- Exportacao do estoque e do historico em CSV.
- Dados iniciais com 10 fornecedoras e 50 pecas ficticias.

## Como a demonstracao funciona

Nesta versao, o sistema roda inteiramente no navegador. As operacoes sao simuladas por uma camada local e os dados sao salvos no `localStorage`.

Por isso:

- nao existe conexao com planilha ou banco de dados;
- nenhuma informacao e enviada para um servidor;
- cada navegador possui sua propria copia dos dados;
- o login serve apenas para demonstrar o fluxo da aplicacao;
- qualquer senha pode ser usada na demonstracao.

## Como executar localmente

Abra o arquivo `index.html` em um navegador ou publique o conteudo desta pasta em um servico de hospedagem estatica.

Para publicar no GitHub Pages:

1. Envie o conteudo desta pasta para a raiz de um repositorio.
2. Abra `Settings` e depois `Pages`.
3. Em `Source`, escolha `Deploy from a branch`.
4. Selecione a branch `main` e a pasta `/(root)`.
5. Clique em `Save`.

## Privacidade e escopo

Este repositorio foi preparado para demonstracao publica. Ele nao deve receber planilhas, nomes, valores ou arquivos da versao real do sistema.

## Tecnologias

- HTML
- CSS
- JavaScript
- `localStorage` do navegador
- GitHub Pages

## Estrutura principal

- `index.html`: estrutura da aplicacao.
- `app-demo.js`: regras da demonstracao e dados ficticios.
- arquivos `.css`: estilos e ajustes visuais.
- arquivos `.js` auxiliares: filtros, fluxos, PDFs e exportacoes.
- `.nojekyll`: permite a publicacao dos arquivos estaticos pelo GitHub Pages.
