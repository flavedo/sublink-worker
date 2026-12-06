import { describe, expect, it, vi } from 'vitest';
import yaml from 'js-yaml';
import { createApp } from '../src/app/createApp.jsx';
import { MemoryKVAdapter } from '../src/adapters/kv/memoryKv.js';
import { decodeBase64, encodeBase64 } from '../src/utils.js';

const HONG_KONG = '🇭🇰 [IPLC-移动优化-香港2] ✨ 2x';
const HONG_KONG_SHORT = '香港 2 · IPLC/移动 · 2×';
const TAIWAN = '🇹🇼 [直连-动态IP-家宽-台湾1] ✨ 1x';
const TAIWAN_SHORT = '台湾 1 · 直连/动态家宽 · 1×';
const RESIDENTIAL = '🇭🇰 [直连-香港-动态家宽-IP] ✨ 1x';
const RESIDENTIAL_SHORT = '香港 · 直连/动态家宽 · 1×';
const NAMES = [
    HONG_KONG, TAIWAN, '流量优化-新加坡', '⚠️ 剩余流量：20 GB', '【到期时间】2027-01-01',
    '- [重要提示]请更新订阅', '- [订阅商] ✨ 国内:portal.example.com',
    '- [资源服]✨ https://media.example.com:443', 'Provider A Promotion',
    '@有效期2027-01-06', '@剩余流量80G',
];

const shareLink = (name, index) => `ss://YWVzLTEyOC1nY206dGVzdA@s${index}.example.com:443#${encodeURIComponent(name)}`;
const config = NAMES.map(shareLink).join('\n');

describe('Subscription node presentation', () => {
    it('leaves existing links unchanged and applies each switch independently', async () => {
        const app = createApp({ logger: console });
        for (const [option, expected] of [
            [{}, { nodes: NAMES }],
            [{ filter_notices: 'true', notice_keywords: 'provider a promotion' }, { nodes: NAMES.slice(0, 3) }],
            [{ compact_names: 'true' }, {
                nodes: NAMES,
                nodeLabels: {
                    [HONG_KONG]: HONG_KONG_SHORT,
                    [TAIWAN]: TAIWAN_SHORT,
                    [NAMES[4]]: '到期时间2027-01-01',
                    [NAMES[5]]: '重要提示请更新订阅',
                    [NAMES[6]]: '订阅商 ✨ 国内:portal.example.com',
                    [NAMES[7]]: '资源服✨ https://media.example.com:443',
                },
            }],
        ]) {
            const response = await app.request(`/nodes?${new URLSearchParams({ config, ...option })}`);
            expect(await response.json()).toEqual(expected);
        }
    });

    it('uses the original selections and publishes the same labels through all four short links', async () => {
        const kv = new MemoryKVAdapter();
        const app = createApp({ kv, logger: console });
        const query = new URLSearchParams({
            config,
            selectedRules: JSON.stringify(['Youtube']),
            filter_notices: 'true',
            compact_names: 'true',
            notice_keywords: 'provider a PROMOTION\nother notice',
            selectNodes: HONG_KONG,
            manualNodes: TAIWAN,
        });
        await kv.put('mobile', `?${query}`);

        const readShortLink = async prefix => {
            const redirect = await app.request(`http://localhost/${prefix}/mobile`);
            expect(redirect.status).toBe(302);
            const result = await app.request(redirect.headers.get('location'));
            expect(result.status).toBe(200);
            return result;
        };

        const names = [HONG_KONG_SHORT, TAIWAN_SHORT, NAMES[2]];
        const clash = yaml.load(await (await readShortLink('c')).text());
        expect(clash.proxies.map(proxy => proxy.name)).toEqual(names);
        expect(clash['proxy-groups'].find(group => group.type === 'url-test').proxies).toEqual([HONG_KONG_SHORT]);
        expect(clash['proxy-groups'].find(group => group.name.includes('YouTube')).proxies.filter(name => names.includes(name)))
            .toEqual([TAIWAN_SHORT]);

        const singbox = await (await readShortLink('b')).json();
        expect(singbox.outbounds.filter(proxy => proxy.server).map(proxy => proxy.tag)).toEqual(names);
        expect(singbox.outbounds.find(group => group.type === 'urltest').outbounds).toEqual([HONG_KONG_SHORT]);

        const surge = await readShortLink('s');
        expect(surge.headers.has('subscription-userinfo')).toBe(false);
        const surgeText = await surge.text();
        const proxySection = surgeText.split('[Proxy]\n')[1].split('[Proxy Group]')[0];
        expect(names.every(name => proxySection.includes(`${name} = ss,`))).toBe(true);
        expect(proxySection).not.toContain('剩余流量');

        const xray = decodeBase64(await (await readShortLink('x')).text()).split('\n');
        expect(xray).toEqual(names.map(shareLink));
    });

    it('removes decorations even from names outside the known route naming patterns', async () => {
        const names = ['- 🇯🇵 Japan 03', '🇸🇬 ［实验节点］ ✨ 1x', '[🇺🇸 US test]', '🇩🇪'];
        const app = createApp({ logger: console });
        const query = new URLSearchParams({ config: names.map(shareLink).join('\n'), compact_names: 'true' });
        const response = await app.request(`/nodes?${query}`);
        expect((await response.json()).nodeLabels).toEqual({
            [names[0]]: 'Japan 03', [names[1]]: '实验节点 ✨ 1x', [names[2]]: 'US test', [names[3]]: '节点',
        });
    });

    it('keeps compact names unique and rewrites the VMess embedded name', async () => {
        const original = `vmess://${encodeBase64(JSON.stringify({ ps: RESIDENTIAL, add: 'vmess.example.com' }))}`;
        const input = [original, shareLink(RESIDENTIAL_SHORT, 1)].join('\n');
        const app = createApp({ logger: console });
        const response = await app.request(`/xray?${new URLSearchParams({ config: input, compact_names: 'true' })}`);
        const [vmess, ss] = decodeBase64(await response.text()).split('\n');
        expect(JSON.parse(decodeBase64(vmess.slice(8)))).toEqual({ ps: `${RESIDENTIAL_SHORT} (2)`, add: 'vmess.example.com' });
        expect(ss).toBe(shareLink(RESIDENTIAL_SHORT, 1));
    });

    it('expands a local Clash short link into original node links without dropping other inputs', async () => {
        const kv = new MemoryKVAdapter();
        const app = createApp({ kv, logger: console });
        const upstream = 'https://provider.example.test/subscription';
        const parsedLink = shareLink(HONG_KONG, 1);
        const existingLink = shareLink(TAIWAN, 2);
        await kv.put('openwrt-test', 'workspace:?' + new URLSearchParams({ config: upstream, compact_names: 'true' }));
        const request = (config) => app.request('/expand-subscription', {
            method: 'POST',
            body: new URLSearchParams({ config, ua: 'test-agent' })
        });
        const upstreamFetch = vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(new Response(encodeBase64(parsedLink + '\nignored text')))
            .mockResolvedValueOnce(new Response('proxies: []'));

        try {
            const input = `http://localhost/c/openwrt-test\n${existingLink}`;
            const expanded = await request(input);
            expect(expanded.status).toBe(200);
            expect(expanded.headers.get('cache-control')).toBe('no-store');
            expect(await expanded.text()).toBe(parsedLink + '\n' + existingLink);
            expect(upstreamFetch).toHaveBeenCalledWith(upstream, expect.objectContaining({
                headers: { 'User-Agent': 'test-agent' }
            }));
            expect((await request(input)).status).toBe(422);
        } finally {
            upstreamFetch.mockRestore();
        }
    });

    it('expands Base64 subscription content into individual node links', async () => {
        const app = createApp({ logger: console });
        const links = [shareLink('First node', 1), shareLink('Second node', 2)];
        const response = await app.request('/expand-subscription', {
            method: 'POST',
            body: new URLSearchParams({ config: encodeBase64(links.join('\n')) })
        });

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.text()).toBe(links.join('\n'));
    });

    it('reports subscriptions that reject the Worker network', async () => {
        const app = createApp({ logger: console });
        const upstreamFetch = vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(new Response('{"error":"AUTH_FAIL"}', { status: 403 }));

        try {
            const response = await app.request('/expand-subscription', {
                method: 'POST',
                body: new URLSearchParams({
                    config: 'https://provider.example.test/restricted',
                    ua: 'test-agent'
                })
            });
            expect(response.status).toBe(403);
            expect(await response.text()).toBe('Subscription source rejected the current network');
        } finally {
            upstreamFetch.mockRestore();
        }
    });
});
