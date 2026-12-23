# De onde vêm os preços da demonstração

Levantamento de **dezembro de 2026**. São valores de mercado para o catálogo não ficar vazio. **Não são preços da LeoCell**, e um preço publicado obriga a loja a cumpri-lo: antes de abrir o site ao público, confira cada um no painel e tire o aviso de demonstração em Ajustes.

O **estoque é fictício**.

## Método

- **Novos:** valor entre a melhor oferta encontrada na internet e o preço de lista do fabricante, faixa em que uma loja física costuma vender. Linha iPhone 18 Pro e Galaxy Z Flip 8: preço de lista, por serem lançamentos.
- **Seminovos:** mediana das vendas reais em lojas publicada pelo Índice Single, arredondada, e comparada com a iPlace.
- **iPhones 11 a 15 e 16 Plus, Pro e Pro Max** entraram como seminovos porque já saíram da linha de novos da Apple. Se a loja tiver algum lacrado, basta mover a linha para o grupo de novos em `src/lib/catalog.ts`.
- **Acessórios:** faixa de preço de varejo; os itens de marca própria (Apple, Samsung, Xiaomi) seguem o preço de loja.

## Estimativas, sem oferta encontrada para a versão exata

Conferir primeiro: iPhone SE de 256 GB (as duas gerações), Galaxy S26+, Moto G17 de 128 GB, Moto G35 de 256 GB, Motorola Edge 70 Pro de 512 GB.

## Fontes

| Grupo | Fontes consultadas |
| --- | --- |
| iPhone seminovo | itechsingle.com.br (Índice Single, nov. 2026), iplace.com.br |
| iPhone 18 Pro e Pro Max | showmetech.com.br |
| iPhone 16, 16e, 17, 17e, 17 Pro e Air | antihype.com.br, macmagazine.com.br, casasbahia.com.br, tecstudio.com.br, tecnoblog.net |
| Samsung | techtudo.com.br, canaltech.com.br, antihype.com.br, minhaoperadora.com.br, oficinadanet.com.br |
| Motorola | techtudo.com.br, oficinadanet.com.br, tecnoblog.net, antihype.com.br |
| Xiaomi | blogtecnologiacelular.com.br, tudocelular.com, antihype.com.br, mi.com |
| Acessórios | guias de preço de atacado e varejo, magazineluiza.com.br, iplace.com.br |

Os valores foram lidos nos resultados de busca dessas páginas, não numa cotação formal.

## Ficaram de fora

iPhone dobrável, Xiaomi 17T e 17T Pro e Galaxy Z Fold 8: não encontrei preço ou venda oficial confirmada no Brasil.

A Apple não informa a capacidade da bateria em mAh. No Moto G77 não encontrei fonte segura. Nos dois casos o site não mostra número.
