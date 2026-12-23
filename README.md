# LeoCell Telecom

Plataforma da LeoCell, loja física e virtual de celulares. **Fase 3 de 5: catálogo e funcionalidades comerciais.**

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # gera o site estático em out/
```

## Conceito

O mascote da logo segura um celular de teclas. No teclado do telefone, **L‑E‑O se disca 5‑3‑6**, e isso organiza a página: cada tecla abre um mundo, com cor, luz e assunto próprios.

| Tecla | Título | Mundo |
| --- | --- | --- |
| 5 JK**L** | **L**eve o novo | verde |
| 3 D**E**F | **E**ntregue o usado | grafite |
| 6 MN**O** | **O**lhe de perto | branco; a lente da câmera faz o "O" |

## Identidade

- **Cores:** verde `#74b62c` (medido na logo), verde‑luz `#97d846`, preto `#11130f`, grafite `#2b2f2e`, branco `#f7f9f4`.
- **Tipografia:** Outfit (licença aberta). Peso 700 com peso 200, a mesma relação de "LeoCell" com "Telecom" na logo.
- **Forma:** a tecla. Botões, seletor, avisos e peças 3D têm canto contínuo e espessura.
- **Logo:** vetorizada a partir de um print. Quando houver o arquivo original, trocar os caminhos em `src/brand/logo-paths.ts`.

## A página

1. **Abertura (5‑3‑6):** três mundos ligados ao scroll.
2. **Teclado:** nove serviços, também pelas teclas 1 a 9.
3. **Por dentro:** o aparelho se abre em sete camadas. Seis partes, cada uma com uma dica para conferir um usado.
4. **Estúdio 360°:** três formatos e quatro acabamentos; o acabamento muda cor, luz, fundo e partículas. Giro por arrasto com inércia, régua ou teclado; aproximação; o dobrável dobra.
5. **Vitrine e contato:** uma entrada por marca para o catálogo.

## A loja

| Endereço | O que faz |
| --- | --- |
| `/catalogo` | Aparelhos e acessórios. Filtros por marca, preço, armazenamento, estado e estoque; busca; comparação de até três; ficha com parcelas, WhatsApp e QR Code. |
| `/avaliar` | Pedido de avaliação do usado. O aparelho desenhado mostra o estado marcado; o envio é pelo WhatsApp. |
| `/gerenciar` | Área da loja: preço, estoque, mostrar ou esconder, parcelas, juros e impressão das etiquetas com QR Code. |

- **Preços e estoque são de demonstração.** Origem em [`docs/precos-referencia.md`](docs/precos-referencia.md).
- **O que se muda em `/gerenciar` vale só naquele navegador.** Para valer para todos, altere `src/lib/catalog.ts` ou espere o painel da Fase 4. A página não tem senha: ela não altera nada para outras pessoas.
- **Fichas têm endereço próprio** (`/catalogo#iphone-13`). Quando `url` estiver preenchido em `site.ts`, os QR Codes abrem a ficha; até lá, abrem o WhatsApp com o nome do produto. Imprima as etiquetas depois de definir o domínio.
- **Os desenhos dos aparelhos são próprios e iguais para todas as marcas:** nome do modelo na tela e altura proporcional às polegadas. Não usam foto nem desenho de fabricante.
- Estas páginas não carregam o 3D nem o GSAP.

Os três formatos (Clássico, Dobrável, Compacto) e as peças internas são desenhos originais em código. Não reproduzem aparelhos à venda, por isso dispensam licença de fabricante. O mascote aparece apenas como arte 2D da logo: não há modelo 3D dele autorizado para animação.

## Onde mexer

| Arquivo | O que contém |
| --- | --- |
| `src/lib/site.ts` | WhatsApp, endereço, horário, Instagram, parcelamento, domínio e aviso de demonstração |
| `src/lib/catalog.ts` | Produtos, preços, estoque e especificações |
| `src/lib/edits.ts` | Alterações de `/gerenciar` e conta das parcelas |
| `src/shop/` | Catálogo, ficha, comparação, avaliação e gerência; estilo em `src/app/(loja)/shop.css` |
| `src/lib/worlds.ts` | Textos, cores, luz e ritmo do scroll dos três mundos |
| `src/lib/inside.ts` | Dicas das seis partes, ritmo e ambiente da vista explodida |
| `src/lib/models.ts` | Formatos e acabamentos do estúdio |
| `src/lib/stage.ts` | Estado da cena, escrito pelo GSAP e lido a cada quadro, fora do React |
| `src/three/choreography.ts` | Poses do aparelho e da câmera e afastamento das camadas, para tela larga e em pé |
| `src/three/Slab.tsx`, `Flip.tsx`, `Internals.tsx` | Aparelhos e peças internas |
| `src/three/Backdrop.tsx`, `Keys.tsx`, `Sparks.tsx` | Fundo com feixes de luz, teclas soltas e partículas |
| `src/components/` | Uma seção por arquivo; `Stage.tsx` guarda a cena única da página |

## Desempenho e acessibilidade

- A cena 3D só é baixada em aparelhos compatíveis. Com WebGL ausente ou por software, pouca memória, economia de dados ou "reduzir movimento", entra a **versão leve**, com fotos da própria cena em `public/stills`.
- Uma única cena serve à página toda e para de desenhar fora da tela. Shaders e texturas são preparados durante a abertura.
- Se o ritmo cair durante o uso, a resolução diminui e, em último caso, a versão leve assume. A troca manual fica no rodapé.
- Para forçar uma versão: `?versao=3d` ou `?versao=leve`.
- Depois de alterar a cena, refazer as fotos com `npm run dev` e, em outro terminal, `npm run bake` (requer Playwright). Aceita filtro: `npm run bake dentro`.

## Licenças

Next.js, React, Three.js, React Three Fiber, Tailwind CSS e uqr (QR Code) são MIT. O GSAP é gratuito para uso comercial, com licença própria ("Standard no charge"). Nenhum serviço ou API paga é utilizado.

## Fases

1. Identidade visual e protótipo da página inicial (aprovada)
2. Experiência 3D e animações cinematográficas (aprovada)
3. **Catálogo e funcionalidades comerciais** (esta entrega)
4. Painel administrativo e banco de dados
5. Modo showroom, testes e publicação
