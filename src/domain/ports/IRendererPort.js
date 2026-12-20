/**
 * Port: renderer contract for the island engine.
 */
export class IRendererPort {
    async init() { throw new Error('Not implemented'); }
    setAnimationLoop(_callback) { throw new Error('Not implemented'); }
    setSize(_width, _height) { throw new Error('Not implemented'); }
    setPixelRatio(_ratio) { throw new Error('Not implemented'); }
    dispose() { throw new Error('Not implemented'); }
}
