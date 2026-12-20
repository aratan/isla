/**
 * Application: tiny decoupled event bus (domain:action names).
 */
export class EventBus {
    constructor() {
        this._listeners = new Map();
    }

    on(type, handler) {
        if (!this._listeners.has(type)) this._listeners.set(type, new Set());
        this._listeners.get(type).add(handler);
        return () => this.off(type, handler);
    }

    off(type, handler) {
        this._listeners.get(type)?.delete(handler);
    }

    emit(type, payload) {
        this._listeners.get(type)?.forEach((handler) => handler(payload));
    }

    clear() {
        this._listeners.clear();
    }
}
