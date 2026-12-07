/**
 * Subconverter Configuration Generator
 * Generates subconverter external config file (INI format) from unified rules
 */

import { createTranslator } from '../i18n/index.js';
import { generateRules } from './ruleGenerators.js';
import { DIRECT_DEFAULT_RULES, REJECT_DEFAULT_RULES } from './rules.js';

const REJECT_RULES = new Set(['Adobe', ...REJECT_DEFAULT_RULES]);

const SPEED_TEST_URL = 'http://www.gstatic.com/generate_204';

function escapeRegex(str) {
	return str.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function resolveGroupName(rule, t, defaultOutbound = 'Node Select') {
	const outbound = rule.outbound || rule.name;
	if (outbound === 'DIRECT') return 'DIRECT';
	if (outbound === 'REJECT') return 'REJECT';
	const resolved = outbound === 'Node Select' ? defaultOutbound : outbound;
	return t(`outboundNames.${resolved}`);
}

/**
 * Generate subconverter external config (INI format)
 */
export function generateSubconverterConfig({
	selectedRules = [],
	customRules = [],
	lang = 'zh-CN',
	includeManualSelect = true,
	includeAutoSelect = true,
	includePrioritySelect = false,
	selectNodes = [],
	manualNodes = [],
	priorityNodes
} = {}) {
	const t = createTranslator(lang);
	const rules = generateRules(selectedRules, customRules);
	const defaultOutbound = includeManualSelect
		? 'Node Select'
		: includeAutoSelect
			? 'Auto Select'
			: includePrioritySelect
				? 'Priority Select'
				: 'Fall Back';

	// Regex matching the nodes allowed in the Auto Select group.
	// '.*' matches all nodes (default).
	const selectRegex = selectNodes.length > 0 ? `(${selectNodes.map(escapeRegex).join('|')})` : '.*';
	// Regex matching the nodes allowed in the manual select groups (type: select).
	// '.*' matches all nodes (default).
	const effectiveManualNodes = includeManualSelect ? manualNodes : [];
	const manualRegex = effectiveManualNodes.length > 0 ? `(${effectiveManualNodes.map(escapeRegex).join('|')})` : '.*';

	const lines = ['[custom]'];

	rules.forEach(rule => {
		const groupName = resolveGroupName(rule, t, defaultOutbound);

		if (rule.src_ip_cidr) {
			rule.src_ip_cidr.forEach(cidr => {
				if (cidr) lines.push(`ruleset=${groupName},[]SRC-IP-CIDR,${cidr}`);
			});
		}
	});

	rules.forEach(rule => {
		const groupName = resolveGroupName(rule, t, defaultOutbound);

		if (rule.domain_suffix) {
			rule.domain_suffix.forEach(suffix => {
				if (suffix) lines.push(`ruleset=${groupName},[]DOMAIN-SUFFIX,${suffix}`);
			});
		}
		if (rule.domain_keyword) {
			rule.domain_keyword.forEach(keyword => {
				if (keyword) lines.push(`ruleset=${groupName},[]DOMAIN-KEYWORD,${keyword}`);
			});
		}
		if (rule.site_rules) {
			rule.site_rules.forEach(site => {
				if (site) lines.push(`ruleset=${groupName},[]GEOSITE,${site}`);
			});
		}
		if (rule.remote_rules) {
			rule.remote_rules.filter(remote => !remote.match_phase || remote.match_phase === 'domain').forEach(remote => {
				if (remote.type === 'clash-domain') {
					lines.push(`ruleset=${groupName},clash-domain:${remote.url}`);
				} else if (remote.type === 'clash-classic') {
					lines.push(`ruleset=${groupName},clash-classic:${remote.url}`);
				}
			});
		}
	});

	rules.forEach(rule => {
		const groupName = resolveGroupName(rule, t, defaultOutbound);
		const noResolve = rule.ip_no_resolve ? ',no-resolve' : '';
		(rule.remote_rules || []).filter(remote => remote.match_phase === 'ip').forEach(remote => {
			lines.push(`ruleset=${groupName},${remote.type}:${remote.url}`);
		});

		if (rule.ip_rules) {
			rule.ip_rules.forEach(ip => {
				if (ip) lines.push(`ruleset=${groupName},[]GEOIP,${ip}${noResolve}`);
			});
		}
		if (rule.ip_cidr) {
			rule.ip_cidr.forEach(cidr => {
				if (cidr) lines.push(`ruleset=${groupName},[]IP-CIDR,${cidr}`);
			});
		}
	});

	rules.forEach(rule => {
		(rule.remote_rules || []).filter(remote => remote.match_phase === 'fallback').forEach(remote => {
			lines.push(`ruleset=${resolveGroupName(rule, t, defaultOutbound)},${remote.type}:${remote.url}`);
		});
	});

	const fallBackName = t('outboundNames.Fall Back');
	lines.push(`ruleset=${fallBackName},[]FINAL`);

	lines.push('');

	const nodeSelectName = t('outboundNames.Node Select');
	const autoSelectName = t('outboundNames.Auto Select');
	const prioritySelectName = t('outboundNames.Priority Select');
	const selectorGroupPrefixes = [
		...(includeManualSelect ? [`[]${nodeSelectName}`] : []),
		...(includeAutoSelect ? [`[]${autoSelectName}`] : []),
		...(includePrioritySelect ? [`[]${prioritySelectName}`] : [])
	];

	if (includeManualSelect) {
		lines.push([
			`custom_proxy_group=${nodeSelectName}`,
			'select',
			...(includeAutoSelect ? [`[]${autoSelectName}`] : []),
			...(includePrioritySelect ? [`[]${prioritySelectName}`] : []),
			'[]DIRECT',
			manualRegex
		].join('`'));
	}

	if (includeAutoSelect) {
		lines.push(`custom_proxy_group=${autoSelectName}\`url-test\`${selectRegex}\`${SPEED_TEST_URL}\`300,,50`);
	}

	if (includePrioritySelect) {
		const matchers = [];
		if (!Array.isArray(priorityNodes)) {
			matchers.push(priorityNodes === null ? '.*' : manualRegex);
		} else if (priorityNodes.length > 0) {
			const escapedNames = priorityNodes.map(name => escapeRegex(name).replaceAll('`', '\\x60'));
			matchers.push(`^(${escapedNames.join('|')})$`);
		}
		lines.push([`custom_proxy_group=${prioritySelectName}`, 'select', ...matchers, '[]DIRECT'].join('`'));
	}

	const processedGroups = new Set();
	if (includeManualSelect) processedGroups.add(nodeSelectName);
	if (includeAutoSelect) processedGroups.add(autoSelectName);
	if (includePrioritySelect) processedGroups.add(prioritySelectName);

	const BUILTIN_OUTBOUNDS = new Set(['DIRECT', 'REJECT']);

	rules.forEach(rule => {
		const outbound = rule.outbound || rule.name;
		if (BUILTIN_OUTBOUNDS.has(outbound)) return;
		if (!includeManualSelect && outbound === 'Node Select' && defaultOutbound === 'Fall Back') return;

		const groupName = resolveGroupName(rule, t, defaultOutbound);
		if (processedGroups.has(groupName)) return;
		processedGroups.add(groupName);

		if (REJECT_RULES.has(outbound)) {
			lines.push(`custom_proxy_group=${groupName}\`select\`[]REJECT\`[]DIRECT`);
		} else if (DIRECT_DEFAULT_RULES.has(rule.name)) {
			lines.push([`custom_proxy_group=${groupName}`, 'select', '[]DIRECT', ...selectorGroupPrefixes].join('`'));
		} else {
			lines.push([`custom_proxy_group=${groupName}`, 'select', ...selectorGroupPrefixes, '[]DIRECT', manualRegex].join('`'));
		}
	});

	if (!processedGroups.has(fallBackName)) {
		lines.push([`custom_proxy_group=${fallBackName}`, 'select', ...selectorGroupPrefixes, '[]DIRECT', manualRegex].join('`'));
	}

	lines.push('');
	lines.push('enable_rule_generator=true');
	lines.push('overwrite_original_rules=true');

	return lines.filter((line, index) => !line.startsWith('ruleset=') || lines.indexOf(line) === index).join('\n');
}
