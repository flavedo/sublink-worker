import { decodeBase64, encodeBase64 } from '../utils.js';

const NOTICE_PREFIX = /^(?:公告|重要提示|温馨提示|使用说明|剩余流量|流量剩余|流量重置|(?:套餐|订阅)?(?:到期|有效期)(?:时间|日期)?|剩余(?:天数|日期|时间))(?=$|[\s:：\]】!！\d])/;
const REMAINING_QUOTA = /^剩余\s*[:：]?\s*\d+(?:\.\d+)?\s*(?:天|[kmgt]i?b\b)/i;
const ENGLISH_NOTICE = /^(?:(?:traffic|data|bandwidth)\s*(?:left|remaining)|(?:subscription\s+)?expir(?:e[sd]?|y|ation)|announcement|notice)(?=$|[\s:\]!\d])/i;
const BRACKET_NOTICE = /^\[[^\]]+\]\s*(?:✨\s*https?:\/\/\S+|✨?\s*(?:国内|永久|官网|备用)\s*[:：]\s*(?:https?:\/\/)?[\w.-]+\.[a-z]{2,}(?::\d+)?)$/i;
const LEADING_FLAGS = /^(?:-\s*)?(?:\p{Regional_Indicator}{2}\uFE0F?\s*)+/u;
const BRACKETS = /[[\]［］【】]/g;
const LINE_LABELS = new Map([
    ['IPLC', 'IPLC'], ['IEPL', 'IEPL'], ['直连', '直连'], ['国际入口', '国际入口'],
    ['移动优化', '移动'], ['家宽', '家宽'], ['住宅', '住宅'], ['动态家宽', '动态家宽'],
    ['动态IP', '动态 IP'], ['IP', 'IP'], ['VLESS', 'VLESS'], ['VMESS', 'VMess'], ['SS', 'SS']
]);

function isNotice(name, keywords) {
    if (typeof name !== 'string') return false;
    const text = name.normalize('NFKC').replace(/^[\s@\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F—–\-]+/u, '').trim();
    const title = text.replace(/^[\[【]/, '');
    const lower = text.toLowerCase();
    return NOTICE_PREFIX.test(title) || REMAINING_QUOTA.test(title) || ENGLISH_NOTICE.test(title) ||
        BRACKET_NOTICE.test(text) || keywords.some(keyword => lower.includes(keyword));
}

function compactName(name) {
    const unflagged = name.trim().replace(LEADING_FLAGS, '').replace(/^-\s*(?=[[［【])/, '');
    const plain = unflagged.replace(BRACKETS, '').trim().replace(LEADING_FLAGS, '') || '节点';
    const match = unflagged.match(/^[[［【]([^\]］】]+)[\]］】]\s*(?:✨\s*)?(?:(\d+(?:\.\d+)?)\s*[x×倍])?$/iu);
    if (!match) return plain;

    const [, label, multiplier] = match;
    const locations = [];
    const line = new Set();
    for (const part of label.replace(LEADING_FLAGS, '').split(/\s*-\s*/)) {
        const descriptor = LINE_LABELS.get(part.replace(/\s+/g, '').toUpperCase());
        if (descriptor) {
            line.add(descriptor);
            continue;
        }
        const [, location = part, residential] = part.match(/^(.+?)(动态家宽|家宽)$/) || [];
        if (residential) line.add(residential);
        if (location) locations.push(location.replace(/([^\s\d])(\d+)$/, '$1 $2'));
    }
    if (!line.size || !locations.length) return plain;

    if (line.has('动态 IP') && line.has('家宽')) {
        line.delete('动态 IP');
        line.delete('家宽');
        line.add('动态家宽');
    }
    if (line.has('动态家宽')) line.delete('IP');

    const compact = [locations.join(' '), [...line].join('/'), multiplier && `${multiplier}×`]
        .filter(Boolean).join(' · ');
    return compact.length < name.length ? compact : plain;
}

export function keepSubscriptionNode(name, { filterNotices, noticeKeywords = [] }) {
    return !filterNotices || !isNotice(name, noticeKeywords);
}

export function getCompactNodeNames(names) {
    const originalNames = new Set(names);
    const used = new Set(originalNames);
    const renamed = new Map();
    const sortedNames = [...originalNames].filter(name => typeof name === 'string' && name).sort();
    for (const name of sortedNames) {
        const compact = compactName(name);
        if (compact === name) continue;

        let unique = compact;
        let suffix = 2;
        while (used.has(unique)) {
            unique = `${compact} (${suffix++})`;
        }
        renamed.set(name, unique);
        used.add(unique);
    }
    return renamed;
}

// Xray conversion keeps the original share links and rewrites only their labels.
export function presentShareLinks(links, options) {
    const items = links.map(link => {
        const hash = link.indexOf('#');
        const address = hash === -1 ? link : link.slice(0, hash);
        try {
            const fragment = hash === -1 ? '' : decodeURIComponent(link.slice(hash + 1)).trim();
            const vmess = address.startsWith('vmess://') ? JSON.parse(decodeBase64(address.slice(8))) : null;
            return { link, address, vmess, hasFragment: hash !== -1, name: fragment || vmess?.ps?.trim() };
        } catch {
            return { link };
        }
    }).filter(({ name }) => keepSubscriptionNode(name, options));

    const names = options.compactNames ? getCompactNodeNames(items.map(item => item.name)) : new Map();
    return items.map(({ link, address, vmess, hasFragment, name }) => {
        const compact = names.get(name);
        if (!compact) return link;
        const encoded = encodeURIComponent(compact);
        if (!vmess) return `${address}#${encoded}`;
        const vmessAddress = `vmess://${encodeBase64(JSON.stringify({ ...vmess, ps: compact }))}`;
        return hasFragment ? `${vmessAddress}#${encoded}` : vmessAddress;
    });
}
