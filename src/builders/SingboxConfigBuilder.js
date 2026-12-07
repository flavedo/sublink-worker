
import { SING_BOX_CONFIG, generateRuleSets, generateRules, getOutbounds, PREDEFINED_RULE_SETS, DIRECT_DEFAULT_RULES, REJECT_DEFAULT_RULES } from '../config/index.js';
import { BaseConfigBuilder } from './BaseConfigBuilder.js';
import { deepCopy } from '../utils.js';
import { addProxyWithDedup } from './helpers/proxyHelpers.js';
import { buildSelectorMembers as buildSelectorMemberList, buildNodeSelectMembers, buildPrioritySelectMembers, uniqueNames } from './helpers/groupBuilder.js';
import { normalizeGroupName } from './helpers/groupNameUtils.js';

export class SingboxConfigBuilder extends BaseConfigBuilder {
    constructor(inputString, selectedRules, customRules, baseConfig, lang, userAgent, enableClashUI = false, externalController, externalUiDownloadUrl, singboxVersion = '1.12', includeAutoSelect = true, includePrioritySelect = false, selectNodes = [], manualNodes = [], nodeOptions = {}) {
        const resolvedBaseConfig = baseConfig ?? SING_BOX_CONFIG;
        super(inputString, resolvedBaseConfig, lang, userAgent, includeAutoSelect, includePrioritySelect, selectNodes, manualNodes, nodeOptions);

        this.selectedRules = selectedRules;
        this.customRules = customRules;
        this.enableClashUI = enableClashUI;
        this.externalController = externalController;
        this.externalUiDownloadUrl = externalUiDownloadUrl;
        this.singboxVersion = singboxVersion;  // '1.11' or '1.12'

        if (this.config?.dns?.servers?.length > 0) {
            this.config.dns.servers[0].detour = this.t(`outboundNames.${this.getDefaultProxyOutbound()}`);
        }
    }

    /**
     * Check if subscription format is compatible for use as Sing-Box outbound_provider
     * Only available in Sing-Box 1.12+
     * @param {'clash'|'singbox'|'unknown'} format - Detected subscription format
     * @returns {boolean} - True if format is Sing-Box JSON and version supports providers
     */
    isCompatibleProviderFormat(format) {
        // outbound_providers only supported in Sing-Box 1.12+
        if (this.singboxVersion === '1.11') {
            return false;
        }
        return format === 'singbox';
    }

    /**
     * Generate outbound_providers configuration from collected URLs
     * @returns {object[]} - Array of outbound provider objects
     */
    generateOutboundProviders() {
        return this.providerUrls.map((url, index) => ({
            tag: `_auto_provider_${index + 1}`,
            type: 'http',
            download_url: url,
            path: `./providers/_auto_provider_${index + 1}.json`,
            download_interval: '24h',
            health_check: {
                enabled: true,
                url: 'https://www.gstatic.com/generate_204',
                interval: '5m'
            }
        }));
    }

    /**
     * Get list of provider tags
     * @returns {string[]} - Array of provider tags
     */
    getProviderTags() {
        return this.providerUrls.map((_, index) => `_auto_provider_${index + 1}`);
    }

    /**
     * Get all provider tags (user-defined + auto-generated)
     * @returns {string[]} - Array of provider tags
     */
    getAllProviderTags() {
        if (this.singboxVersion === '1.11') {
            return [];
        }
        const existingTags = Array.isArray(this.config.outbound_providers)
            ? this.config.outbound_providers.map(p => p?.tag).filter(Boolean)
            : [];
        const autoTags = this.getProviderTags();
        return [...new Set([...existingTags, ...autoTags])];
    }

    getProxies() {
        return this.config.outbounds.filter(outbound => outbound?.server != undefined);
    }

    getProxyName(proxy) {
        return proxy.tag;
    }

    convertProxy(proxy) {
        // Create a shallow copy to avoid mutating the original
        const sanitized = { ...proxy };

        // Remove Clash-specific fields that are not valid in sing-box outbound configuration
        // In sing-box, UDP is controlled by 'network' field (defaults to both tcp and udp)
        // The 'udp: true/false' field is a Clash/Clash Meta specific setting
        delete sanitized.udp;

        // Remove 'alpn' from root level - it should only exist inside 'tls' object for sing-box
        // For protocols like vless/vmess, alpn belongs inside the tls configuration
        if (sanitized.alpn && sanitized.tls) {
            // Move alpn into tls if tls exists and doesn't have alpn
            if (!sanitized.tls.alpn) {
                sanitized.tls = { ...sanitized.tls, alpn: sanitized.alpn };
            }
            delete sanitized.alpn;
        } else if (sanitized.alpn && !sanitized.tls) {
            // No TLS, remove alpn entirely
            delete sanitized.alpn;
        }

        // Remove packet_encoding for now - it's version-specific in sing-box
        // xudp is default in newer versions
        delete sanitized.packet_encoding;

        return sanitized;
    }

    addProxyToConfig(proxy) {
        this.config.outbounds = this.config.outbounds || [];
        return addProxyWithDedup(this.config.outbounds, proxy, {
            exactName: this.nodeOptions.compactNames,
            getName: (item) => item?.tag,
            setName: (item, name) => {
                if (item) item.tag = name;
            },
            isSame: (existing = {}, incoming = {}) => {
                const { tag: _incomingTag, ...restIncoming } = incoming;
                const { tag: _existingTag, ...restExisting } = existing;
                return JSON.stringify(restIncoming) === JSON.stringify(restExisting);
            }
        });
    }

    hasOutboundTag(tag) {
        const target = normalizeGroupName(tag);
        return (this.config.outbounds || []).some(outbound => normalizeGroupName(outbound?.tag) === target);
    }

    addAutoSelectGroup(proxyList) {
        if (!this.includeAutoSelect) return;
        this.config.outbounds = this.config.outbounds || [];
        const tag = this.t('outboundNames.Auto Select');
        if (this.hasOutboundTag(tag)) return;

        const group = {
            type: "urltest",
            tag,
            outbounds: deepCopy(uniqueNames(this.filterSelectableNodes(proxyList)))
        };

        // Add 'providers' field if we have outbound_providers
        const providerTags = this.getAllProviderTags();
        if (providerTags.length > 0) {
            group.providers = providerTags;
        }

        this.config.outbounds.unshift(group);
    }

    addPrioritySelectGroup(proxyList) {
        if (!this.includePrioritySelect) return;
        this.config.outbounds = this.config.outbounds || [];
        const tag = this.t('outboundNames.Priority Select');
        const existing = this.config.outbounds.findIndex(outbound => normalizeGroupName(outbound?.tag) === normalizeGroupName(tag));
        if (existing >= 0 && !this.hasPriorityNodeFilter) return;
        const members = buildPrioritySelectMembers({
            proxyList: this.filterPriorityNodes(proxyList),
            translator: this.t
        });

        const group = {
            type: "selector",
            tag,
            outbounds: members
        };

        const providerTags = this.getAllProviderTags();
        if (!this.hasPriorityNodeFilter && providerTags.length > 0) {
            group.providers = providerTags;
        }

        if (existing >= 0) this.config.outbounds[existing] = group;
        else this.config.outbounds.unshift(group);
    }

    addNodeSelectGroup(proxyList) {
        if (!this.includeManualSelect) return;
        this.config.outbounds = this.config.outbounds || [];
        const tag = this.t('outboundNames.Node Select');
        if (this.hasOutboundTag(tag)) return;
        const members = buildNodeSelectMembers({
            proxyList: this.filterManualNodes(proxyList),
            translator: this.t,
            includeAutoSelect: this.includeAutoSelect,
            includePrioritySelect: this.includePrioritySelect
        });

        const group = {
            type: "selector",
            tag,
            outbounds: members
        };

        // Add 'providers' field if we have outbound_providers
        const providerTags = this.getAllProviderTags();
        if (providerTags.length > 0) {
            group.providers = providerTags;
        }

        this.config.outbounds.unshift(group);
    }

    buildSelectorMembers(proxyList = []) {
        return buildSelectorMemberList({
            proxyList: this.filterManualNodes(proxyList),
            translator: this.t,
            includeManualSelect: this.includeManualSelect,
            includeAutoSelect: this.includeAutoSelect,
            includePrioritySelect: this.includePrioritySelect
        });
    }

    addOutboundGroups(outbounds, proxyList) {
        outbounds.forEach(outbound => {
            if (outbound !== 'Node Select' && outbound !== this.t('outboundNames.Node Select')) {
                let selectorMembers;
                if (REJECT_DEFAULT_RULES.has(outbound)) {
                    selectorMembers = ['REJECT', 'DIRECT'];
                } else {
                    selectorMembers = this.buildSelectorMembers(proxyList);
                    // For rules that should default to DIRECT, move DIRECT to the front
                    if (DIRECT_DEFAULT_RULES.has(outbound)) {
                        selectorMembers = ['DIRECT', ...selectorMembers.filter(p => p !== 'DIRECT')];
                    }
                }
                const tag = this.t(`outboundNames.${outbound}`);
                if (this.hasOutboundTag(tag)) {
                    return;
                }
                this.config.outbounds.push({
                    type: "selector",
                    tag,
                    outbounds: selectorMembers
                });
            }
        });
    }

    addCustomRuleGroups(proxyList) {
        if (Array.isArray(this.customRules)) {
            this.customRules.forEach(rule => {
                const selectorMembers = this.buildSelectorMembers(proxyList);
                if (this.hasOutboundTag(rule.name)) return;
                this.config.outbounds.push({
                    type: "selector",
                    tag: rule.name,
                    outbounds: selectorMembers
                });
            });
        }
    }

    addFallBackGroup(proxyList) {
        const selectorMembers = this.buildSelectorMembers(proxyList);
        if (this.hasOutboundTag(this.t('outboundNames.Fall Back'))) return;
        this.config.outbounds.push({
            type: "selector",
            tag: this.t('outboundNames.Fall Back'),
            outbounds: selectorMembers
        });
    }

    /**
     * Merge user-defined proxy groups (selector/urltest outbounds) with system-generated ones
     * Handles same-tag groups by merging outbounds/providers fields
     * @param {Array} userGroups - User-defined proxy groups from input config (converted to Clash format)
     */
    mergeUserProxyGroups(userGroups) {
        if (!Array.isArray(userGroups)) return;

        const proxyList = this.getProxyList();
        const validProxyTags = new Set(proxyList);
        const allProviderTags = new Set(this.getAllProviderTags());

        // Build valid reference set (proxy tags, group tags, special names)
        const groupTags = new Set(
            (this.config.outbounds || [])
                .filter(o => o.type === 'selector' || o.type === 'urltest')
                .map(o => normalizeGroupName(o?.tag))
                .filter(Boolean)
        );
        const validRefs = new Set(['DIRECT', 'REJECT', 'direct', 'block']);
        proxyList.forEach(n => validRefs.add(n));
        groupTags.forEach(n => validRefs.add(n));

        userGroups.forEach(userGroup => {
            if (!userGroup?.name) return;

            // Find existing outbound by normalized tag/name
            const existingIndex = (this.config.outbounds || []).findIndex(o =>
                normalizeGroupName(o?.tag) === normalizeGroupName(userGroup.name)
            );

            if (existingIndex >= 0) {
                // Merge with existing system group
                const existing = this.config.outbounds[existingIndex];

                // Merge 'providers' field (Sing-Box uses 'providers' not 'use')
                if (Array.isArray(userGroup.use) && userGroup.use.length > 0) {
                    const validUserProviders = userGroup.use.filter(p => allProviderTags.has(p));
                    existing.providers = [...new Set([
                        ...(existing.providers || []),
                        ...validUserProviders
                    ])];
                }

                // Merge 'outbounds' field (equivalent to Clash 'proxies')
                if (Array.isArray(userGroup.proxies) && userGroup.proxies.length > 0) {
                    const validUserOutbounds = userGroup.proxies.filter(p => validRefs.has(p));
                    existing.outbounds = [...new Set([
                        ...(existing.outbounds || []),
                        ...validUserOutbounds
                    ])];
                }

                // Preserve user's custom settings
                if (userGroup.url) existing.url = userGroup.url;
                if (typeof userGroup.interval === 'number') {
                    existing.interval = `${userGroup.interval}s`;
                }
            } else {
                // New user-defined group - convert from Clash format and add
                const newOutbound = {
                    type: userGroup.type === 'url-test' ? 'urltest' : 'selector',
                    tag: userGroup.name
                };

                // Validate outbounds references
                if (Array.isArray(userGroup.proxies)) {
                    newOutbound.outbounds = userGroup.proxies.filter(p => validRefs.has(p));
                }

                // Validate providers references
                if (Array.isArray(userGroup.use)) {
                    const validProviders = userGroup.use.filter(p => allProviderTags.has(p));
                    if (validProviders.length > 0) {
                        newOutbound.providers = validProviders;
                    }
                }

                // Only add if has valid outbounds or providers
                if ((newOutbound.outbounds?.length > 0) || (newOutbound.providers?.length > 0)) {
                    this.config.outbounds.push(newOutbound);
                }
            }
        });
    }

    /**
     * Validate outbounds before final output
     * Ensures urltest groups have outbounds, fills empty ones with all proxy tags
     */
    validateOutbounds() {
        const proxyList = this.getProxyList();
        const providerTags = this.getAllProviderTags();

        (this.config.outbounds || []).forEach(outbound => {
            // For urltest groups, ensure they have outbounds or providers
            if (outbound.type === 'urltest' &&
                (!outbound.outbounds || outbound.outbounds.length === 0) &&
                (!outbound.providers || outbound.providers.length === 0)) {
                // Fill with all available proxy tags
                outbound.outbounds = this.nodeOptions.filterNotices && !proxyList.length && !providerTags.length
                    ? ['DIRECT'] : [...proxyList];
                // Also use all providers if available
                if (providerTags.length > 0) {
                    outbound.providers = [...providerTags];
                }
            }
        });
    }

    formatConfig() {
        const rules = generateRules(this.selectedRules, this.customRules);
        const { site_rule_sets, ip_rule_sets } = generateRuleSets(this.selectedRules, this.customRules);

        this.config.route.rule_set = [...site_rule_sets, ...ip_rule_sets];

        // Add outbound_providers if we have any
        if (this.providerUrls.length > 0) {
            const existingProviders = Array.isArray(this.config.outbound_providers) ? this.config.outbound_providers : [];
            const newProviders = this.generateOutboundProviders();
            this.config.outbound_providers = [...existingProviders, ...newProviders];
        }

        // Validate outbounds: fill empty urltest groups with all proxies
        this.validateOutbounds();

        const attachProtocolIfNeeded = (entry, rule) => {
            if (Array.isArray(rule?.protocol) && rule.protocol.length > 0) {
                entry.protocol = rule.protocol;
            }
            return entry;
        };

        const hasMatchValues = (value) => {
            if (Array.isArray(value)) return value.length > 0;
            if (typeof value === 'string') return value.trim() !== '';
            return false;
        };

        rules.filter(rule => Array.isArray(rule.src_ip_cidr) && rule.src_ip_cidr.length > 0).map(rule => {
            this.config.route.rules.push(attachProtocolIfNeeded({
                source_ip_cidr: rule.src_ip_cidr,
                outbound: this.resolveRuleOutbound(rule.outbound)
            }, rule));
        });

        rules.forEach(rule => {
            if (hasMatchValues(rule.domain_suffix) || hasMatchValues(rule.domain_keyword)) {
                const entry = { outbound: this.resolveRuleOutbound(rule.outbound) };
                if (hasMatchValues(rule.domain_suffix)) entry.domain_suffix = rule.domain_suffix;
                if (hasMatchValues(rule.domain_keyword)) entry.domain_keyword = rule.domain_keyword;
                this.config.route.rules.push(attachProtocolIfNeeded(entry, rule));
            }
            const sites = (rule.geo_site_rules || rule.site_rules || []).filter(Boolean);
            if (sites.length) {
                this.config.route.rules.push(attachProtocolIfNeeded({
                    rule_set: sites,
                    outbound: this.resolveRuleOutbound(rule.outbound)
                }, rule));
            }
        });

        rules.filter(rule => !!rule.ip_rules[0]).map(rule => {
            this.config.route.rules.push(attachProtocolIfNeeded({
                rule_set: [
                    ...(rule.ip_rules
                        .map(ip => ip.trim())
                        .filter(ip => ip !== '')
                        .map(ip => `${ip}-ip`))
                ],
                outbound: this.resolveRuleOutbound(rule.outbound)
            }, rule));
        });

        rules.filter(rule => hasMatchValues(rule.ip_cidr)).map(rule => {
            this.config.route.rules.push(attachProtocolIfNeeded({
                ip_cidr: rule.ip_cidr,
                outbound: this.resolveRuleOutbound(rule.outbound)
            }, rule));
        });

        const seenRules = new Set();
        this.config.route.rules = this.config.route.rules.filter(rule => {
            const key = JSON.stringify(rule);
            if (seenRules.has(key)) return false;
            seenRules.add(key);
            return true;
        });

        this.config.route.rules.unshift(
            { clash_mode: 'direct', outbound: 'DIRECT' },
            { clash_mode: 'global', outbound: this.t(`outboundNames.${this.getDefaultProxyOutbound()}`) },
            { action: 'sniff' },
            { protocol: 'dns', action: 'hijack-dns' }
        );

        this.config.route.auto_detect_interface = true;
        this.config.route.final = this.t('outboundNames.Fall Back');
        // 如果启用了 Clash UI，添加配置
        // 如果启用 Clash UI 或传入了自定义参数，添加/覆盖 Clash API 配置
        if (this.enableClashUI || this.externalController || this.externalUiDownloadUrl) {
            const defaultExternalController = "0.0.0.0:9090";
            const defaultExternalUiDownloadUrl = "https://gh-proxy.com/https://github.com/Zephyruso/zashboard/archive/refs/heads/gh-pages.zip";
            const defaultExternalUi = "./ui";
            const defaultSecret = "";
            const defaultDownloadDetour = "DIRECT";
            const defaultClashMode = "rule";

            this.config.experimental = this.config.experimental || {};
            const existingClashApi = this.config.experimental.clash_api || {};

            const externalController = this.externalController || existingClashApi.external_controller || defaultExternalController;
            const externalUiDownloadUrl = this.externalUiDownloadUrl || existingClashApi.external_ui_download_url || defaultExternalUiDownloadUrl;
            const externalUi = existingClashApi.external_ui || defaultExternalUi;
            const secret = existingClashApi.secret ?? defaultSecret;
            const externalUiDownloadDetour = existingClashApi.external_ui_download_detour || defaultDownloadDetour;
            const clashMode = existingClashApi.default_mode || defaultClashMode;

            this.config.experimental.clash_api = {
                ...existingClashApi,
                external_controller: externalController,
                external_ui: externalUi,
                external_ui_download_url: externalUiDownloadUrl,
                external_ui_download_detour: externalUiDownloadDetour,
                secret,
                default_mode: clashMode
            };
        }
        return this.config;
    }
}
