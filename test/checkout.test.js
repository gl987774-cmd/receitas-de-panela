import test from "node:test";
import assert from "node:assert/strict";
import { buildOrder } from "../lib/catalog.js";
import {
  createPixPayment,
  getPaymentStatus,
  getPublicCatalog,
  ServiceError,
} from "../lib/checkout-service.js";
import { buildPixPaymentPayload } from "../lib/mercadopago.js";
import { InputError, validateCustomer } from "../lib/validation.js";

async function withEnvironment(values, run) {
  const previous = new Map(
    Object.keys(values).map((key) => [key, process.env[key]]),
  );
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  try {
    return await run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("builds the main offer total and selected bumps in cents", () => {
  const order = buildOrder(["airfryer-90", "porcoes"]);

  assert.equal(order.totalCents, 3570);
  assert.deepEqual(
    order.items.map((item) => item.id),
    ["main", "airfryer-90", "porcoes"],
  );
});

test("rejects unknown and repeated bumps", () => {
  assert.throws(() => buildOrder(["not-a-product"]), TypeError);
  assert.throws(() => buildOrder(["porcoes", "porcoes"]), TypeError);
});

test("validates customer identity and creates PIX payer data", () => {
  const customer = validateCustomer({
    fullName: "  Maria   Silva ",
    email: "maria@example.com",
    document: "529.982.247-25",
  });
  const order = buildOrder(["temperos-50"]);
  const payload = buildPixPaymentPayload(order, customer, "order-reference");

  assert.equal(payload.transaction_amount, 27.8);
  assert.equal(payload.payment_method_id, "pix");
  assert.deepEqual(payload.payer.identification, {
    type: "CPF",
    number: "52998224725",
  });
  assert.equal(payload.external_reference, "order-reference");
});

test("rejects invalid customer documents before requesting a payment", () => {
  assert.throws(
    () =>
      validateCustomer({
        fullName: "Maria Silva",
        email: "maria@example.com",
        document: "123.456.789-00",
      }),
    InputError,
  );
});

test("shows all products with default delivery links and disables checkout without a token", async () => {
  await withEnvironment(
    {
      MERCADOPAGO_ACCESS_TOKEN: "",
      DELIVERY_URL_AIRFRYER: "",
    },
    async () => {
      const catalog = getPublicCatalog();

      assert.equal(catalog.checkoutReady, false);
      assert.deepEqual(
        catalog.products.map((item) => item.id),
        ["main", "airfryer-90", "temperos-50", "congelamento", "porcoes"],
      );
    },
  );
});

test("creates PIX from server prices and uses the client attempt reference idempotently", async () => {
  const previousFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(
      JSON.stringify({
        id: 12345,
        status: "pending",
        point_of_interaction: {
          transaction_data: {
            qr_code: "pix-code",
            qr_code_base64: "base64",
            ticket_url: "https://www.mercadopago.com.br/pix",
          },
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } },
    );
  };

  try {
    await withEnvironment(
      {
        MERCADOPAGO_ACCESS_TOKEN: "test-token",
        DELIVERY_URL_MAIN: "https://example.com/main",
        DELIVERY_URL_TEMPEROS: "https://example.com/temperos",
      },
      async () => {
        const result = await createPixPayment({
          reference: "11111111-1111-4111-8111-111111111111",
          fullName: "Maria Silva",
          email: "maria@example.com",
          document: "52998224725",
          bumpIds: ["temperos-50"],
        });

        assert.equal(result.paymentId, "12345");
        assert.equal(result.pixCode, "pix-code");
        assert.equal(request.url, "https://api.mercadopago.com/v1/payments");
        assert.equal(request.options.headers["X-Idempotency-Key"], result.reference);
        assert.equal(request.body.transaction_amount, 27.8);
        assert.equal(request.body.payment_method_id, "pix");
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("surfaces Mercado Pago error codes without echoing buyer details", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        error: "bad_request",
        cause: [
          {
            code: 2000,
            description:
              "Invalid payer maria@example.com with document 52998224725",
          },
        ],
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );

  try {
    await withEnvironment(
      { MERCADOPAGO_ACCESS_TOKEN: "test-token" },
      async () => {
        await assert.rejects(
          createPixPayment({
            reference: "11111111-1111-4111-8111-111111111111",
            fullName: "Maria Silva",
            email: "maria@example.com",
            document: "52998224725",
            bumpIds: [],
          }),
          (error) => {
            assert.match(error.message, /2000/);
            assert.doesNotMatch(error.message, /maria@example\.com/);
            assert.doesNotMatch(error.message, /52998224725/);
            return error instanceof ServiceError && error.statusCode === 502;
          },
        );
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("does not call Mercado Pago when a selected product has no delivery link", async () => {
  const previousFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("Payment API should not be called");
  };

  try {
    await withEnvironment(
      {
        MERCADOPAGO_ACCESS_TOKEN: "test-token",
        DELIVERY_URL_AIRFRYER: "http://invalid.example/main",
      },
      async () => {
        await assert.rejects(
          createPixPayment({
            reference: "11111111-1111-4111-8111-111111111111",
            fullName: "Maria Silva",
            email: "maria@example.com",
            document: "52998224725",
            bumpIds: ["airfryer-90"],
          }),
          (error) => error instanceof ServiceError && error.statusCode === 503,
        );
        assert.equal(called, false);
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("releases delivery only for an approved, matching PIX payment", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        id: 12345,
        status: "approved",
        currency_id: "BRL",
        payment_method_id: "pix",
        transaction_amount: 27.8,
        external_reference: "22222222-2222-4222-8222-222222222222",
        metadata: {
          source: "receita-de-panela-own-checkout",
          order_reference: "22222222-2222-4222-8222-222222222222",
          item_ids: "main,temperos-50",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  try {
    await withEnvironment(
      {
        MERCADOPAGO_ACCESS_TOKEN: "test-token",
        DELIVERY_URL_MAIN: "https://example.com/main",
        DELIVERY_URL_TEMPEROS: "https://example.com/temperos",
      },
      async () => {
        const result = await getPaymentStatus(
          "12345",
          "22222222-2222-4222-8222-222222222222",
        );

        assert.equal(result.status, "approved");
        assert.equal(result.deliveryReady, true);
        assert.deepEqual(
          result.deliveries.map((delivery) => delivery.id),
          ["main", "temperos-50"],
        );
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("does not release delivery for a payment that is still pending", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        id: 12345,
        status: "pending",
        currency_id: "BRL",
        payment_method_id: "pix",
        transaction_amount: 27.8,
        external_reference: "22222222-2222-4222-8222-222222222222",
        metadata: {
          source: "receita-de-panela-own-checkout",
          order_reference: "22222222-2222-4222-8222-222222222222",
          item_ids: "main,temperos-50",
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  try {
    await withEnvironment(
      {
        MERCADOPAGO_ACCESS_TOKEN: "test-token",
        DELIVERY_URL_MAIN: "https://example.com/main",
        DELIVERY_URL_TEMPEROS: "https://example.com/temperos",
      },
      async () => {
        const result = await getPaymentStatus(
          "12345",
          "22222222-2222-4222-8222-222222222222",
        );
        assert.deepEqual(result, { status: "pending" });
      },
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});
