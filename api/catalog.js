import { getPublicCatalog } from "../lib/checkout-service.js";
import { handleApiError, sendJson, setSecurityHeaders } from "../lib/http.js";

export default async function handler(request, response) {
  setSecurityHeaders(response);
  if (request.method !== "GET") {
    return sendJson(response, 405, { error: "Método não permitido." });
  }

  try {
    return sendJson(response, 200, getPublicCatalog());
  } catch (error) {
    return handleApiError(response, error);
  }
}
