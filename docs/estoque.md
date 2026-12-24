# Estoque por variação e por aparelho

Para quem atende no balcão e para quem publica. As fichas de fábrica estão em [fichas-tecnicas.md](fichas-tecnicas.md).

## No balcão

### Cadastrar um lote de capinhas

1. Painel, aba **Estoque**, botão **Cadastrar**, depois **Capinhas**.
2. Escreva o modelo exato e toque em **Somar modelo**. Se a mesma capa serve comprovadamente em dois, some os dois: é uma mercadoria só, com um saldo só.
3. Diga como o encaixe foi confirmado: embalagem, fabricante ou teste na loja.
4. Preencha **Tipo**, **Material** e **Acabamento** uma vez.
5. Em cada linha, informe cor, desenho (**Lisa**, **Estampada** com o nome da arte, ou **A conferir**), quantidade, local e preço. **Copiar linha anterior** adianta o resto.
6. **Conferir antes de salvar** mostra o total, os erros e as capas que já existem. Para uma que já existe, marque **Dar entrada nele** e a quantidade soma no SKU antigo.
7. **Confirmar e salvar**.

### Cadastrar um seminovo

1. **Estoque**, **Cadastrar**, **Celular**.
2. Escolha o modelo, a capacidade e a cor. Só aparecem as opções da ficha. Se a cor estiver "a confirmar", confira na caixa ou no aparelho e marque a confirmação.
3. Marque **Seminovo** e leia o **IMEI 1**. Sem IMEI nem número de série, o aparelho entra em conferência e não fica à venda.
4. Informe o local, o preço, a saúde da bateria (**Medido**, percentual e data), os testes, os riscos e as fotos. Não fotografe a tela com o IMEI: as fotos vão para o site.
5. **Dar entrada**. O aparelho recebe um código próprio, como AP-00012. Reserva e venda são sempre nesse código.

### Marca e similar (paralelo)

Em **Produtos, Cadastrar produto**, a lista de marcas traz as mais procuradas primeiro. A que faltar entra em **Outra marca (escrever)** e passa a aparecer na lista. Redmi e Poco ficam em Xiaomi.

O que não é de marca original é **Similar (paralelo)**:

- **Aparelho:** escolha Similar no campo Marca. Ele ganha uma seção própria no site, com o aviso de que não é original, e não leva a ficha técnica de marca nenhuma.
- **Acessório:** use o campo Original ou similar, que existe no cadastro simples e nos lotes. O cliente lê a informação na página do produto.

Produto que imita uma marca não pode ser vendido com o nome dela, e todo celular precisa da homologação da Anatel.

### Identificar o que já estava no estoque

O saldo antigo não dizia cor nem modelo, então aparece como **a identificar**. Abra o item, toque em **Identificar peças** e cadastre só o que contou: 40 peças com 12 identificadas viram 12 na variação certa e 28 a identificar. O site mostra o restante como "Confirme na loja", nunca como cor garantida.

### Regras que o banco garante

- Venda, reserva, transferência e ajuste são registrados com pessoa, data e motivo. Editar a descrição não muda o saldo.
- Disponível é o que está na loja menos as reservas. A última peça só sai uma vez, mesmo com dois vendedores ao mesmo tempo. Repetir o mesmo envio não repete o movimento.
- O saldo de celulares é a contagem dos aparelhos disponíveis. Não existe um segundo número para editar.
- IMEI, série, custo, fornecedor, notas e histórico só saem do banco para a equipe. Custo, só para quem tem "Vê custos" em Ajustes.
- O estoque fictício da montagem do site fica em um local próprio, "Demonstração". Ele não pode ser vendido e sai na primeira entrada real de cada item, ou todo de uma vez em Ajustes. O aviso de demonstração do site só sai depois disso.

## Aplicar no banco da loja

O site novo funciona com o banco antigo, mas sem as funções de estoque. O site antigo não entende o banco novo. Por isso o site entra primeiro e o banco logo em seguida, com a loja sem usar o painel por alguns minutos. Para saber se um banco já recebeu a mudança: `supabase migration list`.

1. Cópia de segurança: `supabase db dump --db-url "$DB_URL" -f antes.sql` (estrutura) e `supabase db dump --db-url "$DB_URL" --data-only -f antes-dados.sql` (dados).
2. Juntar a mudança do site na `main` e esperar a publicação.
3. As duas migrações, nesta ordem: `20261224120000_estoque.sql` e `20261224120100_fichas.sql`, com `supabase db push`.
4. Conferir: `select (select coalesce(sum(qty), 0) from stock_levels) + (select coalesce(sum(qty), 0) from to_classify);` tem de dar o mesmo total de peças de antes.

A migração mantém códigos, preços, ofertas, garantias, fotos e endereços. Enquanto o aviso de demonstração estiver ligado, todo o saldo existente entra como demonstração.

No banco da loja, a cópia de antes da mudança fica no schema `copia_20261224` (produtos, variações, ajustes, garantias, equipe), fechado para o site e para a API. Apague quando a loja não precisar mais dela.

## Voltar atrás

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/rollback/estoque.sql
```

Depois, desfaça a mudança do site na `main`. A volta soma os saldos do momento no formato antigo e guarda tudo o que era novo (aparelhos, IMEI, histórico, encaixes) no schema `estoque_backup`. O teste "a volta devolve o desenho antigo" roda esse mesmo arquivo.

## Rodar e testar no computador

Requer Docker, Supabase CLI e `psql`. Os testes de tela também usam o Playwright com Chromium (`npm i -D playwright && npx playwright install chromium`), que não vem no projeto. Nenhum teste toca no banco da loja: eles param se o endereço não for o local.

```bash
npx supabase start
npm run typecheck
npm run test:site        # busca e títulos, sem banco
npm run test:banco       # regras do banco, migração e volta
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_KEY=<chave publishable local> npm run build
npm run test:tela        # os cenários abaixo, no navegador
```

`test:banco` e `test:tela` recriam o banco local: não rode os dois ao mesmo tempo. Depois do `test:tela`, refaça o `npm run build` sem as variáveis se for publicar a pasta `out` à mão.

| Cenário                                                                          | Banco         | Tela |
| -------------------------------------------------------------------------------- | ------------- | ---- |
| 1. Quatro capinhas, venda de uma, recarga e segunda arte floral                  | sim           | sim  |
| 2. Uma capa em dois modelos, contada uma vez                                     | sim           | sim  |
| 3. Última peça disputada, reserva vendida, cancelamento e devolução              | sim           | sim  |
| 4. 1 TB só no iPhone 15 Pro; capa do base fora do Pro                            | sim           | sim  |
| 5. Dois seminovos iguais, bateria 87% e 94%                                      | sim           | sim  |
| 6. 40 a identificar, 12 identificadas, 28 restantes, repetição segura            | sim           | sim  |
| 7. Busca, comparador, links antigos, QR Code, WhatsApp e nada interno em público | parte         | sim  |
| 8. Cadastro, pesquisa e baixa em 390 px e 1366 px                                | não se aplica | sim  |
| Marcas, marca escrita à mão e similar, do cadastro à vitrine                     | não se aplica | sim  |
| Aparelhos de custo-benefício num banco em uso, sem mudar o que a loja já tem     | sim           | sim  |
