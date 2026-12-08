# VW WEBSITE - ᴘᴛ

Website institucional, Landing Page e configuração de veículos da Volkswagen do Brasil, desenvolvido com Next.js 16, Prisma, TailwindCSS v4 e autenticação customizada com sessões seguras.
Este é um projeto independente, desenvolvido por um fã da marca para fins de estudo, experimentação e portfólio. Não possui qualquer vínculo oficial com a Volkswagen.

## Capturas de Telas

![Página principal](public/assets/screenshots/1.png)

## Visão Geral
 
O **VW Website** nasceu com o objetivo de recriar e expandir a experiência encontrada no portal oficial da Volkswagen do Brasil, utilizando tecnologias modernas do ecossistema JavaScript para construir uma aplicação full-stack robusta, escalável e próxima de um ambiente corporativo.

Mais do que reproduzir a interface, o projeto busca simular fluxos reais utilizados por grandes empresas do setor automotivo, desde a navegação pelos veículos até autenticação, gerenciamento de usuários, geração de leads e configuração personalizada de automóveis.

Além de servir como desafio técnico, o projeto representa uma homenagem à Volkswagen, demonstrando como uma experiência digital moderna pode ser construída utilizando ferramentas atuais do desenvolvimento web.

A aplicação web full-stack que replica a experiência do site oficial. O projeto cobre:
 
- **Vitrine de modelos** com filtros por combustível e transmissão
- **Configurador de veículos** (cores, rodas, bancos, tecnologias)
- **Localizador de concessionárias** com mapa interativo via Google Maps
- **Sistema de simulação** (para clientes e colaboradores)
- **Sistema completo de autenticação** (registro, login, logout, recuperação de senha)
- **Painel staff/admin** com estatísticas e gerenciamento de usuários e leads
- **API RESTful** completa com validação, rate limiting e controle de acesso por roles
- **Suporte a múltiplos idiomas** (Português BR e English US)

## Tech Stack
 
| Categoria | Tecnologia |
|---|---|
| Framework | Next.js 16 (App Router) |
| Linguagem | TypeScript 5 |
| Estilização | TailwindCSS v4 |
| ORM | Prisma 6 |
| Banco de Dados | PostgreSQL |
| Autenticação | Sessões customizadas via cookies HTTP-only |
| Validação | Zod 4 |
| Hash de Senha | bcryptjs |
| Mapas | @react-google-maps/api |
| Env Validation | @t3-oss/env-nextjs |
| Fontes | VWHead (custom OTF) + Geologica (Google Fonts) |
| Animações | Framer Motion 12 |

## Objetivos

- Consolidar conhecimentos em desenvolvimento full-stack moderno utilizando Next.js, Prisma e TypeScript
- Construir uma aplicação realista e próxima de um produto corporativo, simulando padrões de mercado
- Desenvolver um sistema completo de autenticação segura com controle de acesso por roles
- Implementar uma API robusta com validação, tratamento de erros e rate limiting
- Trabalhar com internacionalização (i18n) em uma aplicação real
- Explorar integrações externas, como Google Maps, em cenários práticos
- Simular fluxos reais de negócio, como configuração de veículos e geração de leads
- Fortalecer o portfólio com um projeto de alto nível, demonstrando capacidade técnica e atenção a detalhes
- Aumentar visibilidade profissional e criar uma oportunidade de ser notado por empresas como a Volkswagen

## Como Rodar

Pré-requisitos: **Node.js 20.9+** (recomendado 22) e **PostgreSQL**.

```bash
git clone https://github.com/caiothedev/vw-website.git
cd vw-website
npm install
cp .env.example .env   # preencha as variáveis (ver abaixo)
npm run db:migrate     # aplica as migrations
npm run db:seed        # popula carros, concessionárias, ofertas e usuários
npm run dev            # http://localhost:3000
```

Usuários criados pelo seed (apenas para desenvolvimento):

| Role | E-mail | Senha |
|---|---|---|
| ADMIN | admin@vwwebsite.dev | Admin1234 |
| STAFF | staff@vwwebsite.dev | Staff1234 |
| USER | cliente@vwwebsite.dev | Cliente1234 |

### Segurança e Autorização

O proxy (`src/proxy.ts`, antigo middleware) só faz um pré-filtro: exige o cookie de sessão em `/home`, `/staff`, `/api/me`, `/api/configurations` e `/api/staff/*`. A validação real da sessão e do papel do usuário acontece no servidor, com `requireAuth` e `requireRole` nas rotas de API e nos layouts de `/home` e `/staff`. Toda requisição que altera dados (`POST`, `PUT`, `PATCH`, `DELETE`) para `/api` precisa do header `x-csrf-token`. No front, use o cliente `api` de `src/_lib/utils/apiClient.ts`, que envia o token automaticamente.

### CI

O workflow `.github/workflows/ci.yml` roda lint, typecheck, testes e `next build` em todo push para `main` e em todo pull request.

### Banco de dados e migration

O histórico de migrations foi consolidado em uma única migration, `prisma/migrations/20260402140210_init/migration.sql`, que cria o schema completo (usuários, sessões, carros, concessionárias, leads, ofertas e pedidos de financiamento). Em um banco novo, `npm run db:migrate` (dev) ou `npm run db:deploy` (produção) aplicam só ela.

Se o seu banco local foi criado com as migrations antigas (por exemplo `add_offers`), o Prisma vai acusar divergência no histórico. Em desenvolvimento, recrie o banco com `npx prisma migrate reset` (apaga os dados e roda o seed de novo).

Para mudar o schema, edite `prisma/schema.prisma` e rode `npm run db:migrate -- --name <descricao>`: a nova migration entra ao lado da `init`.

### Deploy e migrations

Na Vercel, o script `vercel-build` substitui o `build`: gera o Prisma Client, aplica as migrations pendentes (`prisma migrate deploy`) e roda o `next build`. As migrations só são aplicadas quando `VERCEL_ENV=production`, para que deploys de preview não alterem o banco de produção. Em outro provedor, defina `MIGRATE_ON_BUILD=true` e use `npm run vercel-build`, ou rode `npm run db:deploy` antes do build.

## Testes

Testes unitários com **Vitest** + Testing Library, em `src/__tests__/`:

```bash
npm run test            # roda toda a suíte
npm run test:coverage   # com cobertura
```

Cobertura atual: helpers de resposta da API, utilitários de autenticação, schemas de validação (Zod) de carros e auth, detecção de atividade suspeita e o sistema de rate limiting (limites, bloqueio escalonado e headers).

by caiothedev<br />
#volkswagen #nextjs #typescript #prisma #website