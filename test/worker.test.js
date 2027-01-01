import { describe, it, expect, vi } from 'vitest';
import yaml from 'js-yaml';
import { createApp } from '../src/app/createApp.jsx';
import { MemoryKVAdapter } from '../src/adapters/kv/memoryKv.js';

const createTestApp = (overrides = {}) => {
    const runtime = {
        kv: overrides.kv ?? new MemoryKVAdapter(),
        assetFetcher: overrides.assetFetcher ?? null,
        logger: console,
        config: {
            configTtlSeconds: 60,
            shortLinkTtlSeconds: null,
            ...(overrides.config || {})
        }
    };
    return createApp(runtime);
};

describe('Worker', () => {
    it('GET / returns HTML', async () => {
        const app = createTestApp();
        const res = await app.request('http://localhost/');
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toContain('text/html');
        const text = await res.text();
        expect(text).toContain('Sublink Worker');
        expect(text).not.toContain('x-model="rejectQuic"');
    });

    it('GET /singbox returns JSON', async () => {
        const app = createTestApp();
        const config = 'vmess://ew0KICAidiI6ICIyIiwNCiAgInBzIjogInRlc3QiLA0KICAiYWRkIjogIjEuMS4xLjEiLA0KICAicG9ydCI6ICI0NDMiLA0KICAiaWQiOiAiYWRkNjY2NjYtODg4OC04ODg4LTg4ODgtODg4ODg4ODg4ODg4IiwNCiAgImFpZCI6ICIwIiwNCiAgInNjeSI6ICJhdXRvIiwNCiAgIm5ldCI6ICJ3cyIsDQogICJ0eXBlIjogIm5vbmUiLA0KICAiaG9zdCI6ICIiLA0KICAicGF0aCI6ICIvIiwNCiAgInRscyI6ICJ0bHMiDQp9';
        const res = await app.request(`http://localhost/singbox?config=${encodeURIComponent(config)}`);
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toContain('application/json');
        const json = await res.json();
        expect(json).toHaveProperty('outbounds');
    });

    it('GET /singbox returns legacy config for sing-box 1.11 UA', async () => {
        const app = createTestApp();
        const config = 'vmess://ew0KICAidiI6ICIyIiwNCiAgInBzIjogInRlc3QiLA0KICAiYWRkIjogIjEuMS4xLjEiLA0KICAicG9ydCI6ICI0NDMiLA0KICAiaWQiOiAiYWRkNjY2NjYtODg4OC04ODg4LTg4ODgtODg4ODg4ODg4ODg4IiwNCiAgImFpZCI6ICIwIiwNCiAgInNjeSI6ICJhdXRvIiwNCiAgIm5ldCI6ICJ3cyIsDQogICJ0eXBlIjogIm5vbmUiLA0KICAiaG9zdCI6ICIiLA0KICAicGF0aCI6ICIvIiwNCiAgInRscyI6ICJ0bHMiDQp9';
        const res = await app.request(`http://localhost/singbox?config=${encodeURIComponent(config)}`, {
            headers: {
                'User-Agent': 'SFI/1.12.2 (Build 2; sing-box 1.11.4; language zh_CN)'
            }
        });
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json?.dns?.servers?.[0]).toHaveProperty('address');
        expect(json?.dns?.servers?.[0]).not.toHaveProperty('type');
        expect(json?.route).not.toHaveProperty('default_domain_resolver');
    });

    it('GET /singbox returns 1.12+ config for sing-box 1.12 UA', async () => {
        const app = createTestApp();
        const config = 'vmess://ew0KICAidiI6ICIyIiwNCiAgInBzIjogInRlc3QiLA0KICAiYWRkIjogIjEuMS4xLjEiLA0KICAicG9ydCI6ICI0NDMiLA0KICAiaWQiOiAiYWRkNjY2NjYtODg4OC04ODg4LTg4ODgtODg4ODg4ODg4ODg4IiwNCiAgImFpZCI6ICIwIiwNCiAgInNjeSI6ICJhdXRvIiwNCiAgIm5ldCI6ICJ3cyIsDQogICJ0eXBlIjogIm5vbmUiLA0KICAiaG9zdCI6ICIiLA0KICAicGF0aCI6ICIvIiwNCiAgInRscyI6ICJ0bHMiDQp9';
        const res = await app.request(`http://localhost/singbox?config=${encodeURIComponent(config)}`, {
            headers: {
                'User-Agent': 'SFA/1.12.12 (587; sing-box 1.12.12; language zh_Hans_CN)'
            }
        });
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json?.dns?.servers?.[0]).toHaveProperty('type');
        expect(json?.dns?.servers?.[0]).not.toHaveProperty('address');
        expect(json?.route).toHaveProperty('default_domain_resolver', 'dns_resolver');
    });

    it('GET /clash returns YAML', async () => {
        const app = createTestApp();
        const config = 'vmess://ew0KICAidiI6ICIyIiwNCiAgInBzIjogInRlc3QiLA0KICAiYWRkIjogIjEuMS4xLjEiLA0KICAicG9ydCI6ICI0NDMiLA0KICAiaWQiOiAiYWRkNjY2NjYtODg4OC04ODg4LTg4ODgtODg4ODg4ODg4ODg4IiwNCiAgImFpZCI6ICIwIiwNCiAgInNjeSI6ICJhdXRvIiwNCiAgIm5ldCI6ICJ3cyIsDQogICJ0eXBlIjogIm5vbmUiLA0KICAiaG9zdCI6ICIiLA0KICAicGF0aCI6ICIvIiwNCiAgInRscyI6ICJ0bHMiDQp9';
        const res = await app.request(`http://localhost/clash?config=${encodeURIComponent(config)}`);
        expect(res.status).toBe(200);
        // Clash builder returns text/yaml
        expect(res.headers.get('content-type')).toContain('text/yaml');
        const text = await res.text();
        expect(text).toContain('proxies:');
    });

    it('rejects UDP 443 outside the domestic domain ruleset in Clash subscriptions', async () => {
        const app = createTestApp();
        const params = new URLSearchParams({
            config: 'ss://YWVzLTEyOC1nY206dGVzdA@example.com:443#Test',
            selectedRules: '["Apple","ChatGPT","PCDN"]'
        });
        const baseline = await app.request('/clash?' + params);
        expect(baseline.status).toBe(200);
        const config = yaml.load(await baseline.text());
        const quicRule = 'AND,((NETWORK,UDP),(DST-PORT,443),(NOT,((RULE-SET,cn))),(NOT,((RULE-SET,cn-ip)))),REJECT';
        expect(config.rules[0]).toBe(quicRule);
        expect(config['rule-providers'].cn.behavior).toBe('domain');
        expect(config['rule-providers']['cn-ip'].behavior).toBe('ipcidr');
        expect(config.rules).toContain('DOMAIN-SUFFIX,mcdn.bilivideo.cn,REJECT');
        expect(config.rules).toContain('DOMAIN-SUFFIX,upos-sz-302ppio.bilivideo.com,REJECT');
        expect(config.rules).toContain('DOMAIN-SUFFIX,paigslb.com,REJECT');
        expect(config.rules).toContain('DOMAIN-SUFFIX,hcdn.qiyi.com,REJECT');
        expect(config.dns['use-hosts']).toBe(true);
        expect(config.hosts['+.mcdn.bilivideo.cn']).toBe('127.0.0.1');
        expect(config.hosts['+.upos-sz-302ppio.bilivideo.com']).toBe('127.0.0.1');
        expect(config.hosts['+.paigslb.com']).toBe('127.0.0.1');
        expect(config.rules).toContainEqual(expect.stringMatching(/^RULE-SET,apple,/));
        expect(config.rules).toContainEqual(expect.stringMatching(/^RULE-SET,openai,/));

        // Existing short links may still carry the retired toggle.
        params.set('reject_quic', 'true');
        const save = await app.request('/shorten-v2', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shortCode: 'quic-test', queryString: '?' + params })
        });
        expect(save.status).toBe(200);

        const response = await app.request('/c/quic-test');
        expect(response.status).toBe(200);
        expect(yaml.load(await response.text()).rules).toEqual(config.rules);

        const legacy = await app.request('/clash?' + params, {
            headers: { 'User-Agent': 'Clash/1.0' }
        });
        expect(legacy.status).toBe(200);
        expect(yaml.load(await legacy.text()).rules).toEqual(config.rules.slice(1));
    });

    it('GET /shorten-v2 returns short code', async () => {
        const url = 'http://example.com';
        const kvMock = {
            put: vi.fn(async () => {}),
            get: vi.fn(async () => null),
            delete: vi.fn(async () => {})
        };
        const app = createTestApp({ kv: kvMock });
        const res = await app.request(`http://localhost/shorten-v2?url=${encodeURIComponent(url)}`);
        expect(res.status).toBe(200);
        const text = await res.text();
        expect(text).toBeTruthy();
        expect(kvMock.put).toHaveBeenCalled();
    });

    it('saves large workspace subscriptions and serves their short links directly', async () => {
        const app = createTestApp();
        const source = Array.from({ length: 200 }, (_, index) =>
            'vless://00000000-0000-4000-8000-000000000001@example.test:443?security=tls#Node-' + index
        ).join('\n');
        const params = new URLSearchParams({ config: source, include_priority_select: 'true' });
        expect(params.toString().length).toBeGreaterThan(16000);

        const preview = await app.request('http://localhost/nodes', { method: 'POST', body: params });
        expect((await preview.json()).nodes).toHaveLength(200);

        const save = (queryString, previousQueryString) => app.request('http://localhost/shorten-v2', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shortCode: 'workspace-test', queryString, previousQueryString })
        });
        const original = '?' + params.toString();
        const result = await save(original);
        expect(result.status).toBe(200);
        expect(await result.text()).toBe('workspace-test');
        for (const prefix of ['x', 'c', 'b', 's']) {
            const subscription = await app.request('http://localhost/' + prefix + '/workspace-test');
            expect(subscription.status).toBe(200);
            expect(subscription.headers.has('location')).toBe(false);
            await subscription.text();
        }

        const replacement = '?' + new URLSearchParams({ config: source.split('\n')[0] }).toString();
        expect((await save(replacement)).status).toBe(409);
        expect((await save(replacement, original)).status).toBe(200);
        expect((await save(replacement, original)).status).toBe(200);
        const resolved = await app.request('http://localhost/resolve?url=http://localhost/c/workspace-test');
        expect(new URL((await resolved.json()).originalUrl).search).toBe(replacement);
    });

    it('overwrites an occupied short code only with an explicit force flag', async () => {
        const app = createTestApp();
        const save = (body) => app.request('http://localhost/shorten-v2', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const first = '?' + new URLSearchParams({ config: 'first source' }).toString();
        const second = '?' + new URLSearchParams({ config: 'second source' }).toString();

        expect((await save({ shortCode: 'force-test', queryString: first })).status).toBe(200);
        expect((await save({ shortCode: 'force-test', queryString: second })).status).toBe(409);
        expect((await save({ shortCode: 'force-test', queryString: second, force: 'yes' })).status).toBe(400);

        const forced = await save({ shortCode: 'force-test', queryString: second, force: true });
        expect(forced.status).toBe(200);
        expect(await forced.text()).toBe('force-test');
        const resolved = await app.request('http://localhost/resolve?url=http://localhost/c/force-test');
        expect(new URL((await resolved.json()).originalUrl).search).toBe(second);
    });
});
