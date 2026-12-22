# LeoCell Telecom

Plataforma da LeoCell, loja física e virtual de celulares. **Fase 1 de 5: identidade visual e protótipo da página inicial.**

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

## Onde mexer

| Arquivo | O que contém |
| --- | --- |
| `src/lib/site.ts` | WhatsApp, endereço, horário e Instagram. Campo `null` aparece como "a confirmar". |
| `src/lib/worlds.ts` | Textos, cores e ritmo do scroll dos três mundos |
| `src/three/choreography.ts` | Poses do aparelho e da câmera, para tela larga e tela em pé |
| `src/three/Phone.tsx` | Aparelho original em código, que não reproduz modelo comercial |
| `src/components/` | Abertura, palco, teclado de serviços, vitrine e fechamento |

## Desempenho e acessibilidade

- A cena 3D só é baixada em aparelhos compatíveis. Com WebGL ausente ou por software, pouca memória, economia de dados ou "reduzir movimento", entra a **versão leve**, com fotos da própria cena em `public/stills`.
- Se o ritmo cair durante o uso, a resolução diminui e, em último caso, a versão leve assume. A troca manual fica no rodapé.
- Para forçar uma versão: `?versao=3d` ou `?versao=leve`.
- Depois de alterar a cena, refazer as fotos com `npm run dev` e, em outro terminal, `npm run bake` (requer Playwright).

## Licenças

Next.js, React, Three.js, React Three Fiber e Tailwind CSS são MIT. O GSAP é gratuito para uso comercial, com licença própria ("Standard no charge"). Nenhum serviço ou API paga é utilizado.

## Fases

1. **Identidade visual e protótipo da página inicial** (esta entrega)
2. Experiência 3D e animações cinematográficas
3. Catálogo e funcionalidades comerciais
4. Painel administrativo e banco de dados
5. Modo showroom, testes e publicação
