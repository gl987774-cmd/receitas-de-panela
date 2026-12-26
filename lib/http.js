import { InputError } from "./validation.js";
import { ServiceError } from "./checkout-service.js";

export function setSecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  );
}

export function sendJson(response, status, body) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.end(JSON.stringify(body));
}

export async function readJsonBody(request) {
  if (request.body !== undefined) {
    if (typeof request.body === "string") {
      try {
        return JSON.parse(request.body);
      } catch {
        throw new InputError("Dados da requisição inválidos.");
      }
    }
    if (request.body && typeof request.body === "object") return request.body;
    throw new InputError("Dados da requisição inválidos.");
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16_384) {
      throw new InputError("Requisição muito grande.");
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("Dados da requisição inválidos.");
  }
}

export function handleApiError(response, error) {
  if (error instanceof InputError) {
    return sendJson(response, 400, { error: error.message });
  }
  if (error instanceof ServiceError) {
    return sendJson(response, error.statusCode, { error: error.message });
  }
  console.error("Falha inesperada na API do checkout:", error.message);
  return sendJson(response, 500, {
    error: "Ocorreu um erro interno. Tente novamente mais tarde.",
  });
}
