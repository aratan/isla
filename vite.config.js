import { defineConfig } from 'vite';

// Local services used by the app (run on this machine):
// - /mcp  -> MCP server (server/mcp-server.mjs) -> Qwen4 via PolyStrata
const proxy = {
    '/mcp': {
        target: 'http://127.0.0.1:8765',
        changeOrigin: true,
    },
};

export default defineConfig({
    server: { proxy },
    preview: { proxy },
});
