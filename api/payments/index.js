import { createPixPayment } from "../../lib/checkout-service.js";
import {
  handleApiError,
  readJsonBody,
  sendJson,
  setSecurityHeaders,
} from "../../lib/http.js";

export default async function handler(request, response) {
  setSecurityHeaders(response);
  if (request.method !== "POST") {
    return sendJson(response, 405, { error: "Método não permitido." });
  }

  try {
    const input = await readJsonBody(request);
    const payment = await createPixPayment(input);
    return sendJson(response, 201, payment);
  } catch (error) {
    return handleApiError(response, error);
  }
}
