/**
 * Adapter: minimal MCP client (JSON-RPC 2.0 over HTTP) for the local server
 * exposed at /mcp (proxied by Vite to server/mcp-server.mjs).
 */
export class LocalMcpClient {
    constructor(url = '/mcp') {
        this.url = url;
        this.nextId = 1;
        this.initialized = false;
        this.sessionId = null;
    }

    async _rpc(method, params, notification = false) {
        const payload = { jsonrpc: '2.0', method, params };
        if (!notification) payload.id = this.nextId++;
        const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
        if (this.sessionId) headers['Mcp-Session-Id'] = this.sessionId;
        const res = await fetch(this.url, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
        });
        const sid = res.headers.get('Mcp-Session-Id');
        if (sid) this.sessionId = sid;
        if (notification || res.status === 202) return null;
        if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
        const data = await res.json();
        if (data.error) throw new Error(data.error.message || 'Error MCP');
        return data.result;
    }

    async init() {
        if (this.initialized) return;
        await this._rpc('initialize', {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'isla-3d-webgpu', version: '1.0.0' },
        });
        await this._rpc('notifications/initialized', {}, true);
        this.initialized = true;
    }

    /** Ask Qwen4 (via the MCP tool "decidir") what the woman should do. */
    async decide(text, state) {
        await this.init();
        const result = await this._rpc('tools/call', {
            name: 'decidir',
            arguments: { text, state },
        });
        const textOut = result?.content?.find?.((c) => c.type === 'text')?.text ?? '{}';
        if (result?.isError) throw new Error(textOut);
        try {
            return JSON.parse(result?.structuredContent ? JSON.stringify(result.structuredContent) : textOut);
        } catch {
            return { action: 'talk', target: 'centro', reply: textOut };
        }
    }
}
