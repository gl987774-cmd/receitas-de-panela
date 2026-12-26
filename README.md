# Checkout próprio — Receita de Panela

Página de vendas e checkout PIX independente do GGCheckout. A Vercel publica a página de vendas em `/` e o checkout em `/checkout`; os botões da oferta levam ao checkout próprio. As funções serverless criam e consultam cobranças diretamente na API do Mercado Pago. O access token fica somente nas variáveis de ambiente da Vercel. O visual do checkout é original e reaproveita nomes e imagens dos produtos da oferta.

## Requisitos e configuração

- Node.js 22.9 ou superior.
- Um access token do Mercado Pago, configurado somente no servidor.
- Um access token do Mercado Pago nas variáveis de ambiente da Vercel.

Os links de entrega compartilhados pelo vendedor estão definidos como padrão em `lib/catalog.js`. Eles não precisam ser copiados para as variáveis da Vercel. Se um link mudar, substitua o padrão no arquivo ou defina a variável `DELIVERY_URL_*` correspondente. Os links são compartilháveis; qualquer pessoa que obtenha um link do Drive pode abrir o material.

Para testar localmente, copie `.env.example` para `.env`, preencha as variáveis e execute:

```powershell
Copy-Item .env.example .env
npm start
```

Abra `http://localhost:3000/` para a página de vendas ou `http://localhost:3000/checkout` para o checkout. O CPF/CNPJ é validado no servidor e não é salvo pelo checkout.

## Entrega e confirmação

O checkout consulta o próprio Mercado Pago para verificar o status; não confia em uma confirmação enviada pelo navegador. Os links configurados só são exibidos quando a API retorna `approved`. A referência e os itens do pedido são verificados nos metadados do pagamento, sem depender de arquivos locais ou armazenamento efêmero da função Vercel. O comprador precisa manter/retomar esta página para ver a entrega; envio por e-mail não está incluído.

## Publicação

Importe o repositório do GitHub na Vercel e configure somente `MERCADOPAGO_ACCESS_TOKEN` nas variáveis do projeto. Não publique `.env` nem envie access tokens por chat. A página de vendas e o checkout são servidos no mesmo domínio, e os botões usam o caminho `/checkout`.

Antes de vender, teste com credenciais de teste do Mercado Pago e links de entrega de teste. `npm test` executa as validações locais sem acessar o Mercado Pago.
