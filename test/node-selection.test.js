import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import { ClashConfigBuilder } from '../src/builders/ClashConfigBuilder.js';
import { SingboxConfigBuilder } from '../src/builders/SingboxConfigBuilder.js';
import { SurgeConfigBuilder } from '../src/builders/SurgeConfigBuilder.js';
import { generateSubconverterConfig } from '../src/config/subconverterConfig.js';
import { createApp } from '../src/app/createApp.jsx';
import { MemoryKVAdapter } from '../src/adapters/kv/memoryKv.js';
import { encodeBase64 } from '../src/utils.js';

const SAMPLE_NODES = `
ss://YWVzLTEyOC1nY206cGFzc3dvcmQ@1.1.1.1:1001#Node-A
ss://YWVzLTEyOC1nY206cGFzc3dvcmQ@1.1.1.2:1002#Node-B
ss://YWVzLTEyOC1nY206cGFzc3dvcmQ@1.1.1.3:1003#Node-C
`;

const createTestApp = (kv = new MemoryKVAdapter()) => {
    return createApp({
        kv,
        assetFetcher: null,
        logger: console,
        config: { configTtlSeconds: 60 }
    });
};

describe('Node Selection (Auto Select vs Manual Select)', () => {
    describe('ClashConfigBuilder', () => {
        it('uses selectNodes for Auto Select and manualNodes for type: select groups', async () => {
            const builder = new ClashConfigBuilder(
                SAMPLE_NODES,
                ['Google'],
                [],
                null,
                'zh-CN',
                'test-ua',
                false,
                null,
                null,
                true, // includeAutoSelect
                false,
                true, // includePrioritySelect
                ['Node-A', 'Node-B'], // selectNodes (auto select)
                ['Node-B', 'Node-C']  // manualNodes (manual select)
            );
            const yamlText = await builder.build();
            const config = yaml.load(yamlText);

            // Auto Select (url-test) should only have Node-A and Node-B
            const autoGroup = config['proxy-groups'].find(g => g.type === 'url-test');
            expect(autoGroup).toBeDefined();
            expect(autoGroup.proxies).toContain('Node-A');
            expect(autoGroup.proxies).toContain('Node-B');
            expect(autoGroup.proxies).not.toContain('Node-C');

            // Node Select (type: select) should only contain manual nodes (Node-B, Node-C)
            const nodeSelectGroup = config['proxy-groups'].find(g => g.name.includes('手动选择'));
            expect(nodeSelectGroup).toBeDefined();
            expect(nodeSelectGroup.type).toBe('select');
            expect(nodeSelectGroup.proxies).toContain('Node-B');
            expect(nodeSelectGroup.proxies).toContain('Node-C');
            expect(nodeSelectGroup.proxies).not.toContain('Node-A');

            // Google group (type: select) should only contain manual nodes (Node-B, Node-C)
            const googleGroup = config['proxy-groups'].find(g => g.name.includes('Google'));
            expect(googleGroup).toBeDefined();
            expect(googleGroup.type).toBe('select');
            expect(googleGroup.proxies).toContain('Node-B');
            expect(googleGroup.proxies).toContain('Node-C');
            expect(googleGroup.proxies).not.toContain('Node-A');

            // Priority Select (type: select) should only contain manual nodes (Node-B, Node-C)
            const priorityGroup = config['proxy-groups'].find(g => g.name.includes('负载均衡') || g.name.includes('优先选择'));
            expect(priorityGroup).toBeDefined();
            expect(priorityGroup.type).toBe('select');
            expect(priorityGroup.proxies).toContain('Node-B');
            expect(priorityGroup.proxies).toContain('Node-C');
            expect(priorityGroup.proxies).not.toContain('Node-A');
        });

        it('defaults to all nodes when manualNodes is empty', async () => {
            const builder = new ClashConfigBuilder(
                SAMPLE_NODES,
                ['Google'],
                [],
                null,
                'zh-CN',
                'test-ua',
                false,
                null,
                null,
                true,
                false,
                false,
                ['Node-A'], // selectNodes
                [] // manualNodes empty -> all nodes
            );
            const yamlText = await builder.build();
            const config = yaml.load(yamlText);

            const nodeSelectGroup = config['proxy-groups'].find(g => g.name.includes('手动选择'));
            expect(nodeSelectGroup.proxies).toContain('Node-A');
            expect(nodeSelectGroup.proxies).toContain('Node-B');
            expect(nodeSelectGroup.proxies).toContain('Node-C');
        });
    });

    describe('SingboxConfigBuilder', () => {
        it('uses selectNodes for urltest and manualNodes for selector outbounds', async () => {
            const builder = new SingboxConfigBuilder(
                SAMPLE_NODES,
                ['Google'],
                [],
                null,
                'zh-CN',
                'test-ua',
                false,
                null,
                null,
                '1.12',
                true,
                true,
                ['Node-A'], // auto select
                ['Node-C']  // manual select
            );
            await builder.build();
            const config = builder.config;

            // Auto Select (urltest)
            const autoGroup = config.outbounds.find(o => o.type === 'urltest');
            expect(autoGroup).toBeDefined();
            expect(autoGroup.outbounds).toEqual(['Node-A']);

            // Node Select (selector)
            const nodeSelectGroup = config.outbounds.find(o => o.type === 'selector' && o.tag.includes('手动选择'));
            expect(nodeSelectGroup).toBeDefined();
            expect(nodeSelectGroup.outbounds).toContain('Node-C');
            expect(nodeSelectGroup.outbounds).not.toContain('Node-A');
            expect(nodeSelectGroup.outbounds).not.toContain('Node-B');

            // Google outbound (selector)
            const googleGroup = config.outbounds.find(o => o.type === 'selector' && o.tag.includes('Google'));
            expect(googleGroup).toBeDefined();
            expect(googleGroup.outbounds).toContain('Node-C');
            expect(googleGroup.outbounds).not.toContain('Node-A');
            expect(googleGroup.outbounds).not.toContain('Node-B');
        });
    });

    describe('SurgeConfigBuilder', () => {
        it('uses selectNodes for url-test and manualNodes for select groups', async () => {
            const builder = new SurgeConfigBuilder(
                SAMPLE_NODES,
                ['Google'],
                [],
                null,
                'zh-CN',
                'test-ua',
                true,
                true,
                ['Node-A', 'Node-C'], // auto select
                ['Node-A']            // manual select
            );
            const surgeText = await builder.build();

            // Auto Select line
            const autoLine = surgeText.split('\n').find(l => l.includes('自动选择') && l.includes('url-test'));
            expect(autoLine).toBeDefined();
            expect(autoLine).toContain('Node-A');
            expect(autoLine).toContain('Node-C');
            expect(autoLine).not.toContain('Node-B');

            // Node Select line
            const nodeSelectLine = surgeText.split('\n').find(l => l.includes('手动选择') && l.includes('select'));
            expect(nodeSelectLine).toBeDefined();
            expect(nodeSelectLine).toContain('Node-A');
            expect(nodeSelectLine).not.toContain('Node-B');
            expect(nodeSelectLine).not.toContain('Node-C');
        });
    });

    describe('generateSubconverterConfig', () => {
        it('applies manualRegex to select groups and selectRegex to url-test group', () => {
            const ini = generateSubconverterConfig({
                selectedRules: ['Google'],
                selectNodes: ['Node-A', 'Node-B'],
                manualNodes: ['Node-C']
            });

            // url-test should use (Node\-A|Node\-B)
            expect(ini).toContain('(Node\\-A|Node\\-B)');

            // select groups should use (Node\-C)
            expect(ini).toContain('(Node\\-C)');
        });

        it('defaults to .* when manualNodes is empty', () => {
            const ini = generateSubconverterConfig({
                selectedRules: ['Google'],
                selectNodes: ['Node-A'],
                manualNodes: []
            });

            expect(ini).toMatch(/custom_proxy_group=.*手动选择.*select.*DIRECT`\.\*/);
        });
    });

    describe('HTTP Endpoints manualNodes query param', () => {
        it('keeps the priority selection independent across generated formats', async () => {
            const app = createTestApp();
            const params = new URLSearchParams({
                config: SAMPLE_NODES,
                selectedRules: 'minimal',
                selectNodes: 'Node-A',
                manualNodes: 'Node-B',
                include_priority_select: 'true',
                priorityNodes: '["Node-C"]'
            });
            const [clash, singbox, surge, subconverter] = await Promise.all(
                ['clash', 'singbox', 'surge', 'subconverter'].map(format =>
                    app.request(`http://localhost/${format}?${params}`)
                )
            );
            const clashGroups = yaml.load(await clash.text())['proxy-groups'];
            expect(clashGroups.find(group => group.name === '⭐ 优先选择').proxies).toEqual(['Node-C', 'DIRECT', 'REJECT']);
            expect(clashGroups.find(group => group.name === '🚀 手动选择').proxies.filter(name => name.startsWith('Node-'))).toEqual(['Node-B']);
            expect(clashGroups.find(group => group.type === 'url-test').proxies).toEqual(['Node-A']);
            const singboxConfig = await singbox.json();
            expect(singboxConfig.outbounds.find(group => group.tag === '⭐ 优先选择').outbounds).toEqual(['Node-C', 'DIRECT', 'REJECT']);
            expect(await surge.text()).toContain('⭐ 优先选择 = select, Node-C, DIRECT, REJECT');
            expect(await subconverter.text()).toContain('custom_proxy_group=⭐ 优先选择`select`^(Node\\-C)$`[]DIRECT');

            params.set('priorityNodes', '[]');
            const empty = yaml.load(await (await app.request(`http://localhost/clash?${params}`)).text());
            expect(empty['proxy-groups'].find(group => group.name === '⭐ 优先选择').proxies).toEqual(['DIRECT', 'REJECT']);

            params.set('priorityNodes', 'null');
            const all = yaml.load(await (await app.request(`http://localhost/clash?${params}`)).text());
            expect(all['proxy-groups'].find(group => group.name === '⭐ 优先选择').proxies).toEqual(['Node-A', 'Node-B', 'Node-C', 'DIRECT', 'REJECT']);

            const alias = SAMPLE_NODES.trim().split('\n')[0].replace('#Node-A', '#Node-Alias');
            params.set('config', SAMPLE_NODES + alias);
            params.set('priorityNodes', '["Node-Alias"]');
            const deduplicated = yaml.load(await (await app.request(`http://localhost/clash?${params}`)).text());
            expect(deduplicated['proxy-groups'].find(group => group.name === '⭐ 优先选择').proxies).toEqual(['Node-A', 'DIRECT', 'REJECT']);
        });

        it('GET /clash supports manualNodes param', async () => {
            const app = createTestApp();
            const configParam = encodeURIComponent(SAMPLE_NODES);
            const res = await app.request(`http://localhost/clash?config=${configParam}&selectNodes=Node-A&manualNodes=Node-B`);
            expect(res.status).toBe(200);
            const text = await res.text();
            const parsed = yaml.load(text);

            const autoGroup = parsed['proxy-groups'].find(g => g.type === 'url-test');
            expect(autoGroup.proxies).toEqual(['Node-A']);

            const manualGroup = parsed['proxy-groups'].find(g => g.name.includes('手动选择'));
            expect(manualGroup.proxies).toContain('Node-B');
            expect(manualGroup.proxies).not.toContain('Node-A');
            expect(manualGroup.proxies).not.toContain('Node-C');
        });

        it('matches saved short-link selections to node names with surrounding whitespace', async () => {
            const ssName = 'HK  Node';
            const vlessName = 'VLESS Node';
            const vmessName = 'VMess Node';
            const vmess = encodeBase64(JSON.stringify({
                ps: ` ${vmessName} `,
                add: 'vmess.example.com',
                port: '443',
                id: 'eef8642b-a0f1-42ab-a446-f970a474d02b'
            }));
            const config = [
                'ss://YWVzLTEyOC1nY206dGVzdA@ss.example.com:443#%20HK%20%20Node%20',
                'ss://YWVzLTEyOC1nY206dGVzdA@ss.example.com:444#%20%20',
                'vless://eef8642b-a0f1-42ab-a446-f970a474d02b@vless.example.com:443?type=tcp#%E3%80%80VLESS%20Node%20',
                `vmess://${vmess}#%20`,
            ].join('\n');
            const query = new URLSearchParams({
                config,
                selectedRules: JSON.stringify(['Youtube']),
                manualNodes: ` ${ssName} , ${vmessName} `,
                selectNodes: ` ${vlessName} `,
            });
            const kv = new MemoryKVAdapter();
            await kv.put('openwrt-test', `?${query}`);
            const app = createTestApp(kv);

            const preview = await app.request(`http://localhost/nodes?${new URLSearchParams({ config })}`);
            const names = [ssName, 'Shadowsocks', vlessName, vmessName];
            expect(await preview.json()).toEqual({ nodes: names });

            const redirect = await app.request('http://localhost/c/openwrt-test');
            expect(redirect.status).toBe(302);
            const res = await app.request(redirect.headers.get('location'));
            expect(res.status).toBe(200);
            const parsed = yaml.load(await res.text());
            expect(parsed.proxies.map(proxy => proxy.name)).toEqual(names);

            const groups = parsed['proxy-groups'];
            expect(groups.find(group => group.type === 'url-test').proxies).toEqual([vlessName]);
            for (const label of ['手动选择', 'YouTube']) {
                const group = groups.find(group => group.name.includes(label));
                expect(group.proxies.filter(name => names.includes(name))).toEqual([ssName, vmessName]);
            }
        });

        it('GET /subconverter supports manualNodes param', async () => {
            const app = createTestApp();
            const res = await app.request('http://localhost/subconverter?selectedRules=minimal&selectNodes=Node-A&manualNodes=Node-B');
            expect(res.status).toBe(200);
            const text = await res.text();
            expect(text).toContain('(Node\\-A)');
            expect(text).toContain('(Node\\-B)');
        });

        it('respects include_manual_select=false across all formats and falls back cleanly', async () => {
            const app = createTestApp();
            const params = new URLSearchParams({
                config: SAMPLE_NODES,
                selectedRules: JSON.stringify(['GFW', 'Google']),
                selectNodes: 'Node-A',
                manualNodes: 'Node-B',
                include_manual_select: 'false',
                include_auto_select: 'true',
                include_priority_select: 'false'
            });
            const [clashRes, singboxRes, surgeRes, subconverterRes] = await Promise.all(
                ['clash', 'singbox', 'surge', 'subconverter'].map(format =>
                    app.request(`http://localhost/${format}?${params}`)
                )
            );

            const clashConfig = yaml.load(await clashRes.text());
            expect(clashConfig['proxy-groups'].find(g => g.name === '🚀 手动选择')).toBeUndefined();
            const clashGoogle = clashConfig['proxy-groups'].find(g => g.name.includes('Google'));
            expect(clashGoogle.proxies).not.toContain('🚀 手动选择');
            expect(clashGoogle.proxies).toEqual(['⚡ 自动选择', 'Node-A', 'Node-B', 'Node-C', 'DIRECT', 'REJECT']);
            expect(clashConfig.rules).toContainEqual(expect.stringMatching(/^RULE-SET,gfw,⚡ 自动选择$/));

            const singboxConfig = await singboxRes.json();
            expect(singboxConfig.outbounds.find(o => o.tag === '🚀 手动选择')).toBeUndefined();
            expect(singboxConfig.dns.servers[0].detour).toBe('⚡ 自动选择');
            expect(singboxConfig.route.rules).toContainEqual({ clash_mode: 'global', outbound: '⚡ 自动选择' });
            expect(singboxConfig.route.rules).toContainEqual(expect.objectContaining({ rule_set: ['gfw'], outbound: '⚡ 自动选择' }));

            const surgeText = await surgeRes.text();
            expect(surgeText).not.toContain('🚀 手动选择 = select');
            expect(surgeText).toContain('gfw.conf,⚡ 自动选择');

            const subconverterText = await subconverterRes.text();
            expect(subconverterText).not.toMatch(/custom_proxy_group=.*手动选择/);
            expect(subconverterText).toContain('ruleset=⚡ 自动选择,[]GEOSITE,gfw');

            // When all three groups are disabled, Node Select rules fall back to 🐟 漏网之鱼
            params.set('include_auto_select', 'false');
            const [clashAllOff, singboxAllOff, surgeAllOff, subAllOff] = await Promise.all(
                ['clash', 'singbox', 'surge', 'subconverter'].map(format =>
                    app.request(`http://localhost/${format}?${params}`)
                )
            );
            const clashOff = yaml.load(await clashAllOff.text());
            expect(clashOff['proxy-groups'].map(g => g.name)).toEqual(['🔎 Google', '🐟 漏网之鱼']);
            expect(clashOff.rules).toContainEqual(expect.stringMatching(/^RULE-SET,gfw,🐟 漏网之鱼$/));

            const singboxOff = await singboxAllOff.json();
            expect(singboxOff.dns.servers[0].detour).toBe('🐟 漏网之鱼');
            expect(singboxOff.route.rules).toContainEqual({ clash_mode: 'global', outbound: '🐟 漏网之鱼' });
            expect(singboxOff.route.rules).toContainEqual(expect.objectContaining({ rule_set: ['gfw'], outbound: '🐟 漏网之鱼' }));

            expect(await surgeAllOff.text()).toContain('gfw.conf,🐟 漏网之鱼');
            const subOffText = await subAllOff.text();
            expect(subOffText).toContain('ruleset=🐟 漏网之鱼,[]GEOSITE,gfw');
            expect(subOffText).toMatch(/custom_proxy_group=🐟 漏网之鱼`select`\[\]DIRECT`\.\*/);
        });
    });
});
