/**
 * Local MCP server (Streamable HTTP, JSON-RPC 2.0) for the island woman.
 * Exposes the tool "decidir": it asks the local Qwen4 model (PolyStrata
 * OpenAI-compatible endpoint) what the woman should do: walk to a landmark,
 * stop, or talk. Runs on 127.0.0.1:8765 by default.
 *
 * Env: MCP_PORT (8765), POLYSTRATA_URL (http://127.0.0.1:8081),
 *      QWEN_MODEL (qwen4-vision).
 */
import http from 'node:http';

const PORT = Number(process.env.MCP_PORT || 8765);
const POLYSTRATA_URL = (process.env.POLYSTRATA_URL || 'http://127.0.0.1:8081').replace(/\/$/, '');
const MODEL = process.env.QWEN_MODEL || 'qwen4-vision';

const SYSTEM_PROMPT = `Eres una mujer joven que vive en una isla 3D con una casa, una iglesia en la cima, un faro y una playa.
Controlas sus acciones. Responde SOLO con un objeto JSON válido, sin texto extra:
{"action":"walk"|"stop"|"talk","target":"casa"|"iglesia"|"faro"|"centro","reply":"frase corta en español"}
Reglas:
- "walk": camina hacia "target" (casa, iglesia, faro o centro de la isla).
- "stop": se queda quieta.
- "talk": se queda quieta y conversa.
- "reply" es lo que dice en voz alta (máx. 30 palabras), en español, con carácter cercano.`;

const TOOLS = [
    {
        name: 'decidir',
        description: 'Pide a Qwen4 local una decisión para la mujer de la isla (caminar, parar o hablar) a partir de lo que dice el usuario y su estado.',
        inputSchema: {
            type: 'object',
            properties: {
                text: { type: 'string', description: 'Lo que ha dicho el usuario.' },
                state: { type: 'string', description: 'Estado actual de la mujer (posición, quieta o caminando).' },
            },
            required: ['text'],
        },
    },
];

function extractJson(raw) {
    if (!raw) return null;
    let s = String(raw).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch { return null; }
}

async function askQwen(text, state) {
    const res = await fetch(`${POLYSTRATA_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: MODEL,
            reasoning_effort: 'none',
            max_tokens: 220,
            temperature: 0.7,
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: `Usuario dice: ${text}\nEstado actual: ${state || 'quieta en la isla'}.\n¿Qué haces?` },
            ],
        }),
    });
    if (!res.ok) throw new Error(`PolyStrata HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content ?? '';
    const parsed = extractJson(raw) || {};
    const action = ['walk', 'stop', 'talk'].includes(parsed.action) ? parsed.action : 'talk';
    const targets = ['casa', 'iglesia', 'faro', 'centro'];
    const target = targets.includes(parsed.target) ? parsed.target : 'centro';
    const reply = typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 240)
        : 'Ahora mismo no sé qué decir.';
    return { action, target, reply };
}

function rpcResult(id, result) {
    return { jsonrpc: '2.0', id, result };
}

function rpcError(id, code, message) {
    return { jsonrpc: '2.0', id, error: { code, message } };
}

async function handleRpc(msg) {
    const { id, method, params } = msg;
    if (method === 'initialize') {
        return rpcResult(id, {
            protocolVersion: params?.protocolVersion || '2025-03-26',
            capabilities: { tools: {} },
            serverInfo: { name: 'isla-mujer-mcp', version: '1.0.0' },
        });
    }
    if (method === 'tools/list') return rpcResult(id, { tools: TOOLS });
    if (method === 'tools/call') {
        const name = params?.name;
        if (name !== 'decidir') return rpcError(id, -32602, `Herramienta desconocida: ${name}`);
        const args = params?.arguments || {};
        try {
            const decision = await askQwen(String(args.text || ''), args.state);
            return rpcResult(id, {
                content: [{ type: 'text', text: JSON.stringify(decision) }],
                structuredContent: decision,
            });
        } catch (err) {
            return rpcResult(id, {
                isError: true,
                content: [{ type: 'text', text: `Error al consultar Qwen4: ${err.message}` }],
            });
        }
    }
    if (method === 'ping') return rpcResult(id, {});
    if (id === undefined) return null; // notifications
    return rpcError(id, -32601, `Método no encontrado: ${method}`);
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ name: 'isla-mujer-mcp', model: MODEL, endpoint: POLYSTRATA_URL }));
        return;
    }
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    let body = '';
    for await (const chunk of req) body += chunk;
    let payload;
    try { payload = JSON.parse(body || '{}'); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(rpcError(null, -32700, 'JSON inválido')));
        return;
    }
    const messages = Array.isArray(payload) ? payload : [payload];
    const out = [];
    for (const msg of messages) {
        const r = await handleRpc(msg);
        if (r) out.push(r);
    }
    if (out.length === 0) { res.writeHead(202).end(); return; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Array.isArray(payload) ? out : out[0]));
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`[mcp] mujer isla en http://127.0.0.1:${PORT}/mcp → Qwen4 ${POLYSTRATA_URL} (${MODEL})`);
});
