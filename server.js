const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const AMFI_NAV_URL = "https://portal.amfiindia.com/spages/NAVAll.txt";
const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const ROOT = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (reqUrl.pathname === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }

  if (reqUrl.pathname === "/api/nav") {
    return proxyAmfi(res);
  }

  return serveStatic(reqUrl.pathname, res);
});

server.listen(PORT, () => {
  console.log(`AMFI Portfolio Tracker is running on port ${PORT}`);
});

async function proxyAmfi(res) {
  try {
    const response = await fetch(AMFI_NAV_URL, {
      headers: { "user-agent": "amfi-portfolio-tracker/1.0" },
      cache: "no-store",
    });

    if (!response.ok) {
      return sendJson(res, 502, {
        error: "amfi_fetch_failed",
        message: `AMFI returned HTTP ${response.status}`,
      });
    }

    const text = await response.text();
    res.writeHead(200, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    });
    res.end(text);
  } catch (error) {
    sendJson(res, 502, {
      error: "amfi_unreachable",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

function serveStatic(pathname, res) {
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const normalizedPath = path.normalize(safePath).replace(/^([.][.][/\\])+/, "");
  const filePath = path.join(ROOT, normalizedPath);

  if (!filePath.startsWith(ROOT)) {
    return sendNotFound(res);
  }

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      if (pathname !== "/index.html") {
        return serveStatic("/index.html", res);
      }
      return sendNotFound(res);
    }

    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";

    res.writeHead(200, { "content-type": contentType });
    fs.createReadStream(filePath).pipe(res);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendNotFound(res) {
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Not found");
}
