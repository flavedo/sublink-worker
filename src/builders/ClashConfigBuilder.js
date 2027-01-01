import yaml from 'js-yaml';
import { CLASH_CONFIG, generateRules, generateClashRuleSets, getOutbounds, PREDEFINED_RULE_SETS, DIRECT_DEFAULT_RULES, REJECT_DEFAULT_RULES } from '../config/index.js';
import { BaseConfigBuilder } from './BaseConfigBuilder.js';
import { deepCopy } from '../utils.js';
import { addProxyWithDedup } from './helpers/proxyHelpers.js';
import { buildSelectorMembers, buildNodeSelectMembers, buildPrioritySelectMembers, uniqueNames } from './helpers/groupBuilder.js';
import { emitClashRules, sanitizeClashProxyGroups } from './helpers/clashConfigUtils.js';
import { normalizeGroupName, findGroupIndexByName } from './helpers/groupNameUtils.js';
import { getResidentialData, filterResidentialNodes, buildResidentialProxyObject } from '../services/vpngateService.js';

/**
 * Check if the client supports MRS (Meta Rule Set) format
 * MRS is a binary format supported by Clash Meta/mihomo
 * Legacy Clash clients need YAML format instead
 * @param {string} userAgent - Client User-Agent string
 * @returns {boolean} - True if client supports MRS format
 */
function supportsMrsFormat(userAgent) {
    if (!userAgent) return true; // Default to mrs for unknown clients
    const ua = userAgent.toLowerCase();
    
    // Clients confirmed to support MRS format (Clash Meta/mihomo based)
    if (ua.includes('mihomo') || 
        ua.includes('meta') ||           // clash.meta, clashx meta, meta-for-android, etc.
        ua.includes('clash-verge') ||
        ua.includes('stash') ||
        ua.includes('verge')) {
        return true;
    }
    
    // Legacy clients that don't support MRS format
    if (ua.includes('merlin') ||
        ua.includes('clashforwindows') ||
        ua.includes('clashforandroid') ||
        ua.includes('clash/')) {         // 老版本Clash核心 (Clash/v1.x.x)
        return false;
    }
    
    // Default: use mrs for unknown clients (most modern clients support it)
    return true;
}

export class ClashConfigBuilder extends BaseConfigBuilder {
    constructor(inputString, selectedRules, customRules, baseConfig, lang, userAgent, enableClashUI = false, externalController, externalUiDownloadUrl, includeAutoSelect = true, skipCertVerify = false, includePrioritySelect = false, selectNodes = [], manualNodes = [], residentialOptions = null, nodeOptions = {}) {
        if (!baseConfig) {
            baseConfig = CLASH_CONFIG;
        }
        super(inputString, baseConfig, lang, userAgent, includeAutoSelect, includePrioritySelect, selectNodes, manualNodes, nodeOptions);
        this.selectedRules = selectedRules;
        this.customRules = customRules;
        this.enableClashUI = enableClashUI;
        this.externalController = externalController;
        this.externalUiDownloadUrl = externalUiDownloadUrl;
        this.skipCertVerify = skipCertVerify;
        this.residentialOptions = residentialOptions;
        this.residentialProxyNames = [];
        this.residentialGroupName = null;
    }

    /**
     * Check if subscription format is compatible for use as Clash proxy-provider
     * @param {'clash'|'singbox'|'unknown'} format - Detected subscription format
     * @returns {boolean} - True if format is Clash YAML
     */
    isCompatibleProviderFormat(format) {
        return format === 'clash';
    }

    /**
     * Generate proxy-providers configuration from collected URLs
     * @returns {object} - proxy-providers object
     */
    generateProxyProviders() {
        const providers = {};
        this.providerUrls.forEach((url, index) => {
            const name = `_auto_provider_${index + 1}`;
            providers[name] = {
                type: 'http',
                url: url,
                path: `./proxy_providers/${name}.yaml`,
                interval: 3600,
                'health-check': {
                    enable: true,
                    url: 'https://www.gstatic.com/generate_204',
                    interval: 300,
                    timeout: 5000,
                    lazy: true
                }
            };
        });
        return providers;
    }

    /**
     * Get list of provider names
     * @returns {string[]} - Array of provider names
     */
    getProviderNames() {
        return this.providerUrls.map((_, index) => `_auto_provider_${index + 1}`);
    }

    /**
     * Get all provider names (user-defined + auto-generated)
     * @returns {string[]} - Array of provider names
     */
    getAllProviderNames() {
        const existingProviders = this.config?.['proxy-providers'] && typeof this.config['proxy-providers'] === 'object'
            ? Object.keys(this.config['proxy-providers'])
            : [];
        const autoProviders = this.getProviderNames();
        return [...new Set([...existingProviders, ...autoProviders])];
    }

    getProxies() {
        return this.config.proxies || [];
    }

    getProxyName(proxy) {
        return proxy.name;
    }

    convertProxy(proxy) {
        if (proxy.nativeClashProxy) {
            const native = { ...proxy.nativeClashProxy, name: proxy.tag };
            if (native['dialer-proxy']) native['dialer-proxy'] = this.getPresentedNodeName(native['dialer-proxy']);
            return native;
        }
        switch (proxy.type) {
            case 'shadowsocks':
                return {
                    name: proxy.tag,
                    type: 'ss',
                    server: proxy.server,
                    port: proxy.server_port,
                    cipher: proxy.method,
                    password: proxy.password,
                    ...(typeof proxy.udp !== 'undefined' ? { udp: proxy.udp } : {}),
                    ...(proxy.plugin ? { plugin: proxy.plugin } : {}),
                    ...(proxy.plugin_opts ? { 'plugin-opts': proxy.plugin_opts } : {})
                };
            case 'vmess':
                return {
                    name: proxy.tag,
                    type: proxy.type,
                    server: proxy.server,
                    port: proxy.server_port,
                    uuid: proxy.uuid,
                    alterId: proxy.alter_id ?? 0,
                    cipher: proxy.security,
                    tls: proxy.tls?.enabled || false,
                    servername: proxy.tls?.server_name || '',
                    'skip-cert-verify': !!proxy.tls?.insecure,
                    network: proxy.transport?.type || proxy.network || 'tcp',
                    'ws-opts': proxy.transport?.type === 'ws'
                        ? {
                            path: proxy.transport.path,
                            headers: proxy.transport.headers
                        }
                        : undefined,
                    'http-opts': proxy.transport?.type === 'http'
                        ? (() => {
                            const opts = {
                                method: proxy.transport.method || 'GET',
                                path: Array.isArray(proxy.transport.path) ? proxy.transport.path : [proxy.transport.path || '/'],
                            };
                            if (proxy.transport.headers && Object.keys(proxy.transport.headers).length > 0) {
                                opts.headers = proxy.transport.headers;
                            }
                            return opts;
                        })()
                        : undefined,
                    'grpc-opts': proxy.transport?.type === 'grpc'
                        ? {
                            'grpc-service-name': proxy.transport.service_name
                        }
                        : undefined,
                    'h2-opts': proxy.transport?.type === 'h2'
                        ? {
                            path: proxy.transport.path,
                            host: proxy.transport.host
                        }
                        : undefined
                };
            case 'vless':
                return {
                    name: proxy.tag,
                    type: proxy.type,
                    server: proxy.server,
                    port: proxy.server_port,
                    uuid: proxy.uuid,
                    cipher: proxy.security,
                    tls: proxy.tls?.enabled || false,
                    'client-fingerprint': proxy.tls?.utls?.fingerprint,
                    servername: proxy.tls?.server_name || '',
                    network: proxy.transport?.type || 'tcp',
                    'ws-opts': proxy.transport?.type === 'ws' ? {
                        path: proxy.transport.path,
                        headers: proxy.transport.headers
                    } : undefined,
                    'reality-opts': proxy.tls?.reality?.enabled ? {
                        'public-key': proxy.tls.reality.public_key,
                        'short-id': proxy.tls.reality.short_id,
                    } : undefined,
                    'grpc-opts': proxy.transport?.type === 'grpc' ? {
                        'grpc-service-name': proxy.transport.service_name,
                    } : undefined,
                    tfo: proxy.tcp_fast_open,
                    'skip-cert-verify': !!proxy.tls?.insecure,
                    ...(typeof proxy.udp !== 'undefined' ? { udp: proxy.udp } : {}),
                    ...(proxy.alpn ? { alpn: proxy.alpn } : {}),
                    ...(proxy.packet_encoding ? { 'packet-encoding': proxy.packet_encoding } : {}),
                    'flow': proxy.flow ?? undefined,
                };
            case 'hysteria2':
                return {
                    name: proxy.tag,
                    type: proxy.type,
                    server: proxy.server,
                    port: proxy.server_port,
                    ...(proxy.ports ? { ports: proxy.ports } : {}),
                    obfs: proxy.obfs?.type,
                    'obfs-password': proxy.obfs?.password,
                    password: proxy.password,
                    auth: proxy.auth,
                    up: proxy.up,
                    down: proxy.down,
                    'recv-window-conn': proxy.recv_window_conn,
                    sni: proxy.tls?.server_name || '',
                    'skip-cert-verify': !!proxy.tls?.insecure,
                    ...(proxy.hop_interval !== undefined ? { 'hop-interval': proxy.hop_interval } : {}),
                    ...(proxy.alpn ? { alpn: proxy.alpn } : {}),
                    ...(proxy.fast_open !== undefined ? { 'fast-open': proxy.fast_open } : {}),
                };
            case 'trojan':
                return {
                    name: proxy.tag,
                    type: proxy.type,
                    server: proxy.server,
                    port: proxy.server_port,
                    password: proxy.password,
                    cipher: proxy.security,
                    tls: proxy.tls?.enabled || false,
                    'client-fingerprint': proxy.tls?.utls?.fingerprint,
                    sni: proxy.tls?.server_name || '',
                    network: proxy.transport?.type || 'tcp',
                    'ws-opts': proxy.transport?.type === 'ws' ? {
                        path: proxy.transport.path,
                        headers: proxy.transport.headers
                    } : undefined,
                    'reality-opts': proxy.tls?.reality?.enabled ? {
                        'public-key': proxy.tls.reality.public_key,
                        'short-id': proxy.tls.reality.short_id,
                    } : undefined,
                    'grpc-opts': proxy.transport?.type === 'grpc' ? {
                        'grpc-service-name': proxy.transport.service_name,
                    } : undefined,
                    tfo: proxy.tcp_fast_open,
                    'skip-cert-verify': !!proxy.tls?.insecure,
                    ...(proxy.alpn ? { alpn: proxy.alpn } : {}),
                    'flow': proxy.flow ?? undefined,
                };
            case 'tuic':
                return {
                    name: proxy.tag,
                    type: proxy.type,
                    server: proxy.server,
                    port: proxy.server_port,
                    uuid: proxy.uuid,
                    password: proxy.password,
                    'congestion-controller': proxy.congestion_control,
                    'skip-cert-verify': !!proxy.tls?.insecure,
                    ...(proxy.disable_sni !== undefined ? { 'disable-sni': proxy.disable_sni } : {}),
                    ...(proxy.tls?.alpn ? { alpn: proxy.tls.alpn } : {}),
                    'sni': proxy.tls?.server_name,
                    'udp-relay-mode': proxy.udp_relay_mode || 'native',
                    ...(proxy.zero_rtt !== undefined ? { 'zero-rtt': proxy.zero_rtt } : {}),
                    ...(proxy.reduce_rtt !== undefined ? { 'reduce-rtt': proxy.reduce_rtt } : {}),
                    ...(proxy.fast_open !== undefined ? { 'fast-open': proxy.fast_open } : {}),
                };
            case 'anytls':
                return {
                    name: proxy.tag,
                    type: 'anytls',
                    server: proxy.server,
                    port: proxy.server_port,
                    password: proxy.password,
                    ...(proxy.udp !== undefined ? { udp: proxy.udp } : {}),
                    ...(proxy.tls?.utls?.fingerprint ? { 'client-fingerprint': proxy.tls.utls.fingerprint } : {}),
                    ...(proxy.tls?.server_name ? { sni: proxy.tls.server_name } : {}),
                    ...(proxy.tls?.insecure !== undefined ? { 'skip-cert-verify': !!proxy.tls.insecure } : {}),
                    ...(proxy.tls?.alpn ? { alpn: proxy.tls.alpn } : {}),
                    ...(proxy['idle-session-check-interval'] !== undefined ? { 'idle-session-check-interval': proxy['idle-session-check-interval'] } : {}),
                    ...(proxy['idle-session-timeout'] !== undefined ? { 'idle-session-timeout': proxy['idle-session-timeout'] } : {}),
                    ...(proxy['min-idle-session'] !== undefined ? { 'min-idle-session': proxy['min-idle-session'] } : {}),
                };
            default:
                return proxy; // Return as-is if no specific conversion is defined
        }
    }

    addProxyToConfig(proxy) {
        this.config.proxies = this.config.proxies || [];
        return addProxyWithDedup(this.config.proxies, proxy, {
            exactName: this.nodeOptions.compactNames,
            getName: (item) => item?.name,
            setName: (item, name) => {
                if (item) item.name = name;
            },
            isSame: (a = {}, b = {}) => {
                const { name: _name, ...restOfProxy } = b;
                const { name: __name, ...restOfExisting } = a;
                return JSON.stringify(restOfProxy) === JSON.stringify(restOfExisting);
            }
        });
    }

    hasProxyGroup(name) {
        const target = normalizeGroupName(name);
        return (this.config['proxy-groups'] || []).some(group => group && normalizeGroupName(group.name) === target);
    }

    async build() {
        const customItems = await this.parseCustomItems();
        this.addCustomItems(customItems);
        await this.addResidentialProxies();
        this.addSelectors();
        return this.formatConfig();
    }

    async addResidentialProxies() {
        if (!this.residentialOptions?.enabled) return;

        try {
            const nodeSelectName = this.t('outboundNames.Node Select');
            const autoSelectName = this.t('outboundNames.Auto Select');
            let frontProxy = this.getPresentedNodeName(this.residentialOptions.frontProxy);
            const followsAutoSelect = ['auto-select', 'Auto Select', autoSelectName].includes(frontProxy);
            const useResidentialFront = !frontProxy || ['node-select', 'Node Select', nodeSelectName].includes(frontProxy)
                || (followsAutoSelect && !this.includeAutoSelect);

            if (useResidentialFront) {
                frontProxy = this.t('outboundNames.Residential Front');
            } else if (followsAutoSelect) {
                frontProxy = autoSelectName;
            }

            let resData = this.residentialOptions.vpngateData;
            if (!resData) {
                resData = await getResidentialData({ kv: this.residentialOptions.kv, forceRefresh: true });
            }

            if (!resData || !Array.isArray(resData.nodes) || resData.nodes.length === 0) {
                return;
            }

            const perCountry = this.residentialOptions.countPerCountry || this.residentialOptions.count || 2;
            const filteredNodes = filterResidentialNodes(resData.nodes, {
                countries: this.residentialOptions.countries,
                ips: this.residentialOptions.ips,
                countPerCountry: perCountry,
                count: this.residentialOptions.count
            });

            if (filteredNodes.length === 0) return;

            // Keep the dialer independent of selectors that can select residential nodes.
            if (useResidentialFront) {
                const providerNames = this.getAllProviderNames();
                const proxies = uniqueNames(this.filterManualNodes(this.getProxyList()));
                const group = {
                    name: frontProxy,
                    type: 'select',
                    proxies: proxies.length || providerNames.length ? proxies : ['DIRECT']
                };
                if (providerNames.length) group.use = providerNames;
                this.config['proxy-groups'] = this.config['proxy-groups'] || [];
                this.config['proxy-groups'].push(group);
            }

            this.residentialProxyNames = [];
            const countryCountMap = new Map();
            filteredNodes.forEach((node) => {
                const countryCode = node.country || 'OTHER';
                const countIndex = (countryCountMap.get(countryCode) || 0) + 1;
                countryCountMap.set(countryCode, countIndex);

                const proxyObj = buildResidentialProxyObject(node, {
                    frontProxy,
                    certificates: resData.certificates,
                    index: countIndex - 1,
                    lang: this.lang
                });
                this.addProxyToConfig(proxyObj);
                this.residentialProxyNames.push(proxyObj.name);
            });

            const resGroupName = this.t('outboundNames.Residential Select');
            this.residentialGroupName = resGroupName;

            this.config['proxy-groups'] = this.config['proxy-groups'] || [];
            if (!this.hasProxyGroup(resGroupName)) {
                this.config['proxy-groups'].push({
                    name: resGroupName,
                    type: 'select',
                    proxies: [...this.residentialProxyNames]
                });
            }
        } catch (error) {
            console.warn('Failed to add residential proxies:', error);
        }
    }

    addAutoSelectGroup(proxyList) {
        if (!this.includeAutoSelect) return;
        this.config['proxy-groups'] = this.config['proxy-groups'] || [];
        const autoName = this.t('outboundNames.Auto Select');
        if (this.hasProxyGroup(autoName)) return;

        // Exclude residential proxies from url-test to avoid concurrent handshake storm
        const resSet = new Set(this.residentialProxyNames || []);
        const cleanList = proxyList.filter(name => !resSet.has(name));

        const group = {
            name: autoName,
            type: 'url-test',
            proxies: deepCopy(uniqueNames(this.filterSelectableNodes(cleanList))),
            url: 'https://www.gstatic.com/generate_204',
            interval: 300,
            lazy: false
        };

        // Add 'use' field if we have proxy-providers
        const providerNames = this.getAllProviderNames();
        if (providerNames.length > 0) {
            group.use = providerNames;
        }

        this.config['proxy-groups'].push(group);
    }

    addPrioritySelectGroup(proxyList) {
        if (!this.includePrioritySelect) return;
        this.config['proxy-groups'] = this.config['proxy-groups'] || [];
        const priorityName = this.t('outboundNames.Priority Select');
        const existing = findGroupIndexByName(this.config['proxy-groups'], priorityName);
        if (existing >= 0 && !this.hasPriorityNodeFilter) return;
        const resSet = new Set(this.residentialProxyNames || []);
        const cleanList = proxyList.filter(name => !resSet.has(name));

        const list = buildPrioritySelectMembers({
            proxyList: this.filterPriorityNodes(cleanList),
            translator: this.t
        });

        const group = {
            type: "select",
            name: priorityName,
            proxies: list
        };

        const providerNames = this.getAllProviderNames();
        if (!this.hasPriorityNodeFilter && providerNames.length > 0) {
            group.use = providerNames;
        }

        if (existing >= 0) this.config['proxy-groups'][existing] = group;
        else this.config['proxy-groups'].push(group);
    }

    addNodeSelectGroup(proxyList) {
        if (!this.includeManualSelect) return;
        this.config['proxy-groups'] = this.config['proxy-groups'] || [];
        const nodeName = this.t('outboundNames.Node Select');
        if (this.hasProxyGroup(nodeName)) return;

        const resSet = new Set(this.residentialProxyNames || []);
        const cleanList = proxyList.filter(name => !resSet.has(name));

        const list = buildNodeSelectMembers({
            proxyList: this.filterManualNodes(cleanList),
            translator: this.t,
            includeAutoSelect: this.includeAutoSelect,
            includePrioritySelect: this.includePrioritySelect
        });

        // Insert residential fallback group right after Auto Select (or at front)
        if (this.residentialGroupName) {
            const autoName = this.t('outboundNames.Auto Select');
            const autoIdx = list.indexOf(autoName);
            if (autoIdx >= 0) {
                list.splice(autoIdx + 1, 0, this.residentialGroupName);
            } else {
                list.unshift(this.residentialGroupName);
            }
        }

        const group = {
            type: "select",
            name: nodeName,
            proxies: list
        };

        // Add 'use' field if we have proxy-providers
        const providerNames = this.getAllProviderNames();
        if (providerNames.length > 0) {
            group.use = providerNames;
        }

        this.config['proxy-groups'].unshift(group);
    }

    buildSelectGroupMembers(proxyList = []) {
        const resSet = new Set(this.residentialProxyNames || []);
        const cleanList = proxyList.filter(name => !resSet.has(name));

        const members = buildSelectorMembers({
            proxyList: this.filterManualNodes(cleanList),
            translator: this.t,
            includeManualSelect: this.includeManualSelect,
            includeAutoSelect: this.includeAutoSelect,
            includePrioritySelect: this.includePrioritySelect
        });

        if (this.residentialGroupName && !members.includes(this.residentialGroupName)) {
            const nodeName = this.t('outboundNames.Node Select');
            const nodeIdx = members.indexOf(nodeName);
            if (nodeIdx >= 0) {
                members.splice(nodeIdx + 1, 0, this.residentialGroupName);
            } else {
                members.push(this.residentialGroupName);
            }
        }

        return members;
    }

    addOutboundGroups(outbounds, proxyList) {
        outbounds.forEach(outbound => {
            if (outbound !== 'Node Select' && outbound !== this.t('outboundNames.Node Select')) {
                const name = this.t(`outboundNames.${outbound}`);
                if (!this.hasProxyGroup(name)) {
                    let proxies;
                    if (REJECT_DEFAULT_RULES.has(outbound)) {
                        proxies = ['REJECT', 'DIRECT'];
                    } else {
                        proxies = this.buildSelectGroupMembers(proxyList);
                        // For rules that should default to DIRECT, move DIRECT to the front
                        if (DIRECT_DEFAULT_RULES.has(outbound)) {
                            proxies = ['DIRECT', ...proxies.filter(p => p !== 'DIRECT')];
                        }
                    }
                    const group = {
                        type: "select",
                        name,
                        proxies
                    };
                    // Add 'use' field if we have proxy-providers and not a REJECT group
                    const providerNames = this.getAllProviderNames();
                    if (providerNames.length > 0 && !REJECT_DEFAULT_RULES.has(outbound)) {
                        group.use = providerNames;
                    }
                    this.config['proxy-groups'].push(group);
                }
            }
        });
    }

    addCustomRuleGroups(proxyList) {
        if (Array.isArray(this.customRules)) {
            this.customRules.forEach(rule => {
                const name = this.t(`outboundNames.${rule.name}`);
                if (!this.hasProxyGroup(name)) {
                    const proxies = this.buildSelectGroupMembers(proxyList);
                    const group = {
                        type: "select",
                        name,
                        proxies
                    };
                    // Add 'use' field if we have proxy-providers
                    const providerNames = this.getAllProviderNames();
                    if (providerNames.length > 0) {
                        group.use = providerNames;
                    }
                    this.config['proxy-groups'].push(group);
                }
            });
        }
    }

    addFallBackGroup(proxyList) {
        const name = this.t('outboundNames.Fall Back');
        if (this.hasProxyGroup(name)) return;
        const proxies = this.buildSelectGroupMembers(proxyList);
        const group = {
            type: "select",
            name,
            proxies
        };
        // Add 'use' field if we have proxy-providers
        const providerNames = this.getAllProviderNames();
        if (providerNames.length > 0) {
            group.use = providerNames;
        }
        this.config['proxy-groups'].push(group);
    }

    /**
     * Merge user-defined proxy groups with system-generated ones
     * Handles same-name groups by merging proxies/use fields and preserving user settings
     * @param {Array} userGroups - User-defined proxy groups from input config
     */
    mergeUserProxyGroups(userGroups) {
        if (!Array.isArray(userGroups)) return;

        const proxyList = this.getProxyList();
        const allProviderNames = new Set(this.getAllProviderNames());

        // Build valid reference set (proxies, groups, special names)
        const groupNames = new Set(
            (this.config['proxy-groups'] || [])
                .map(g => normalizeGroupName(g?.name))
                .filter(Boolean)
        );
        const validRefs = new Set(['DIRECT', 'REJECT']);
        proxyList.forEach(n => validRefs.add(n));
        groupNames.forEach(n => validRefs.add(n));

        userGroups.forEach(userGroup => {
            if (!userGroup?.name) return;

            const existingIndex = findGroupIndexByName(
                this.config['proxy-groups'],
                userGroup.name
            );

            if (existingIndex >= 0) {
                // Merge with existing system group
                const existing = this.config['proxy-groups'][existingIndex];

                // Merge 'use' field (provider references)
                if (Array.isArray(userGroup.use) && userGroup.use.length > 0) {
                    const validUserProviders = userGroup.use.filter(p => allProviderNames.has(p));
                    existing.use = [...new Set([
                        ...(existing.use || []),
                        ...validUserProviders
                    ])];
                }

                // Merge 'proxies' field - validate references first
                if (Array.isArray(userGroup.proxies)) {
                    const validUserProxies = userGroup.proxies.filter(p => validRefs.has(p));
                    existing.proxies = [...new Set([
                        ...(existing.proxies || []),
                        ...validUserProxies
                    ])];
                }

                // Preserve user's custom settings (url, interval)
                if (userGroup.url) existing.url = userGroup.url;
                if (typeof userGroup.interval === 'number') existing.interval = userGroup.interval;
                if (typeof userGroup.lazy === 'boolean') existing.lazy = userGroup.lazy;
            } else {
                // New user-defined group - validate and add
                const newGroup = { ...userGroup };

                // Validate proxies references
                if (Array.isArray(newGroup.proxies)) {
                    newGroup.proxies = newGroup.proxies.filter(p => validRefs.has(p));
                }

                // Validate use (provider) references
                if (Array.isArray(newGroup.use)) {
                    newGroup.use = newGroup.use.filter(p => allProviderNames.has(p));
                }

                // Add group if:
                // 1. Has valid proxies or use, OR
                // 2. Is url-test/fallback type (will be filled by validateProxyGroups)
                const isAutoFillableType = newGroup.type === 'url-test' || newGroup.type === 'fallback';
                if ((newGroup.proxies?.length > 0) || (newGroup.use?.length > 0) || isAutoFillableType) {
                    this.config['proxy-groups'].push(newGroup);
                }
            }
        });
    }

    /**
     * Validate proxy groups before final output
     * Ensures url-test/fallback groups have proxies, fills empty ones with all nodes
     */
    validateProxyGroups() {
        const proxyList = this.getProxyList();
        const providerNames = this.getAllProviderNames();

        (this.config['proxy-groups'] || []).forEach(group => {
            // For url-test/fallback groups, ensure they have proxies or providers
            if ((group.type === 'url-test' || group.type === 'fallback') &&
                (!group.proxies || group.proxies.length === 0) &&
                (!group.use || group.use.length === 0)) {
                // Fill with all available proxies
                group.proxies = this.nodeOptions.filterNotices && !proxyList.length && !providerNames.length
                    ? ['DIRECT'] : [...proxyList];
                // Also use all providers if available
                if (providerNames.length > 0) {
                    group.use = [...providerNames];
                }
            }
        });
    }

    // 生成规则
    generateRules() {
        return generateRules(this.selectedRules, this.customRules);
    }

    formatConfig() {
        const rules = this.generateRules();
        const useMrs = supportsMrsFormat(this.userAgent);
        const { site_rule_providers, ip_rule_providers, remote_rule_providers } = generateClashRuleSets(this.selectedRules, this.customRules, useMrs);
        this.config['rule-providers'] = {
            ...site_rule_providers,
            ...ip_rule_providers,
            ...(remote_rule_providers || {})
        };
        const ruleResults = emitClashRules(
            rules,
            key => key.startsWith('outboundNames.')
                ? this.resolveRuleOutbound(key.slice('outboundNames.'.length))
                : this.t(key)
        );

        // Add proxy-providers if we have any
        if (this.providerUrls.length > 0) {
            this.config['proxy-providers'] = {
                ...this.config['proxy-providers'],
                ...this.generateProxyProviders()
            };
        }

        // Validate proxy groups: fill empty url-test/fallback groups with all proxies
        this.validateProxyGroups();

        sanitizeClashProxyGroups(this.config);

        this.config.rules = [
            // Legacy Clash cores cannot parse nested logical rules.
            // Allow domestic domains (cn) and domestic raw IPs (cn-ip, e.g. Xiaohongshu GSLB) over QUIC.
            ...(useMrs ? ['AND,((NETWORK,UDP),(DST-PORT,443),(NOT,((RULE-SET,cn))),(NOT,((RULE-SET,cn-ip)))),REJECT'] : []),
            ...ruleResults,
            `MATCH,${this.t('outboundNames.Fall Back')}`
        ];

        // Emit DNS-level sinkhole hosts for PCDN domains on Mihomo/Meta clients so non-common-port
        // PCDN traffic (e.g. TCP 4480, UDP 3478, random P2P ports) is blocked before connection.
        if (useMrs) {
            const pcdnRule = rules.find(rule => rule.name === 'PCDN');
            const pcdnDomains = Array.isArray(pcdnRule?.domain_suffix) ? pcdnRule.domain_suffix : [];
            if (pcdnDomains.length > 0) {
                const hosts = (this.config.hosts && typeof this.config.hosts === 'object')
                    ? { ...this.config.hosts }
                    : {};
                pcdnDomains.forEach(domain => {
                    const key = `+.${domain}`;
                    if (!(key in hosts)) {
                        hosts[key] = '127.0.0.1';
                    }
                });
                this.config.hosts = hosts;
                if (this.config.dns && typeof this.config.dns === 'object') {
                    this.config.dns['use-hosts'] = true;
                }
            }
        }

        // Apply global skip-cert-verify
        if (this.skipCertVerify) {
            this.config['skip-cert-verify'] = true;
            // Also apply to all proxies
            if (Array.isArray(this.config.proxies)) {
                this.config.proxies.forEach(proxy => {
                    if (proxy) {
                        proxy['skip-cert-verify'] = true;
                    }
                });
            }
        }

        // Enable Clash UI (external controller/dashboard) when requested or when custom UI params are provided
        if (this.enableClashUI || this.externalController || this.externalUiDownloadUrl) {
            const defaultController = '0.0.0.0:9090';
            const defaultUiPath = './ui';
            const defaultUiName = 'zashboard';
            const defaultUiUrl = 'https://gh-proxy.com/https://github.com/Zephyruso/zashboard/archive/refs/heads/gh-pages.zip';
            const defaultSecret = '';

            const controller = this.externalController || this.config['external-controller'] || defaultController;
            const uiPath = this.config['external-ui'] || defaultUiPath;
            const uiName = this.config['external-ui-name'] || defaultUiName;
            const uiUrl = this.externalUiDownloadUrl || this.config['external-ui-url'] || defaultUiUrl;
            const secret = this.config['secret'] ?? defaultSecret;

            this.config['external-controller'] = controller;
            this.config['external-ui'] = uiPath;
            this.config['external-ui-name'] = uiName;
            this.config['external-ui-url'] = uiUrl;
            this.config['secret'] = secret;
        }

        return yaml.dump(this.config);
    }
}
