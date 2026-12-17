# Ainda games

Ainda games é um projeto de um e-commerc desenvolvido utilizando o framework AdonisJS.

Ainda adicionando funcionalidades.

## Documentação

Decisões de arquitetura, system design e guia de estudo: [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

## Stack utilizada

* NodeJS
* AdonisJS
* SQlite
* Vite
* LucidORM
* Edge Template engine

## Funcionalidades Principais
Autenticação: Cadastro de usuários e login com segurança.

Catálogo: Listagem de produtos com filtros por categoria e busca.

Carrinho: Adição, remoção e persistência de itens no carrinho.

Checkout: Integração com gateway de pagamento(utlizei a API da stripe).

Painel Administrativo: Cadastro de novos produtos(Utilizei a API da RAWG para um auto complete dos dados dos jogos. Assim como imagens referente a cada jogo).

Responsividade: Interface adaptada para dispositivos móveis.

## Se você quiser testar
# 1. Clone este repositório
$ git clone

# 2. Acesse a pasta do projeto
$ cd nome-do-projeto

# 3. Instale as dependências
$ pnpm install

# 4. Configure as variáveis de ambiente (.env)
#### Crie um arquivo .env seguindo o .env.example(Aqui será necessário ter a chave das duas APIs, stripe e rawg)

# 5. Rode as migrações do banco
$ node ace migration:run

# 6. Inicie a aplicação
$ pnpm dev

### Video Demo:  https://youtu.be/LY023Wg-w5k