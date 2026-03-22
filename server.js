const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const ROOT = __dirname;

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
    try {
        if (req.method === "POST" && req.url === "/api/analyze-meal") {
            await handleAnalyzeMeal(req, res);
            return;
        }

        if (req.method === "GET") {
            await serveStatic(req, res);
            return;
        }

        sendJson(res, 405, { error: "Method not allowed." });
    } catch (error) {
        sendJson(res, 500, { error: error.message || "Internal server error." });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`Meal Macro Lens running at http://localhost:${PORT}`);
});

async function handleAnalyzeMeal(req, res) {
    if (!OPENAI_API_KEY) {
        sendJson(res, 500, { error: "OPENAI_API_KEY is not set on the server." });
        return;
    }

    const body = await readJson(req);
    const imageDataUrl = body?.imageDataUrl;
    const description = body?.description;
    const schema = body?.schema;

    if (!imageDataUrl || !description || !schema) {
        sendJson(res, 400, { error: "imageDataUrl, description, and schema are required." });
        return;
    }

    const openaiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${OPENAI_API_KEY}`
        },
        body: JSON.stringify({
            model: "gpt-4.1-mini",
            input: [
                {
                    role: "system",
                    content: [
                        {
                            type: "input_text",
                            text: "You estimate nutrition from a meal image and a short description. Return one visible serving. Provide realistic calories and macro estimates, and be explicit when uncertainty is high."
                        }
                    ]
                },
                {
                    role: "user",
                    content: [
                        {
                            type: "input_text",
                            text: `Estimate the calories and macros for this meal. User description: ${description}`
                        },
                        {
                            type: "input_image",
                            image_url: imageDataUrl
                        }
                    ]
                }
            ],
            text: {
                format: {
                    type: "json_schema",
                    name: "meal_nutrition",
                    schema
                }
            }
        })
    });

    const payload = await openaiResponse.json();

    if (!openaiResponse.ok) {
        sendJson(res, openaiResponse.status, {
            error: payload?.error?.message || "OpenAI request failed."
        });
        return;
    }

    const responseText = extractResponseText(payload);

    if (!responseText) {
        sendJson(res, 502, { error: "The model response was empty." });
        return;
    }

    sendJson(res, 200, { result: JSON.parse(responseText) });
}

async function serveStatic(req, res) {
    const requestPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const decodedPath = decodeURIComponent(requestPath);
    const safePath = path.normalize(decodedPath)
        .replace(/^([\/\\])+/, "")
        .replace(/^(\.\.[\/\\])+/, "");
    const filePath = path.join(ROOT, safePath);

    if (!filePath.startsWith(ROOT)) {
        sendJson(res, 403, { error: "Forbidden." });
        return;
    }

    fs.readFile(filePath, (error, data) => {
        if (error) {
            if (error.code === "ENOENT") {
                sendJson(res, 404, { error: "Not found." });
                return;
            }

            sendJson(res, 500, { error: "Could not read file." });
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
            "Cache-Control": "no-cache"
        });
        res.end(data);
    });
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        let body = "";

        req.on("data", (chunk) => {
            body += chunk;
            if (body.length > 10 * 1024 * 1024) {
                reject(new Error("Request body too large."));
                req.destroy();
            }
        });

        req.on("end", () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch {
                reject(new Error("Invalid JSON body."));
            }
        });

        req.on("error", reject);
    });
}

function sendJson(res, statusCode, payload) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8"
    });
    res.end(JSON.stringify(payload));
}

function extractResponseText(payload) {
    if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
        return payload.output_text;
    }

    if (!Array.isArray(payload?.output)) {
        return "";
    }

    const textParts = [];

    for (const item of payload.output) {
        if (!Array.isArray(item?.content)) {
            continue;
        }

        for (const content of item.content) {
            if (typeof content?.text === "string" && content.text.trim()) {
                textParts.push(content.text);
            }
        }
    }

    return textParts.join("").trim();
}
