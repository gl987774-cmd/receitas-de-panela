import { buildOrder, PRODUCTS } from "./catalog.js";
import { buildPixPaymentPayload } from "./mercadopago.js";
import { InputError, validateCustomer } from "./validation.js";

const sourceMarker = "receita-de-panela-own-checkout";

export class ServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

function validHttpsUrl(value) {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function getDeliveryUrl(item) {
  return process.env[item.deliveryEnv]?.trim() || item.deliveryUrl;
}

function deliveryConfiguration(items) {
  const missing = [];
  const deliveries = [];

  for (const item of items) {
    const value = getDeliveryUrl(item);
    if (!validHttpsUrl(value)) {
      missing.push(item.deliveryEnv);
      continue;
    }
    deliveries.push({
      id: item.id,
      title: item.title,
      url: new URL(value).href,
    });
  }

  return { missing, deliveries };
}

export function getPublicCatalog() {
  const mainProduct = PRODUCTS[0];
  const mainDeliveryConfigured =
    deliveryConfiguration([mainProduct]).missing.length === 0;
  const products = PRODUCTS.map(({ deliveryEnv, deliveryUrl, ...item }) => item);
  const checkoutReady =
    mainDeliveryConfigured &&
    Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim());

  return {
    products,
    checkoutReady,
    message: checkoutReady
      ? null
      : "O checkout está sendo configurado e ainda não pode receber pagamentos.",
  };
}

function getAccessToken() {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new ServiceError(
      "A integração com o Mercado Pago ainda não está configurada.",
      503,
    );
  }
  return token;
}

function validateReference(reference) {
  if (
    typeof reference !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      reference,
    )
  ) {
    throw new InputError("Referência de pagamento inválida.");
  }
  return reference;
}

function buildOrderFromIds(itemIds) {
  if (!Array.isArray(itemIds) || !itemIds.includes("main")) {
    throw new InputError("Itens do pedido inválidos.");
  }
  const bumpIds = itemIds.filter((id) => id !== "main");
  const order = buildOrder(bumpIds);
  if (
    order.items.length !== itemIds.length ||
    order.items.some((item) => !itemIds.includes(item.id))
  ) {
    throw new InputError("Itens do pedido inválidos.");
  }
  return order;
}

async function requestMercadoPago(url, options) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error(`Falha de conexão com Mercado Pago: ${error.name}`);
    throw new ServiceError(
      "Não foi possível conectar ao Mercado Pago. Tente novamente.",
      502,
    );
  }

  let body;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { response, body };
}

function safeProviderText(value) {
  if (typeof value !== "string") return null;
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email oculto]")
    .replace(/\d{8,}/g, "[número oculto]")
    .replace(/Bearer\s+\S+/gi, "Bearer [oculto]")
    .slice(0, 200);
}

export async function createPixPayment(input) {
  const reference = validateReference(input?.reference);
  const customer = validateCustomer(input);
  const bumpIds = input.bumpIds ?? [];
  let order;
  try {
    order = buildOrder(bumpIds);
  } catch (error) {
    throw new InputError(error.message);
  }

  const { missing } = deliveryConfiguration(order.items);
  if (missing.length) {
    console.error(`Links de entrega ausentes: ${missing.join(", ")}`);
    throw new ServiceError(
      "Faltam links de entrega para este pedido. Nenhuma cobrança foi criada.",
      503,
    );
  }

  const token = getAccessToken();
  const { response, body: payment } = await requestMercadoPago(
    "https://api.mercadopago.com/v1/payments",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": reference,
      },
      body: JSON.stringify(buildPixPaymentPayload(order, customer, reference)),
    },
  );

  if (!response.ok || !payment?.id) {
    const causes = Array.isArray(payment?.cause)
      ? payment.cause.slice(0, 3).map((cause) => ({
          code:
            typeof cause?.code === "string" || typeof cause?.code === "number"
              ? String(cause.code).slice(0, 60)
              : null,
          description: safeProviderText(cause?.description),
        }))
      : [];
    const providerCode =
      typeof payment?.error === "string"
        ? payment.error.slice(0, 60)
        : causes.find((cause) => cause.code)?.code || `http_${response.status}`;
    const diagnostics = causes
      .map((cause) =>
        [cause.code, cause.description].filter(Boolean).join(": "),
      )
      .filter(Boolean);
    const detail = diagnostics.length
      ? diagnostics.join("; ")
      : `código ${providerCode}`;

    console.error(
      `Mercado Pago recusou PIX: ${JSON.stringify({ providerCode, causes })}`,
    );
    throw new ServiceError(
      `O Mercado Pago não conseguiu criar o PIX. Detalhe: ${detail}.`,
      502,
    );
  }

  const transactionData =
    payment.point_of_interaction?.transaction_data || {};
  return {
    paymentId: String(payment.id),
    reference,
    status: payment.status || "pending",
    pixCode: transactionData.qr_code || null,
    qrCodeBase64: transactionData.qr_code_base64 || null,
    ticketUrl: transactionData.ticket_url || null,
    expiresAt: payment.date_of_expiration || null,
  };
}

export async function getPaymentStatus(paymentId, referenceInput) {
  const reference = validateReference(referenceInput);
  if (typeof paymentId !== "string" || !/^\d+$/.test(paymentId)) {
    throw new InputError("Identificador de pagamento inválido.");
  }

  const token = getAccessToken();
  const { response, body: payment } = await requestMercadoPago(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!response.ok || !payment?.id) {
    console.error(`Consulta Mercado Pago falhou: http_${response.status}`);
    throw new ServiceError(
      "Não foi possível confirmar o pagamento agora. Tentaremos novamente.",
      502,
    );
  }

  const metadata = payment.metadata || {};
  if (
    String(payment.id) !== paymentId ||
    payment.external_reference !== reference ||
    metadata.source !== sourceMarker ||
    metadata.order_reference !== reference
  ) {
    throw new ServiceError("Pagamento não encontrado.", 404);
  }

  const itemIds =
    typeof metadata.item_ids === "string"
      ? metadata.item_ids.split(",")
      : [];
  let order;
  try {
    order = buildOrderFromIds(itemIds);
  } catch {
    console.error(`Metadados inválidos em pagamento ${paymentId}.`);
    throw new ServiceError("Não foi possível validar os itens do pagamento.", 500);
  }

  if (
    payment.currency_id !== "BRL" ||
    payment.payment_method_id !== "pix" ||
    Math.round(Number(payment.transaction_amount) * 100) !== order.totalCents
  ) {
    console.error(`Valor ou método divergente em pagamento ${paymentId}.`);
    throw new ServiceError("Não foi possível validar os dados do pagamento.", 500);
  }

  if (payment.status !== "approved") {
    return { status: payment.status || "pending" };
  }

  const { missing, deliveries } = deliveryConfiguration(order.items);
  if (missing.length) {
    console.error(
      `Pedido aprovado sem links de entrega configurados: ${missing.join(", ")}`,
    );
    return {
      status: "approved",
      deliveryReady: false,
      message:
        "Pagamento aprovado. A entrega precisa ser configurada pelo vendedor; entre em contato com o suporte.",
    };
  }

  return {
    status: "approved",
    deliveryReady: true,
    deliveries,
  };
}
