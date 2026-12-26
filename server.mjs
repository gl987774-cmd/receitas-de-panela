import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import catalogHandler from "./api/catalog.js";
import createPaymentHandler from "./api/payments/index.js";
import paymentStatusHandler from "./api/payments/[paymentId].js";
import { sendJson, setSecurityHeaders } from "./lib/http.js";

const publicDirectory = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "public",
);
const port = Number(process.env.PORT || 3000);
const staticFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/checkout", "checkout.html"],
  ["/checkout/", "checkout.html"],
  ["/checkout.html", "checkout.html"],
  ["/checkout.css", "checkout.css"],
  ["/checkout.js", "checkout.js"],
  ["/sales-page.js", "sales-page.js"],
]);

async function serveStatic(response, fileName) {
  const contents = await readFile(path.join(publicDirectory, fileName));
  const contentType = fileName.endsWith(".html")
    ? "text/html; charset=utf-8"
    : fileName.endsWith(".css")
      ? "text/css; charset=utf-8"
      : "text/javascript; charset=utf-8";
  response.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(contents);
}

const server = createServer(async (request, response) => {
  setSecurityHeaders(response);
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

  try {
    const fileName = staticFiles.get(url.pathname);
    if (request.method === "GET" && fileName) {
      return await serveStatic(response, fileName);
    }
    if (url.pathname === "/api/catalog") {
      return await catalogHandler(request, response);
    }
    if (url.pathname === "/api/payments" || url.pathname === "/api/payments/") {
      return await createPaymentHandler(request, response);
    }
    if (/^\/api\/payments\/\d+$/.test(url.pathname)) {
      return await paymentStatusHandler(request, response);
    }
    if (request.method === "GET" && url.pathname === "/healthz") {
      return sendJson(response, 200, { status: "ok" });
    }

    sendJson(response, 404, { error: "Rota não encontrada." });
  } catch (error) {
    console.error("Falha no servidor local:", error.message);
    sendJson(response, 500, { error: "Erro interno no checkout." });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Checkout local disponível em http://localhost:${port}/checkout`);
});
