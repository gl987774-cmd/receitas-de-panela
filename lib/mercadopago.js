export function buildPixPaymentPayload(order, customer, reference) {
  return {
    transaction_amount: Number((order.totalCents / 100).toFixed(2)),
    description: "150 Receitas para Panela de Pressão Elétrica",
    payment_method_id: "pix",
    external_reference: reference,
    metadata: {
      source: "receita-de-panela-own-checkout",
      order_reference: reference,
      item_ids: order.items.map((item) => item.id).join(","),
    },
    payer: {
      email: customer.email,
      first_name: customer.firstName,
      last_name: customer.lastName,
      identification: {
        type: customer.documentType,
        number: customer.document,
      },
    },
    additional_info: {
      items: order.items.map((item) => ({
        id: item.id,
        title: item.title,
        quantity: 1,
        unit_price: Number((item.priceCents / 100).toFixed(2)),
      })),
    },
  };
}
