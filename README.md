# Brechó da Maria

Sistema web de demonstração para gerenciamento de um brechó.

Este projeto apresenta uma interface completa para organizar peças, fornecedoras, vendas, acertos e devoluções. Ele foi preparado como uma demonstração pública e utiliza somente dados fictícios armazenados no navegador.

## Demonstração online

Depois de ativar o GitHub Pages, o projeto poderá ser acessado pelo endereço gerado pelo GitHub:

`https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`

## Funcionalidades

- Login visual para entrar na demonstração.
- Painel inicial com indicadores do brechó.
- Cadastro e consulta de peças.
- Organização por fornecedora.
- Filtros por situação, nome e fornecedora.
- Registro de vendas.
- Controle de valores a acertar.
- Registro de acertos.
- Controle de devoluções.
- Histórico de movimentações.
- Relatórios de vendas, repasses e margem.
- Geração de listas e contratos em PDF.
- Exportação do estoque e do histórico em CSV.
- Dados iniciais com 10 fornecedoras e 50 peças fictícias.

## Como a demonstração funciona

Nesta versão, o sistema roda inteiramente no navegador. As operações são simuladas por uma camada local e os dados são salvos no `localStorage`.

Por isso:

- não existe conexão com planilha ou banco de dados;
- nenhuma informação é enviada para um servidor;
- cada navegador possui sua própria cópia dos dados;
- o login serve apenas para demonstrar o fluxo da aplicação;
- qualquer senha pode ser usada na demonstração.

## Como executar localmente

Abra o arquivo `index.html` em um navegador ou publique o conteúdo desta pasta em um serviço de hospedagem estática.

Para publicar no GitHub Pages:

1. Envie o conteúdo desta pasta para a raiz de um repositório.
2. Abra `Settings` e depois `Pages`.
3. Em `Source`, escolha `Deploy from a branch`.
4. Selecione a branch `main` e a pasta `/(root)`.
5. Clique em `Save`.

## Privacidade e escopo

Este repositório foi preparado para demonstração pública. Ele não deve receber planilhas, nomes, valores ou arquivos da versão real do sistema.

## Tecnologias

- HTML
- CSS
- JavaScript
- `localStorage` do navegador
- GitHub Pages

## Estrutura principal

- `index.html`: estrutura da aplicação.
- `app-demo.js`: regras da demonstração e dados fictícios.
- Arquivos `.css`: estilos e ajustes visuais.
- Arquivos `.js` auxiliares: filtros, fluxos, PDFs e exportações.
- `.nojekyll`: permite a publicação dos arquivos estáticos pelo GitHub Pages.
