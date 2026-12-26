# Checkout próprio — Receita de Panela

Página de vendas e checkout PIX independente do GGCheckout. A Vercel publica a página de vendas em `/` e o checkout em `/checkout`; os botões da oferta levam ao checkout próprio. As funções serverless criam e consultam cobranças diretamente na API do Mercado Pago. O access token fica somente nas variáveis de ambiente da Vercel. O visual do checkout é original e reaproveita nomes e imagens dos produtos da oferta.

## Requisitos e configuração

- Node.js 22.9 ou superior.
- Um access token do Mercado Pago, configurado somente no servidor.
- Um link HTTPS de entrega para o produto principal e para cada adicional que será vendido.

Configure `MERCADOPAGO_ACCESS_TOKEN` e `DELIVERY_URL_*` nas variáveis de ambiente da Vercel. Use links HTTPS de acesso aos materiais. Adicionais sem link configurado não aparecem no checkout; o produto principal precisa de um link para aceitar pagamentos. Se usar a mesma pasta do Drive para vários produtos, cada comprador poderá acessar todos os arquivos dessa pasta.

O `.env` local é ignorado pelo GitHub. Ao publicar na Vercel, configure também todas as variáveis `DELIVERY_URL_*` no painel para que os adicionais apareçam e sejam entregues.

Para testar localmente, copie `.env.example` para `.env`, preencha as variáveis e execute:

```powershell
Copy-Item .env.example .env
npm start
```

Abra `http://localhost:3000/` para a página de vendas ou `http://localhost:3000/checkout` para o checkout. O CPF/CNPJ é validado no servidor e não é salvo pelo checkout.

## Entrega e confirmação

O checkout consulta o próprio Mercado Pago para verificar o status; não confia em uma confirmação enviada pelo navegador. Os links configurados só são exibidos quando a API retorna `approved`. A referência e os itens do pedido são verificados nos metadados do pagamento, sem depender de arquivos locais ou armazenamento efêmero da função Vercel. O comprador precisa manter/retomar esta página para ver a entrega; envio por e-mail não está incluído.

## Publicação

Importe o repositório do GitHub na Vercel e configure as variáveis no painel do projeto. Não publique `.env` nem envie access tokens por chat. A página de vendas e o checkout são servidos no mesmo domínio, e os botões usam o caminho `/checkout`.

Antes de vender, teste com credenciais de teste do Mercado Pago e links de entrega de teste. `npm test` executa as validações locais sem acessar o Mercado Pago.
