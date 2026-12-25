# LeoCell Telecom

Plataforma da LeoCell, loja física e virtual de celulares. **Fase 5 de 5: publicação, modo showroom e testes.**

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # gera o site estático em out/
```

## Conceito

O mascote da logo segura um celular de teclas. No teclado do telefone, **L‑E‑O se disca 5‑3‑6**, e isso organiza a página: cada tecla abre um mundo, com aparelho, luz e assunto próprios.

| Tecla     | Título               | Mundo                                                   |
| --------- | -------------------- | ------------------------------------------------------- |
| 5 JK**L** | **L**eve o novo      | a tela, sobre grafite médio                             |
| 3 D**E**F | **E**ntregue o usado | aparelho prateado, sala quase preta                     |
| 6 MN**O** | **O**lhe de perto    | aparelho preto, luz de aço; a lente da câmera faz o "O" |

## Identidade

- **Cores:** grafite, do `#565d59` ao `#0b0d0c`, em toda parte; prata `#dfe3e1`, branco `#f7f9f4` e preto `#11130f` nos aparelhos. O verde da logo (`#74b62c`, `#97d846` na tela) é a cor da tecla apertada: a ação principal, a opção marcada e a tecla‑título da cena. Fora disso, não aparece em áreas grandes.
- **Tipografia:** Outfit (licença aberta). Peso 700 com peso 200, a mesma relação de "LeoCell" com "Telecom" na logo.
- **Forma:** a tecla. Botões, seletor, avisos e peças 3D têm canto contínuo e espessura.
- **Logo:** vetor oficial da LeoCell (PDF), na versão horizontal; letras pretas ou brancas conforme o fundo, contorno verde. A versão empilhada é o ícone do site e do atalho no celular.
- **Mascote:** o arquivo oficial não o traz. O desenho foi traçado da imagem enviada pela loja; se houver o vetor, trocar `mascotPaths` em `src/brand/logo-paths.ts`.

## A página

1. **Abertura (5‑3‑6):** três mundos ligados ao scroll.
2. **Teclado:** nove serviços, também pelas teclas 1 a 9.
3. **Por dentro:** o aparelho se abre em sete camadas. Seis partes, cada uma com uma dica para conferir um usado.
4. **Estúdio 360°:** três formatos e quatro acabamentos; o acabamento muda cor, luz, fundo e partículas. Giro por arrasto com inércia, régua ou teclado; aproximação; o dobrável dobra.
5. **Vitrine, planos e contato:** uma entrada por marca para o catálogo e uma para os planos de celular.

## A loja

| Endereço     | O que faz                                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/catalogo`  | Aparelhos e acessórios. Filtros por marca, preço, armazenamento, estado e estoque; busca; comparação de até três; ficha com parcelas, WhatsApp e QR Code. |
| `/planos`    | Os quatro planos de celular da loja. Trazer o número ou pedir um novo muda os GB à vista e a mensagem do WhatsApp.                                        |
| `/avaliar`   | Pedido de avaliação do usado. O aparelho desenhado mostra o estado marcado; o envio é pelo WhatsApp.                                                      |
| `/gerenciar` | Painel da loja, com login: produtos, preços, estoque, ofertas, garantias, mais vistos, parcelamento, equipe e etiquetas com QR Code.                      |
| `/showroom`  | Apresentação automática para a TV e o tablet da loja.                                                                                                     |

- **Preços e estoque iniciais são de demonstração.** Origem em [`docs/precos-referencia.md`](docs/precos-referencia.md). O aviso no catálogo sai em Ajustes, depois que a loja confere tudo.
- **Fichas têm endereço próprio** (`/catalogo#iphone-13`), e é ele que os QR Codes abrem no site publicado. Rodando fora dele, sem endereço, os códigos abrem o WhatsApp com o nome do produto. Imprima as etiquetas depois de definir o domínio.
- **Os desenhos dos aparelhos são próprios e iguais para todas as marcas:** nome do modelo na tela e altura proporcional às polegadas. Não usam foto nem desenho de fabricante.
- **Os planos seguem o cartaz da loja** e ficam em `src/lib/plans.ts`, não no painel.
- As quatro primeiras páginas não carregam o 3D nem o GSAP.

## Showroom

Uma volta dura cerca de três minutos, dividida pelas teclas da marca, que também mostram quanto falta de cada parte:

- **5, Leve o novo:** até seis aparelhos em estoque, com preço, parcela e QR Code. Ofertas primeiro; depois, as marcas se revezam e a lista anda a cada volta.
- **3, Entregue o usado:** QR Code da avaliação e o aparelho que se abre em seis partes.
- **6, Olhe de perto:** acessórios, estúdio 360° e contato da loja.

Como usar:

1. Abra `/showroom` no navegador da TV ou do tablet (há um botão em Ajustes, no painel) e toque na tela uma vez: ela abre em tela cheia. No iPad e no Android, "Adicionar à Tela de Início" cria um atalho que já abre sem a barra do navegador.
2. Deixe a TV ou o tablet sem descanso de tela. A página pede para a tela ficar acesa, mas nem todo aparelho atende.

- **Com toque:** arrastar gira o aparelho, deslizar passa de painel, tocar em um produto abre a ficha e "Ver tudo" abre o catálogo. Sem ninguém por 40 s (90 s na ficha, 2 min na pausa), a apresentação segue sozinha.
- **Com controle remoto ou teclado:** setas passam, espaço pausa, 5, 3 e 6 vão direto a cada parte.
- Preços, ofertas e estoque se atualizam a cada 5 min. Sem internet, a volta continua com o que já estava na tela; se abriu sem internet, roda só as cenas, sem preço.
- Não há saída para WhatsApp nem para outros sites: na tela da loja, quem leva o contato é o QR Code.
- Ritmo e ordem ficam em `src/showroom/playlist.ts`.

Os três formatos (Clássico, Dobrável, Compacto) e as peças internas são desenhos originais em código. Não reproduzem aparelhos à venda, por isso dispensam licença de fabricante. O mascote aparece apenas como arte 2D da logo: não há modelo 3D dele autorizado para animação.

## Banco de dados e painel

O site continua estático. O navegador conversa direto com o Supabase, e **as regras de acesso ficam no banco** (`supabase/migrations`), não na tela:

- Cliente, sem conta: lê produtos à mostra, preços e ajustes. Só isso.
- Equipe: cadastra, altera, controla estoque, ofertas e garantias, vê os mais vistos.
- Dono: tudo isso, mais convidar e remover pessoas.

Ninguém se cadastra sozinho. O dono gera um código de uso único, preso ao e-mail e válido por 7 dias; a pessoa o usa em "Primeiro acesso" para criar a senha. O mesmo código troca uma senha esquecida. Se o próprio dono esquecer a dele, um código novo sai pelo SQL do projeto: `insert into private.invites values (private.hash('CODIGO'), 'email@dele', now() + interval '1 day');`

O estoque é por variação (capinhas e outros acessórios) e por aparelho (celulares), com local, reserva e histórico. O passo a passo do balcão, a migração e a volta estão em [docs/estoque.md](docs/estoque.md). As fichas de fábrica vêm de `public/fichas.json`, com fonte e data; o que falta em cada modelo está em [docs/fichas-tecnicas.md](docs/fichas-tecnicas.md).

"Mais vistos" soma uma visualização por produto e por visita, sem guardar nada sobre quem viu; quem é da equipe não conta. As garantias guardam nome, telefone e IMEI de clientes: dados pessoais, visíveis só para a equipe.

O projeto fica na organização "Leocellcelulares" do Supabase, no plano gratuito, e o endereço dele está em `src/lib/site.ts`. **`npm run dev` já usa o banco de verdade:** para mexer sem risco, rode em demonstração (as mudanças ficam no navegador e o painel não pede senha) ou com o banco local.

No plano gratuito, o Supabase pausa o projeto depois de cerca de 7 dias com pouco uso (a retomada é um clique no painel deles) e não faz cópia de segurança: baixe uma de tempos em tempos com `npx supabase db dump`.

```bash
NEXT_PUBLIC_SUPABASE_URL= npm run dev         # demonstração, sem banco
npm i -D supabase && npx supabase start      # banco local, requer Docker
npm run test:banco                           # regras do banco, pela API
npm run test:tela                            # balcão e site no navegador (docs/estoque.md)
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_KEY=<chave publishable> npm run dev
npm run seed                                 # refaz supabase/seed.sql a partir de src/lib/catalog.ts
```

## Publicação

Cloudflare, no plano gratuito, ligada a este repositório: cada mudança na `main` vai ao ar sozinha. Só vão arquivos prontos, sem código no servidor (`wrangler.jsonc`).

| Campo          | Valor                                          |
| -------------- | ---------------------------------------------- |
| Project name   | `leocell` (o mesmo `name` de `wrangler.jsonc`) |
| Build command  | `npm run build`                                |
| Deploy command | `npx wrangler deploy`                          |

- No ar em https://leocell.leocelltelecom.workers.dev. Esse endereço fica em `url`, em `src/lib/site.ts`: é ele que os QR Codes abrem. Se mudar, troque lá e imprima as etiquetas de novo.
- Também funciona como projeto Cloudflare Pages (saída em `out`); nesse caso o endereço `*.pages.dev` é reconhecido sozinho.
- **O site nasce fora do Google.** Depois que a loja conferir preços e estoque, mude `open` para `true` em `src/lib/site.ts`.
- `public/_headers` limita com quem o site pode falar. Se o projeto do Supabase mudar, mude o endereço lá também.
- O plano gratuito da Cloudflare não permite coletar dados de cartão. O site não coleta: o pedido segue pelo WhatsApp.

## Onde mexer

| Arquivo                                            | O que contém                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------- |
| `src/lib/site.ts`                                  | WhatsApp, endereço, horário, Instagram, domínio e endereço do banco               |
| `src/lib/plans.ts`                                 | Planos de celular: internet, bônus, preço e o que vem junto                       |
| `src/lib/catalog.ts`                               | Catálogo inicial: primeira carga do banco e modo demonstração                     |
| `src/lib/store.ts`                                 | O que o cliente vê: leitura do banco, visualizações e conta das parcelas          |
| `src/lib/product.ts`                               | Formato das linhas do banco, preço em oferta e garantia                           |
| `src/shop/`                                        | Catálogo, ficha, comparação e avaliação; estilo em `src/app/(loja)/shop.css`      |
| `src/showroom/`                                    | Apresentação da loja física: ordem das cenas, painéis e tela cheia                |
| `src/shop/admin/`                                  | Painel. `remote.ts` fala com o banco e `local.ts` faz a demonstração              |
| `src/lib/goods.ts`, `src/lib/find.ts`              | Campos de cada categoria de acessório, título da variação e busca                 |
| `public/fichas.json`                               | Fichas verificadas; `npm run fichas` refaz a migração delas e o relatório         |
| `supabase/`                                        | Tabelas, regras de acesso, função que cria contas, primeira carga, volta e testes |
| `src/lib/worlds.ts`                                | Textos, cores, luz e ritmo do scroll dos três mundos                              |
| `src/lib/inside.ts`                                | Dicas das seis partes, ritmo e ambiente da vista explodida                        |
| `src/lib/models.ts`                                | Formatos e acabamentos do estúdio                                                 |
| `src/lib/stage.ts`                                 | Estado da cena, escrito pelo GSAP e lido a cada quadro, fora do React             |
| `src/three/choreography.ts`                        | Poses do aparelho e da câmera e afastamento das camadas, para tela larga e em pé  |
| `src/three/Slab.tsx`, `Flip.tsx`, `Internals.tsx`  | Aparelhos e peças internas                                                        |
| `src/three/Backdrop.tsx`, `Keys.tsx`, `Sparks.tsx` | Fundo com feixes de luz, teclas soltas e partículas                               |
| `src/components/`                                  | Uma seção por arquivo; `Stage.tsx` guarda a cena única da página                  |

## Desempenho e acessibilidade

- A cena 3D só é baixada em aparelhos compatíveis. Com WebGL ausente ou por software, pouca memória, economia de dados ou "reduzir movimento", entra a **versão leve**, com fotos da própria cena em `public/stills`.
- Uma única cena serve à página toda e para de desenhar fora da tela. Shaders e texturas são preparados durante a abertura.
- Se o ritmo cair durante o uso, a resolução diminui e, em último caso, a versão leve assume. A troca manual fica no rodapé.
- Para forçar uma versão: `?versao=3d` ou `?versao=leve`.
- Depois de alterar a cena, refazer as fotos com `npm run dev` e, em outro terminal, `npm run bake` (requer Playwright). Aceita filtro: `npm run bake dentro`.

## Licenças

Next.js, React, Three.js, React Three Fiber, Tailwind CSS, supabase-js e uqr (QR Code) são MIT. O Supabase é de código aberto e roda no plano gratuito. O GSAP é gratuito para uso comercial, com licença própria ("Standard no charge"). Nenhum serviço ou API paga é utilizado.

## Fases

1. Identidade visual e protótipo da página inicial (aprovada)
2. Experiência 3D e animações cinematográficas (aprovada)
3. Catálogo e funcionalidades comerciais (aprovada)
4. Painel administrativo e banco de dados (aprovada)
5. Publicação, modo showroom e testes (aprovada)
6. **Estoque por variação e por aparelho** (aprovado em 24/12/2026)
