/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import { Layout } from '../components/Layout.jsx';
import { Form } from '../components/Form.jsx';
import { UpdateChecker } from '../components/UpdateChecker.jsx';
import { SingboxConfigBuilder } from '../builders/SingboxConfigBuilder.js';
import { ClashConfigBuilder } from '../builders/ClashConfigBuilder.js';
import { SurgeConfigBuilder } from '../builders/SurgeConfigBuilder.js';
import { BaseConfigBuilder } from '../builders/BaseConfigBuilder.js';
import { getCompactNodeNames, presentShareLinks } from '../parsers/nodePresentation.js';
import { createTranslator, resolveLanguage } from '../i18n/index.js';
import { encodeBase64, tryDecodeSubscriptionLines } from '../utils.js';
import { ShortLinkService } from '../services/shortLinkService.js';
import { ConfigStorageService } from '../services/configStorageService.js';
import { ServiceError, MissingDependencyError } from '../services/errors.js';
import { normalizeRuntime } from '../runtime/runtimeConfig.js';
import { PREDEFINED_RULE_SETS, SING_BOX_CONFIG, SING_BOX_CONFIG_V1_11, generateSubconverterConfig } from '../config/index.js';
import { getResidentialData, filterResidentialNodes } from '../services/vpngateService.js';

const DEFAULT_USER_AGENT = 'curl/7.74.0';

export function createApp(bindings = {}) {
    const runtime = normalizeRuntime(bindings);
    const services = {
        shortLinks: runtime.kv ? new ShortLinkService(runtime.kv, { shortLinkTtlSeconds: runtime.config.shortLinkTtlSeconds }) : null,
        configStorage: runtime.kv ? new ConfigStorageService(runtime.kv, { configTtlSeconds: runtime.config.configTtlSeconds }) : null
    };

    const app = new Hono();

    app.use('*', async (c, next) => {
        const acceptLanguage = getRequestHeader(c.req, 'Accept-Language');
        const lang = c.req.query('lang') || acceptLanguage?.split(',')[0] || 'zh-CN';
        c.set('lang', lang);
        c.set('t', createTranslator(lang));
        await next();
    });

    app.get('/', (c) => {
        const t = c.get('t');
        const lang = resolveLanguage(c.get('lang'));

        return c.html(
            <Layout title={t('pageTitle')} description={t('pageDescription')} keywords={t('pageKeywords')} lang={lang}>
                <Form t={t} />
                <UpdateChecker />
            </Layout>
        );
    });

    app.get('/residential-nodes', async (c) => {
        try {
            const country = c.req.query('country') || c.req.query('countries') || '';
            const count = c.req.query('count') || c.req.query('limit') || 50;
            const countPerCountry = c.req.query('count_per_country') || c.req.query('per_country');
            const refresh = c.req.query('refresh') === 'true';

            const data = await getResidentialData({
                kv: runtime.kv,
                forceRefresh: refresh
            });

            const filtered = filterResidentialNodes(data.nodes, {
                countries: country ? country.split(',') : [],
                count: parseInt(count, 10) || 50,
                countPerCountry: countPerCountry ? parseInt(countPerCountry, 10) : undefined
            });

            return c.json({
                nodes: filtered.map(n => ({
                    id: n.id,
                    ip: n.ip,
                    port: n.port,
                    country: n.country,
                    countryName: n.countryName,
                    flag: n.flag,
                    speed: n.speed,
                    speedFormatted: n.speedFormatted,
                    ping: n.ping,
                    uptime: n.uptime,
                    sessions: n.sessions
                })),
                countries: data.countries || []
            });
        } catch (error) {
            runtime.logger?.warn?.('Failed to fetch residential nodes', error);
            return c.json({
                nodes: [],
                countries: [],
                error: error?.message || 'Failed to fetch residential nodes'
            }, 500);
        }
    });

    app.get('/singbox', async (c) => {
        try {
            const config = c.req.query('config');
            if (!config) {
                return c.text('Missing config parameter', 400);
            }

            const selectedRules = parseSelectedRules(c.req.query('selectedRules'));
            const customRules = parseJsonArray(c.req.query('customRules'));
            const ua = c.req.query('ua') || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
            const lang = c.get('lang');
            const includeAutoSelect = c.req.query('include_auto_select') !== 'false';
            const includePrioritySelect = c.req.query('include_priority_select') === 'true';
            const enableClashUI = parseBooleanFlag(c.req.query('enable_clash_ui'));
            const externalController = c.req.query('external_controller');
            const externalUiDownloadUrl = c.req.query('external_ui_download_url');
            const configId = c.req.query('configId');
            const selectNodes = parseSelectNodes(c.req.query('selectNodes') || c.req.query('autoSelectNodes'));
            const manualNodes = parseSelectNodes(c.req.query('manualNodes') || c.req.query('manualSelectNodes'));

            const requestedSingboxVersion = c.req.query('singbox_version') || c.req.query('sb_version') || c.req.query('sb_ver');
            const requestUserAgent = getRequestHeader(c.req, 'User-Agent');
            const singboxConfigVersion = resolveSingboxConfigVersion(requestedSingboxVersion, requestUserAgent);

            let baseConfig = singboxConfigVersion === '1.11' ? SING_BOX_CONFIG_V1_11 : SING_BOX_CONFIG;
            if (configId) {
                const storage = requireConfigStorage(services.configStorage);
                const storedConfig = await storage.getConfigById(configId);
                if (storedConfig) {
                    baseConfig = storedConfig;
                }
            }

            const builder = new SingboxConfigBuilder(
                config,
                selectedRules,
                customRules,
                baseConfig,
                lang,
                ua,
                enableClashUI,
                externalController,
                externalUiDownloadUrl,
                singboxConfigVersion,
                includeAutoSelect,
                includePrioritySelect,
                selectNodes,
                manualNodes,
                parseNodeOptions(c)
            );
            await builder.build();
            return c.json(builder.config);
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    app.get('/clash', async (c) => {
        try {
            const config = c.req.query('config');
            if (!config) {
                return c.text('Missing config parameter', 400);
            }

            const selectedRules = parseSelectedRules(c.req.query('selectedRules'));
            const customRules = parseJsonArray(c.req.query('customRules'));
            const ua = c.req.query('ua') || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
            const includeAutoSelect = c.req.query('include_auto_select') !== 'false';
            const includePrioritySelect = c.req.query('include_priority_select') === 'true';
            const enableClashUI = parseBooleanFlag(c.req.query('enable_clash_ui'));
            const externalController = c.req.query('external_controller');
            const externalUiDownloadUrl = c.req.query('external_ui_download_url');
            const skipCertVerify = c.req.query('skip_cert_verify') === 'true';
            const configId = c.req.query('configId');
            const lang = c.get('lang');
            const selectNodes = parseSelectNodes(c.req.query('selectNodes') || c.req.query('autoSelectNodes'));
            const manualNodes = parseSelectNodes(c.req.query('manualNodes') || c.req.query('manualSelectNodes'));

            const enableResidential = parseBooleanFlag(c.req.query('enable_residential') || c.req.query('residential'));
            const residentialFront = c.req.query('residential_front') || c.req.query('res_front');
            const residentialCountry = c.req.query('residential_country') || c.req.query('res_country');
            const residentialCount = c.req.query('residential_count') || c.req.query('res_count');
            const residentialIps = c.req.query('residential_ips') || c.req.query('res_ips');

            const countVal = residentialCount ? parseInt(residentialCount, 10) : 2;
            const residentialOptions = enableResidential ? {
                enabled: true,
                frontProxy: residentialFront,
                countries: residentialCountry ? residentialCountry.split(',') : [],
                countPerCountry: countVal,
                count: countVal,
                ips: residentialIps ? residentialIps.split(',') : [],
                kv: runtime.kv
            } : null;

            let baseConfig;
            if (configId) {
                const storage = requireConfigStorage(services.configStorage);
                baseConfig = await storage.getConfigById(configId);
            }

            const builder = new ClashConfigBuilder(
                config,
                selectedRules,
                customRules,
                baseConfig,
                lang,
                ua,
                enableClashUI,
                externalController,
                externalUiDownloadUrl,
                includeAutoSelect,
                skipCertVerify,
                includePrioritySelect,
                selectNodes,
                manualNodes,
                residentialOptions,
                parseNodeOptions(c),
                parseBooleanFlag(c.req.query('reject_quic'))
            );
            await builder.build();
            return c.text(builder.formatConfig(), 200, {
                'Content-Type': 'text/yaml; charset=utf-8'
            });
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    app.get('/surge', async (c) => {
        try {
            const config = c.req.query('config');
            if (!config) {
                return c.text('Missing config parameter', 400);
            }

            const selectedRules = parseSelectedRules(c.req.query('selectedRules'));
            const customRules = parseJsonArray(c.req.query('customRules'));
            const ua = c.req.query('ua') || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
            const includeAutoSelect = c.req.query('include_auto_select') !== 'false';
            const includePrioritySelect = c.req.query('include_priority_select') === 'true';
            const configId = c.req.query('configId');
            const lang = c.get('lang');
            const selectNodes = parseSelectNodes(c.req.query('selectNodes') || c.req.query('autoSelectNodes'));
            const manualNodes = parseSelectNodes(c.req.query('manualNodes') || c.req.query('manualSelectNodes'));

            let baseConfig;
            if (configId) {
                const storage = requireConfigStorage(services.configStorage);
                baseConfig = await storage.getConfigById(configId);
            }

            const nodeOptions = parseNodeOptions(c);
            const builder = new SurgeConfigBuilder(
                config,
                selectedRules,
                customRules,
                baseConfig,
                lang,
                ua,
                includeAutoSelect,
                includePrioritySelect,
                selectNodes,
                manualNodes,
                nodeOptions
            );
            builder.setSubscriptionUrl(c.req.url);
            await builder.build();

            if (!nodeOptions.filterNotices) {
                c.header('subscription-userinfo', 'upload=0; download=0; total=10737418240; expire=2546249531');
            }
            return c.text(builder.formatConfig());
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    app.get('/subconverter', (c) => {
        try {
            const rawSelectedRules = c.req.query('selectedRules');
            let selectedRules;

            if (!rawSelectedRules) {
                selectedRules = PREDEFINED_RULE_SETS.comprehensive;
            } else if (PREDEFINED_RULE_SETS[rawSelectedRules]) {
                selectedRules = PREDEFINED_RULE_SETS[rawSelectedRules];
            } else {
                try {
                    const parsed = JSON.parse(rawSelectedRules);
                    if (Array.isArray(parsed)) {
                        selectedRules = parsed;
                    } else {
                        return c.text('Invalid selectedRules: must be a preset name (minimal, balanced, compact, comprehensive) or a JSON array', 400);
                    }
                } catch {
                    return c.text(`Invalid selectedRules: "${rawSelectedRules}" is not a valid preset name or JSON array. Valid presets: minimal, balanced, compact, comprehensive`, 400);
                }
            }

            const includeManualSelect = c.req.query('include_manual_select') !== 'false';
            const includeAutoSelect = c.req.query('include_auto_select') !== 'false';
            const includePrioritySelect = c.req.query('include_priority_select') === 'true';
            const customRules = parseJsonArray(c.req.query('customRules'));
            const selectNodes = parseSelectNodes(c.req.query('selectNodes') || c.req.query('autoSelectNodes'));
            const manualNodes = parseSelectNodes(c.req.query('manualNodes') || c.req.query('manualSelectNodes'));
            const lang = c.get('lang');

            const config = generateSubconverterConfig({
                selectedRules,
                customRules,
                lang,
                includeManualSelect,
                includeAutoSelect,
                includePrioritySelect,
                selectNodes,
                manualNodes,
                priorityNodes: parsePriorityNodes(c.req.query('priorityNodes'))
            });

            return c.text(config, 200, {
                'Content-Type': 'text/plain; charset=utf-8'
            });
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    const previewNodes = async (c, config, requestedUa, nodeOptions) => {
        if (!config) {
            return c.json({ nodes: [] });
        }
        const ua = requestedUa || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
        try {
            const builder = new BaseConfigBuilder(config, {}, resolveLanguage(c.get('lang')), ua,
                true, false, [], [], { ...nodeOptions, preview: true });
            const items = await builder.parseCustomItems();
            const nodes = [...new Set(items.map(item => item?.tag).filter(Boolean))];
            if (nodeOptions.compactNames) {
                return c.json({ nodes, nodeLabels: Object.fromEntries(getCompactNodeNames(nodes)) });
            }
            return c.json({ nodes });
        } catch (error) {
            return c.json({ nodes: [], error: error?.message || 'Failed to parse nodes' });
        }
    };

    app.get('/nodes', (c) => previewNodes(c, c.req.query('config'), c.req.query('ua'), parseNodeOptions(c)));
    app.post('/nodes', async (c) => {
        const params = new URLSearchParams(await c.req.text());
        return previewNodes(c, params.get('config'), params.get('ua'), {
            filterNotices: parseBooleanFlag(params.get('filter_notices')),
            compactNames: parseBooleanFlag(params.get('compact_names'))
        });
    });

    app.post('/expand-subscription', async (c) => {
        c.header('Cache-Control', 'no-store');
        const params = new URLSearchParams(await c.req.text());
        const input = params.get('config') || '';
        if (!input.trim()) return c.text('Missing subscription source', 400);

        const origin = new URL(c.req.url).origin;
        const userAgent = params.get('ua') || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
        const headers = { 'User-Agent': userAgent };
        const results = [];
        try {
            for (const line of input.split('\n').map(line => line.trim()).filter(Boolean)) {
                let sources = [line];
                const url = /^https?:\/\//i.test(line) ? new URL(line) : null;
                if (url?.origin === origin) {
                    const shortCode = url.pathname.match(/^\/[bcxs]\/([a-zA-Z0-9_-]+)$/)?.[1];
                    const query = shortCode
                        ? await requireShortLinkService(services.shortLinks).resolveShortCode(shortCode)
                        : /^\/(clash|singbox|xray|surge)$/.test(url.pathname) ? url.search : '';
                    const config = new URLSearchParams(query).get('config');
                    if (!config) return c.text('Subscription not found', 404);
                    sources = config.split('\n').map(source => source.trim()).filter(Boolean);
                }

                for (const source of sources) {
                    let links;
                    if (/^https?:\/\//i.test(source)) {
                        if (new URL(source).origin === origin) return c.text('Nested local subscription', 422);
                        const response = await fetch(source, { headers, signal: AbortSignal.timeout(15000) });
                        if (!response.ok) {
                            if (response.status === 403 || response.status === 451) {
                                return c.text('Subscription source rejected the current network', 403);
                            }
                            return c.text('Unable to fetch subscription', 502);
                        }
                        links = extractNodeLinks(await readShareLinkLines(response));
                    } else {
                        links = extractNodeLinks(tryDecodeSubscriptionLines(source));
                    }
                    if (!links.length) return c.text('No node links found', 422);
                    for (const link of links) results.push(link);
                }
            }
            if (!results.length) return c.text('No node links found', 422);
            return c.text(results.join('\n'));
        } catch {
            return c.text('Unable to expand subscription', 502);
        }
    });

    app.get('/xray', async (c) => {
        const inputString = c.req.query('config');
        if (!inputString) {
            return c.text('Missing config parameter', 400);
        }

        const proxylist = inputString.split('\n');
        const finalProxyList = [];
        const userAgent = c.req.query('ua') || getRequestHeader(c.req, 'User-Agent') || DEFAULT_USER_AGENT;
        const headers = { 'User-Agent': userAgent };

        for (const proxy of proxylist) {
            const trimmedProxy = proxy.trim();
            if (!trimmedProxy) continue;

            if (trimmedProxy.startsWith('http://') || trimmedProxy.startsWith('https://')) {
                try {
                    const response = await fetch(trimmedProxy, { method: 'GET', headers });
                    const processed = await readShareLinkLines(response);
                    finalProxyList.push(...processed.filter(item => typeof item === 'string' && item.trim() !== ''));
                } catch (e) {
                    runtime.logger.warn('Failed to fetch the proxy', e);
                }
            } else {
                let processed = tryDecodeSubscriptionLines(trimmedProxy);
                if (!Array.isArray(processed)) processed = [processed];
                finalProxyList.push(...processed.filter(item => typeof item === 'string' && item.trim() !== ''));
            }
        }

        const nodeOptions = parseNodeOptions(c);
        const links = nodeOptions.filterNotices || nodeOptions.compactNames
            ? presentShareLinks(finalProxyList, nodeOptions)
            : finalProxyList;
        const finalString = links.join('\n');
        if (!finalString) {
            return c.text(finalProxyList.length ? 'No nodes remain after filtering' : 'Missing config parameter', 400);
        }

        return c.text(encodeBase64(finalString));
    });

    app.get('/shorten-v2', async (c) => {
        try {
            const url = c.req.query('url');
            if (!url) {
                return c.text('Missing URL parameter', 400);
            }
            let parsedUrl;
            try {
                parsedUrl = new URL(url);
            } catch {
                return c.text('Invalid URL parameter', 400);
            }
            const queryString = parsedUrl.search;

            const shortLinks = requireShortLinkService(services.shortLinks);
            const code = await shortLinks.createShortLink(queryString, c.req.query('shortCode'));
            return c.text(code);
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    app.post('/shorten-v2', async (c) => {
        try {
            const payload = await c.req.json();
            const { shortCode, queryString, previousQueryString, force } = payload ?? {};
            if (typeof shortCode !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(shortCode) ||
                typeof queryString !== 'string' || !queryString.startsWith('?') || queryString.includes('#') ||
                !new URLSearchParams(queryString).get('config')?.trim() ||
                (previousQueryString !== undefined && typeof previousQueryString !== 'string') ||
                (force !== undefined && typeof force !== 'boolean')) {
                return c.text('Invalid short-link configuration', 400);
            }
            const shortLinks = requireShortLinkService(services.shortLinks);
            const code = await shortLinks.saveWorkspaceLink(shortCode, queryString, previousQueryString, force === true);
            return c.text(code, 200, { 'Cache-Control': 'no-store' });
        } catch (error) {
            if (error instanceof SyntaxError) return c.text('Invalid short-link configuration', 400);
            return handleError(c, error, runtime.logger);
        }
    });

    const redirectHandler = (prefix) => async (c) => {
        try {
            const code = c.req.param('code');
            const shortLinks = requireShortLinkService(services.shortLinks);
            const link = await shortLinks.readShortLink(code);
            if (!link?.queryString) return c.text('Short URL not found', 404);

            const destination = `${new URL(c.req.url).origin}/${prefix}${link.queryString}`;
            if (link.direct) {
                const response = await app.fetch(new Request(destination, { headers: c.req.raw.headers }), c.env);
                const headers = new Headers(response.headers);
                headers.set('Cache-Control', 'no-store');
                return new Response(response.body, { status: response.status, headers });
            }
            return c.redirect(destination);
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    };

    app.get('/s/:code', redirectHandler('surge'));
    app.get('/b/:code', redirectHandler('singbox'));
    app.get('/c/:code', redirectHandler('clash'));
    app.get('/x/:code', redirectHandler('xray'));

    app.post('/config', async (c) => {
        try {
            const { type, content } = await c.req.json();
            const storage = requireConfigStorage(services.configStorage);
            const configId = await storage.saveConfig(type, content);
            return c.text(configId);
        } catch (error) {
            if (error instanceof SyntaxError) {
                return c.text(`Invalid format: ${error.message}`, 400);
            }
            return handleError(c, error, runtime.logger);
        }
    });

    app.get('/resolve', async (c) => {
        try {
            const shortUrl = c.req.query('url');
            const t = c.get('t');
            if (!shortUrl) return c.text(t('missingUrl'), 400);

            let urlObj;
            try {
                urlObj = new URL(shortUrl);
            } catch {
                return c.text(t('invalidShortUrl'), 400);
            }
            const pathParts = urlObj.pathname.split('/');
            if (pathParts.length < 3) return c.text(t('invalidShortUrl'), 400);

            const prefix = pathParts[1];
            const shortCode = pathParts[2];
            if (!['b', 'c', 'x', 's'].includes(prefix)) return c.text(t('invalidShortUrl'), 400);

            const shortLinks = requireShortLinkService(services.shortLinks);
            const originalParam = await shortLinks.resolveShortCode(shortCode);
            if (!originalParam) return c.text(t('shortUrlNotFound'), 404);

            const mapping = { b: 'singbox', c: 'clash', x: 'xray', s: 'surge' };
            const originalUrl = `${urlObj.origin}/${mapping[prefix]}${originalParam}`;
            return c.json({ originalUrl });
        } catch (error) {
            return handleError(c, error, runtime.logger);
        }
    });

    app.get('/favicon.ico', async (c) => {
        if (!runtime.assetFetcher) {
            return c.notFound();
        }
        try {
            return await runtime.assetFetcher(c.req.raw);
        } catch (error) {
            runtime.logger.warn('Asset fetch failed', error);
            return c.notFound();
        }
    });

    return app;
}

export function parseSelectedRules(raw) {
    if (!raw) return [];

    // 首先检查是否是预设名称 (minimal, balanced, comprehensive)
    // 这确保向后兼容主分支的 API 行为
    if (typeof raw === 'string' && PREDEFINED_RULE_SETS[raw]) {
        return PREDEFINED_RULE_SETS[raw];
    }

    // 尝试解析为 JSON 数组
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        // 解析失败，回退到 minimal 预设
        console.warn(`Failed to parse selectedRules: ${raw}, falling back to minimal`);
        return PREDEFINED_RULE_SETS.minimal;
    }
}

function parseJsonArray(raw) {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function parseSelectNodes(raw) {
    if (!raw) return [];
    return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function parsePriorityNodes(raw) {
    if (raw === undefined) return undefined;
    if (raw === 'null') return null;
    return parseJsonArray(raw).filter(name => typeof name === 'string' && name.trim());
}

function parseBooleanFlag(value) {
    return value === 'true' || value === true;
}

async function readShareLinkLines(response) {
    const decoded = tryDecodeSubscriptionLines(await response.text(), { decodeUriComponent: true });
    return Array.isArray(decoded) ? decoded : [decoded];
}

function extractNodeLinks(decoded) {
    const lines = Array.isArray(decoded) ? decoded : [decoded];
    return lines.filter(line => /^(?:ss|ssr|vmess|vless|trojan|hysteria|hysteria2|hy2|tuic|anytls|socks|socks5):\/\/\S/i.test(line));
}

function parseNodeOptions(c) {
    return {
        filterNotices: parseBooleanFlag(c.req.query('filter_notices')),
        compactNames: parseBooleanFlag(c.req.query('compact_names')),
        priorityNodes: parsePriorityNodes(c.req.query('priorityNodes')),
        includeManualSelect: c.req.query('include_manual_select') !== 'false',
        noticeKeywords: (c.req.query('notice_keywords') || '').split('\n')
            .map(keyword => keyword.normalize('NFKC').trim().toLowerCase()).filter(Boolean),
    };
}

function parseSemverLike(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }
    const match = trimmed.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
    if (!match) {
        return null;
    }
    return {
        major: Number(match[1]),
        minor: Number(match[2]),
        patch: match[3] ? Number(match[3]) : 0
    };
}

function isSingboxLegacyConfig(version) {
    if (!version || Number.isNaN(version.major) || Number.isNaN(version.minor)) {
        return false;
    }
    if (version.major !== 1) {
        return version.major < 1;
    }
    return version.minor < 12;
}

function resolveSingboxConfigVersion(requestedVersion, userAgent) {
    const normalizedRequested = typeof requestedVersion === 'string' ? requestedVersion.trim().toLowerCase() : '';
    if (normalizedRequested && normalizedRequested !== 'auto') {
        if (normalizedRequested === 'legacy') return '1.11';
        if (normalizedRequested === 'latest') return '1.12';
        const parsed = parseSemverLike(normalizedRequested);
        if (parsed) {
            return isSingboxLegacyConfig(parsed) ? '1.11' : '1.12';
        }
    }

    if (typeof userAgent === 'string' && userAgent) {
        const uaMatch = userAgent.match(/sing-box\/(\d+\.\d+(?:\.\d+)?)/i) || userAgent.match(/sing-box\s+(\d+\.\d+(?:\.\d+)?)/i);
        const versionString = uaMatch?.[1];
        const parsed = versionString ? parseSemverLike(versionString) : null;
        if (parsed) {
            return isSingboxLegacyConfig(parsed) ? '1.11' : '1.12';
        }
    }

    return '1.12';
}

function getRequestHeader(request, name) {
    if (!request || !name) {
        return undefined;
    }

    try {
        const value = request.header(name);
        if (value !== undefined) {
            return value;
        }
    } catch {
        // Fallback if HonoRequest.header cannot read from the raw request.
    }

    const headers = request.raw?.headers;
    if (!headers) {
        return undefined;
    }

    if (typeof headers.get === 'function') {
        return headers.get(name) ?? headers.get(name.toLowerCase()) ?? undefined;
    }

    if (typeof headers === 'object') {
        const lowerName = name.toLowerCase();
        const headerValue = headers[lowerName] ?? headers[name];
        if (Array.isArray(headerValue)) {
            return headerValue[0];
        }
        return headerValue;
    }

    return undefined;
}

function requireShortLinkService(service) {
    if (!service) {
        throw new MissingDependencyError('Short link functionality is unavailable');
    }
    return service;
}

function requireConfigStorage(service) {
    if (!service) {
        throw new MissingDependencyError('Config storage functionality is unavailable');
    }
    return service;
}

function handleError(c, error, logger) {
    if (error instanceof ServiceError) {
        return c.text(error.message, error.status);
    }
    logger.error?.('Unhandled error', error);
    return c.text(`Error: ${error.message}`, 500);
}
