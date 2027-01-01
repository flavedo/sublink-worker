/**
 * Rule Generators
 * Functions for generating rules and rule sets
 */

import { UNIFIED_RULES, PREDEFINED_RULE_SETS, SITE_RULE_SETS, IP_RULE_SETS, CLASH_SITE_RULE_SETS, CLASH_IP_RULE_SETS, DNS_POLICY_RULE_SETS, RULE_PRIORITIES } from './rules.js';
import { CLASH_CONFIG } from './clashConfig.js';
import { SITE_RULE_SET_BASE_URL, IP_RULE_SET_BASE_URL, CLASH_SITE_RULE_SET_BASE_URL, CLASH_IP_RULE_SET_BASE_URL } from './ruleUrls.js';

function toStringArray(value) {
	if (Array.isArray(value)) {
		return value
			.filter(x => typeof x === 'string').map(x => x.trim())
			.filter(Boolean);
	}
	if (typeof value === 'string') {
		return value.split(',').map(x => x.trim()).filter(Boolean);
	}
	return [];
}

// Helper function to get outbounds based on selected rule names
export function getOutbounds(selectedRuleNames) {
	if (!selectedRuleNames || !Array.isArray(selectedRuleNames)) {
		return [];
	}
	const seen = new Set();
	const result = [];
	const BUILTIN = new Set(['DIRECT', 'REJECT']);
	UNIFIED_RULES
		.filter(rule => selectedRuleNames.includes(rule.name))
		.forEach(rule => {
			const outbound = rule.outbound || rule.name;
			if (!BUILTIN.has(outbound) && !seen.has(outbound)) {
				seen.add(outbound);
				result.push(outbound);
			}
		});
	return result;
}

const SOCIAL_MEDIA_SITE_TO_RULE = {
	twitter: 'X',
	reddit: 'Reddit',
	instagram: 'Instagram',
	discord: 'Discord'
};

/**
 * Resolve the target outbound for domain overrides that must precede Ad Block.
 */
function resolveAdblockBypassOutbound(rule, selectedRuleSet) {
	if (selectedRuleSet.has(rule.name)) {
		return rule.outbound || rule.name;
	}
	if (rule.name === 'Instagram') {
		if (selectedRuleSet.has('Social Media')) return 'Social Media';
		if (selectedRuleSet.has('Ad Block') && selectedRuleSet.has('GFW')) return 'Node Select';
	}
	return null;
}

// Helper function to generate rules based on selected rule names
export function generateRules(selectedRules = [], customRules = []) {
	if (typeof selectedRules === 'string' && PREDEFINED_RULE_SETS[selectedRules]) {
		selectedRules = PREDEFINED_RULE_SETS[selectedRules];
	}

	if (!selectedRules || selectedRules.length === 0) {
		selectedRules = PREDEFINED_RULE_SETS.minimal;
	}

	const selectedRuleSet = new Set(selectedRules);
	const sortedUnifiedRules = [...UNIFIED_RULES].sort(
		(a, b) => (RULE_PRIORITIES[a.name] ?? 50) - (RULE_PRIORITIES[b.name] ?? 50)
	);
	const adBlockPriority = RULE_PRIORITIES['Ad Block'] ?? 10;
	const adblockBypassRules = sortedUnifiedRules
		.filter(rule => Array.isArray(rule.adblock_bypass_domain_suffix) && rule.adblock_bypass_domain_suffix.length > 0)
		.map(rule => {
			const outbound = resolveAdblockBypassOutbound(rule, selectedRuleSet);
			if (!outbound) return null;
			return {
				site_rules: [],
				ip_rules: [],
				ip_no_resolve: false,
				domain_suffix: rule.adblock_bypass_domain_suffix,
				outbound,
				name: `${rule.name} (Ad Block Bypass)`
			};
		})
		.filter(Boolean);

	const rules = [];
	let bypassInserted = false;
	const flushBypassRules = () => {
		if (!bypassInserted && adblockBypassRules.length > 0) {
			rules.push(...adblockBypassRules);
			bypassInserted = true;
		}
	};

	sortedUnifiedRules.forEach(rule => {
		if ((RULE_PRIORITIES[rule.name] ?? 50) >= adBlockPriority) {
			flushBypassRules();
		}
		if (selectedRuleSet.has(rule.name)) {
			rules.push({
				site_rules: rule.name === 'Social Media'
					? rule.site_rules.filter(site => !selectedRuleSet.has(SOCIAL_MEDIA_SITE_TO_RULE[site]))
					: rule.site_rules,
				geo_site_rules: rule.geo_site_rules,
				ip_rules: rule.ip_rules,
				ip_no_resolve: rule.ip_no_resolve || false,
				domain_suffix: rule?.domain_suffix,
				ip_cidr: rule?.ip_cidr,
				remote_rules: rule?.remote_rules,
				outbound: rule.outbound || rule.name,
				name: rule.name
			});
		}
	});
	flushBypassRules();

	[...customRules].reverse().forEach((rule) => {
		rules.unshift({
			site_rules: toStringArray(rule.site),
			ip_rules: toStringArray(rule.ip),
			domain_suffix: toStringArray(rule.domain_suffix),
			domain_keyword: toStringArray(rule.domain_keyword),
			ip_cidr: toStringArray(rule.ip_cidr),
			src_ip_cidr: toStringArray(rule.src_ip_cidr),
			protocol: toStringArray(rule.protocol),
			outbound: rule.name
		});
	});

	return rules;
}

export function generateRuleSets(selectedRules = [], customRules = []) {
	if (typeof selectedRules === 'string' && PREDEFINED_RULE_SETS[selectedRules]) {
		selectedRules = PREDEFINED_RULE_SETS[selectedRules];
	}

	if (!selectedRules || selectedRules.length === 0) {
		selectedRules = PREDEFINED_RULE_SETS.minimal;
	}

	const selectedRulesSet = new Set(selectedRules);

	const siteRuleSets = new Set();
	const ipRuleSets = new Set();

	// dns.rules 里 rule_set: 引用的规则集必须存在（否则 sing-box 配置无效）
	DNS_POLICY_RULE_SETS.forEach(rule => siteRuleSets.add(rule));

	const ruleSets = [];

	UNIFIED_RULES.forEach(rule => {
		if (selectedRulesSet.has(rule.name)) {
			rule.site_rules.forEach(siteRule => siteRuleSets.add(siteRule));
			(rule.geo_site_rules || []).forEach(siteRule => siteRuleSets.add(siteRule));
			rule.ip_rules.forEach(ipRule => ipRuleSets.add(ipRule));
		}
	});

	const site_rule_sets = Array.from(siteRuleSets).map(rule => ({
		tag: rule,
		type: 'remote',
		format: 'binary',
		url: `${SITE_RULE_SET_BASE_URL}${SITE_RULE_SETS[rule]}`,
	}));

	const ip_rule_sets = Array.from(ipRuleSets).map(rule => ({
		tag: `${rule}-ip`,
		type: 'remote',
		format: 'binary',
		url: `${IP_RULE_SET_BASE_URL}${IP_RULE_SETS[rule]}`,
	}));

	if (customRules) {
		customRules.forEach(rule => {
			toStringArray(rule.site).forEach(site => {
				site_rule_sets.push({
					tag: site,
					type: 'remote',
					format: 'binary',
					url: `${SITE_RULE_SET_BASE_URL}geosite-${site}.srs`,
				});
			});
			toStringArray(rule.ip).forEach(ip => {
				ip_rule_sets.push({
					tag: `${ip}-ip`,
					type: 'remote',
					format: 'binary',
					url: `${IP_RULE_SET_BASE_URL}geoip-${ip}.srs`,
				});
			});
		});
	}

	ruleSets.push(...site_rule_sets, ...ip_rule_sets);

	return { site_rule_sets, ip_rule_sets };
}

// Generate rule sets for Clash using .mrs format
export function generateClashRuleSets(selectedRules = [], customRules = [], useMrs = true) {
	if (typeof selectedRules === 'string' && PREDEFINED_RULE_SETS[selectedRules]) {
		selectedRules = PREDEFINED_RULE_SETS[selectedRules];
	}

	if (!selectedRules || selectedRules.length === 0) {
		selectedRules = PREDEFINED_RULE_SETS.minimal;
	}

	// Determine format based on client compatibility
	const format = useMrs ? 'mrs' : 'yaml';
	const ext = useMrs ? '.mrs' : '.yaml';

	const selectedRulesSet = new Set(selectedRules);

	const siteRuleSets = new Set();
	const ipRuleSets = new Set();
	const remote_rule_providers = {};

	UNIFIED_RULES.forEach(rule => {
		if (selectedRulesSet.has(rule.name)) {
			rule.site_rules.forEach(siteRule => siteRuleSets.add(siteRule));
			rule.ip_rules.forEach(ipRule => ipRuleSets.add(ipRule));
			if (Array.isArray(rule.remote_rules)) {
				rule.remote_rules.forEach(remote => {
					const providerName = remote.name || remote.url.split('/').pop().replace(/\.ya?ml$/, '');
					const behavior = remote.behavior || (
						remote.type === 'clash-domain' ? 'domain' :
						remote.type === 'clash-classic' ? 'classical' :
						remote.type === 'clash-ipcidr' ? 'ipcidr' : 'classical'
					);
					const useRemoteMrs = Boolean(useMrs && remote.mrs_url);
					const remoteFormat = useRemoteMrs ? 'mrs' : (remote.format || 'yaml');
					const remoteExt = remoteFormat === 'mrs' ? '.mrs' : '.yaml';
					remote_rule_providers[providerName] = {
						type: 'http',
						format: remoteFormat,
						behavior: behavior,
						url: useRemoteMrs ? remote.mrs_url : remote.url,
						path: `./ruleset/${providerName}${remoteExt}`,
						interval: remote.interval || 86400
					};
				});
			}
		}
	});

	// dns.nameserver-policy 用 rule-set: 引用这些规则集，即使没勾选对应分流规则也必须存在
	DNS_POLICY_RULE_SETS.forEach(rule => siteRuleSets.add(rule));
	Object.keys(CLASH_CONFIG.dns['nameserver-policy']).forEach(policy => {
		if (policy.startsWith('rule-set:') && policy !== 'rule-set:mteam') {
			policy.slice('rule-set:'.length).split(',').forEach(rule => siteRuleSets.add(rule));
		}
	});
	// Mihomo/Meta 的全局 QUIC 拦截规则通过 cn-ip 放行国内裸 IP（如小红书 GSLB），即使未勾选 Location:CN 也需保留
	if (useMrs) {
		ipRuleSets.add('cn');
	}

	const site_rule_providers = {};
	const ip_rule_providers = {};

	Array.from(siteRuleSets).forEach(rule => {
		site_rule_providers[rule] = {
			type: 'http',
			format: format,
			behavior: 'domain',
			url: rule === 'category-game-platforms-download'
				? `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/${rule}${ext}`
				: `${CLASH_SITE_RULE_SET_BASE_URL}${rule}${ext}`,
			path: `./ruleset/${rule}${ext}`,
			interval: 86400
		};
	});

	Array.from(ipRuleSets).forEach(rule => {
		ip_rule_providers[`${rule}-ip`] = {
			type: 'http',
			format: format,
			behavior: 'ipcidr',
			url: `${CLASH_IP_RULE_SET_BASE_URL}${rule}${ext}`,
			path: `./ruleset/${rule}-ip${ext}`,
			interval: 86400
		};
	});

	const mteam = UNIFIED_RULES.find(rule => rule.name === 'MTeam');
	site_rule_providers.mteam = {
		type: 'inline',
		behavior: 'domain',
		format: 'yaml',
		payload: mteam.domain_suffix.map(domain => `+.${domain}`)
	};

	// Add custom rules
	if (customRules) {
		customRules.forEach(rule => {
			toStringArray(rule.site).forEach(site => {
				site_rule_providers[site] = {
					type: 'http',
					format: format,
					behavior: 'domain',
					url: `${CLASH_SITE_RULE_SET_BASE_URL}${site}${ext}`,
					path: `./ruleset/${site}${ext}`,
					interval: 86400
				};
			});
			toStringArray(rule.ip).forEach(ip => {
				ip_rule_providers[`${ip}-ip`] = {
					type: 'http',
					format: format,
					behavior: 'ipcidr',
					url: `${CLASH_IP_RULE_SET_BASE_URL}${ip}${ext}`,
					path: `./ruleset/${ip}-ip${ext}`,
					interval: 86400
				};
			});
		});
	}

	return { site_rule_providers, ip_rule_providers, remote_rule_providers };
}
