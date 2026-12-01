import { generateWebPath } from '../utils.js';
import { MissingDependencyError, ServiceError } from './errors.js';

const WORKSPACE_PREFIX = 'workspace:';

export class ShortLinkService {
    constructor(kv, options = {}) {
        this.kv = kv;
        this.options = options;
        this.workspaceWrites = new Set();
    }

    ensureKv() {
        if (!this.kv) {
            throw new MissingDependencyError('Short link service requires a KV store');
        }
        return this.kv;
    }

    async createShortLink(queryString, providedCode) {
        const kv = this.ensureKv();
        const shortCode = providedCode || generateWebPath();
        const ttl = this.options.shortLinkTtlSeconds;
        const putOptions = ttl ? { expirationTtl: ttl } : undefined;
        await kv.put(shortCode, queryString, putOptions);
        return shortCode;
    }

    async saveWorkspaceLink(code, queryString, previousQueryString, force = false) {
        if (this.workspaceWrites.has(code)) throw new ServiceError('Short code is in use', 409);
        this.workspaceWrites.add(code);
        try {
            const existing = await this.readShortLink(code);
            if (existing?.direct && existing.queryString === queryString) return code;
            if (!force && existing && existing.queryString !== previousQueryString && existing.queryString !== queryString) {
                throw new ServiceError('Short code is in use', 409);
            }
            return await this.createShortLink(WORKSPACE_PREFIX + queryString, code);
        } finally {
            this.workspaceWrites.delete(code);
        }
    }

    async readShortLink(code) {
        const value = await this.ensureKv().get(code);
        if (value == null) return null;
        const direct = value.startsWith(WORKSPACE_PREFIX);
        return { direct, queryString: direct ? value.slice(WORKSPACE_PREFIX.length) : value };
    }

    async resolveShortCode(code) {
        return (await this.readShortLink(code))?.queryString ?? null;
    }
}
