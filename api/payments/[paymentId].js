import { getPaymentStatus } from "../../lib/checkout-service.js";
import { handleApiError, sendJson, setSecurityHeaders } from "../../lib/http.js";

export default async function handler(request, response) {
  setSecurityHeaders(response);
  if (request.method !== "GET") {
    return sendJson(response, 405, { error: "Método não permitido." });
  }

  try {
    const url = new URL(request.url, "https://checkout.invalid");
    const paymentId =
      request.query?.paymentId || url.pathname.split("/").filter(Boolean).pop();
    const result = await getPaymentStatus(
      String(paymentId || ""),
      url.searchParams.get("reference"),
    );
    return sendJson(response, 200, result);
  } catch (error) {
    return handleApiError(response, error);
  }
}
