const formatMoney = (cents) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);

const mainImage = document.querySelector("#main-product-image");
const mainTitle = document.querySelector("#offer-title");
const mainDescription = document.querySelector("#main-product-description");
const mainPrice = document.querySelector("#main-product-price");
const bumpContainer = document.querySelector("#order-bumps");
const summaryContainer = document.querySelector("#order-summary");
const orderTotal = document.querySelector("#order-total");
const form = document.querySelector("#customer-form");
const submitButton = document.querySelector("#submit-order");
const formMessage = document.querySelector("#form-message");
const paymentPanel = document.querySelector("#payment-panel");
const paymentStatus = document.querySelector("#payment-status");
const paymentMessage = document.querySelector("#payment-message");
const qrWrap = document.querySelector("#qr-wrap");
const qrImage = document.querySelector("#pix-qr");
const pixCode = document.querySelector("#pix-code");
const copyPixButton = document.querySelector("#copy-pix");
const copyMessage = document.querySelector("#copy-message");
const ticketLink = document.querySelector("#ticket-link");
const deliveryList = document.querySelector("#delivery-list");
const savedPaymentKey = "receita-panela-pix";
const attemptReferenceKey = "receita-panela-attempt";

let products = [];
let currentPayment = null;
let pollTimer = null;
let isCheckingPayment = false;
let checkoutReady = false;
let currentAttemptReference =
  sessionStorage.getItem(attemptReferenceKey) || crypto.randomUUID();

sessionStorage.setItem(attemptReferenceKey, currentAttemptReference);

function resetAttemptReference() {
  currentAttemptReference = crypto.randomUUID();
  sessionStorage.setItem(attemptReferenceKey, currentAttemptReference);
}

function showMessage(element, text) {
  element.textContent = text;
  element.hidden = false;
}

function clearMessage(element) {
  element.textContent = "";
  element.hidden = true;
}

function renderMainProduct(product) {
  mainImage.src = product.image;
  mainImage.alt = product.title;
  mainTitle.textContent = product.title;
  mainDescription.textContent = product.description;
  mainPrice.textContent = formatMoney(product.priceCents);
}

function renderBump(product) {
  const card = document.createElement("article");
  card.className = "extras-card";

  const image = document.createElement("img");
  image.src = product.image;
  image.alt = "";
  image.loading = "lazy";

  const copy = document.createElement("div");
  copy.className = "extras-copy";
  const title = document.createElement("h3");
  title.textContent = product.title;
  const description = document.createElement("p");
  description.textContent = product.description;
  const price = document.createElement("strong");
  price.textContent = formatMoney(product.priceCents);
  copy.append(title, description, price);

  const label = document.createElement("label");
  label.className = "extras-select";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.name = "bump";
  checkbox.value = product.id;
  checkbox.addEventListener("change", () => {
    resetAttemptReference();
    renderSummary();
  });
  const labelText = document.createElement("span");
  labelText.textContent = "Adicionar";
  label.append(checkbox, labelText);

  card.append(image, copy, label);
  bumpContainer.append(card);
}

function selectedItems() {
  const selectedIds = new Set(
    [...bumpContainer.querySelectorAll('input[name="bump"]:checked')].map(
      (input) => input.value,
    ),
  );
  return products.filter(
    (product) => product.kind === "main" || selectedIds.has(product.id),
  );
}

function renderSummary() {
  const items = selectedItems();
  summaryContainer.replaceChildren();
  for (const item of items) {
    const row = document.createElement("div");
    row.className = "summary-row";
    const name = document.createElement("span");
    name.textContent = item.title;
    const price = document.createElement("strong");
    price.textContent = formatMoney(item.priceCents);
    row.append(name, price);
    summaryContainer.append(row);
  }

  const total = items.reduce((sum, item) => sum + item.priceCents, 0);
  orderTotal.textContent = formatMoney(total);
  submitButton.textContent = `Gerar PIX de ${formatMoney(total)}`;
}

function updatePaymentStatus(status, className = "") {
  paymentStatus.textContent = status;
  paymentStatus.className = `payment-status${className ? ` ${className}` : ""}`;
}

function renderPayment(payment) {
  currentPayment = payment;
  paymentPanel.hidden = false;
  qrWrap.hidden = !payment.qrCodeBase64;
  if (payment.qrCodeBase64) {
    qrImage.src = `data:image/png;base64,${payment.qrCodeBase64}`;
  }
  pixCode.value = payment.pixCode || "";
  copyPixButton.disabled = !payment.pixCode;
  ticketLink.hidden = !payment.ticketUrl;
  if (payment.ticketUrl) ticketLink.href = payment.ticketUrl;
  paymentMessage.textContent = payment.pixCode
    ? "Escaneie o QR Code ou copie o código PIX abaixo."
    : payment.ticketUrl
      ? "Abra o link do Mercado Pago para visualizar as opções de pagamento."
      : "O Mercado Pago ainda não disponibilizou os dados do PIX.";
  updatePaymentStatus("Aguardando pagamento");
  paymentPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderDeliveries(deliveries) {
  deliveryList.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = "Pagamento confirmado — seus materiais estão prontos";
  deliveryList.append(heading);

  for (const delivery of deliveries) {
    const link = document.createElement("a");
    link.href = delivery.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `Abrir: ${delivery.title}`;
    deliveryList.append(link);
  }
  deliveryList.hidden = false;
}

async function checkPaymentStatus() {
  if (!currentPayment || isCheckingPayment) return;
  isCheckingPayment = true;

  try {
    const response = await fetch(
      `/api/payments/${encodeURIComponent(currentPayment.paymentId)}?reference=${encodeURIComponent(currentPayment.reference)}`,
      { cache: "no-store" },
    );
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Não foi possível consultar o pagamento.");
    }

    if (result.status === "approved") {
      updatePaymentStatus("Pagamento confirmado", "is-approved");
      if (result.deliveryReady) {
        renderDeliveries(result.deliveries);
      } else if (result.message) {
        showMessage(paymentMessage, result.message);
      }
      clearInterval(pollTimer);
      sessionStorage.removeItem(savedPaymentKey);
      resetAttemptReference();
      return;
    }

    if (["rejected", "cancelled", "refunded", "charged_back"].includes(result.status)) {
      updatePaymentStatus("Pagamento não aprovado", "is-failed");
      showMessage(
        paymentMessage,
        "O Mercado Pago não aprovou este PIX. Confira os dados e gere um novo pagamento.",
      );
      clearInterval(pollTimer);
      sessionStorage.removeItem(savedPaymentKey);
      resetAttemptReference();
      submitButton.disabled = false;
      return;
    }

    if (result.status === "expired") {
      updatePaymentStatus("PIX expirado", "is-failed");
      showMessage(paymentMessage, "Este PIX expirou. Gere um novo pagamento.");
      clearInterval(pollTimer);
      sessionStorage.removeItem(savedPaymentKey);
      resetAttemptReference();
      submitButton.disabled = false;
      return;
    }

    updatePaymentStatus("Aguardando pagamento");
  } catch (error) {
    updatePaymentStatus("Verificando pagamento");
    showMessage(paymentMessage, error.message);
  } finally {
    isCheckingPayment = false;
  }
}

function startPolling() {
  clearInterval(pollTimer);
  checkPaymentStatus();
  pollTimer = setInterval(checkPaymentStatus, 5000);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage(formMessage);
  clearMessage(copyMessage);
  submitButton.disabled = true;
  submitButton.textContent = "Gerando PIX...";

  const formData = new FormData(form);
  const bumpIds = [...bumpContainer.querySelectorAll('input[name="bump"]:checked')].map(
    (input) => input.value,
  );

  try {
    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: formData.get("fullName"),
        email: formData.get("email"),
        document: formData.get("document"),
        bumpIds,
        reference: currentAttemptReference,
      }),
    });
    const result = await response.json();

    if (!response.ok) {
      const detail = result.missingDelivery?.length
        ? ` Links que faltam: ${result.missingDelivery.join(", ")}.`
        : "";
      throw new Error(`${result.error || "Não foi possível gerar o PIX."}${detail}`);
    }

    sessionStorage.removeItem(attemptReferenceKey);
    sessionStorage.setItem(savedPaymentKey, JSON.stringify(result));
    renderPayment(result);
    startPolling();
  } catch (error) {
    showMessage(formMessage, error.message);
    submitButton.disabled = !checkoutReady;
    renderSummary();
  }
});

form
  .querySelectorAll('input:not([name="bump"])')
  .forEach((input) => input.addEventListener("input", resetAttemptReference));

copyPixButton.addEventListener("click", async () => {
  if (!pixCode.value) return;
  try {
    await navigator.clipboard.writeText(pixCode.value);
    showMessage(copyMessage, "Código PIX copiado.");
  } catch {
    pixCode.focus();
    pixCode.select();
    showMessage(copyMessage, "Selecione e copie o código PIX.");
  }
});

async function initialize() {
  try {
    const response = await fetch("/api/catalog", { cache: "no-store" });
    if (!response.ok) throw new Error("Não foi possível carregar a oferta.");
    const catalog = await response.json();
    products = catalog.products;
    checkoutReady = catalog.checkoutReady;

    const main = products.find((product) => product.kind === "main");
    if (!main) throw new Error("Produto principal não configurado.");
    renderMainProduct(main);
    products.filter((product) => product.kind === "bump").forEach(renderBump);
    renderSummary();
    if (!checkoutReady) {
      submitButton.disabled = true;
      showMessage(formMessage, catalog.message);
    }

    const saved = sessionStorage.getItem(savedPaymentKey);
    if (saved) {
      const payment = JSON.parse(saved);
      if (payment.paymentId && payment.reference) {
        renderPayment(payment);
        startPolling();
        submitButton.disabled = true;
      }
    }
  } catch (error) {
    showMessage(formMessage, error.message);
    submitButton.disabled = true;
  }
}

initialize();
