/**
 * Rule Definitions
 * Contains unified rule structure and predefined rule sets
 */

export const CUSTOM_RULES = [];

export const SNIFFER_FORCE_DOMAIN = [
	'+.netflix.com',
	'+.nflxvideo.net',
	'+.amazonaws.com',
	'+.media.dssott.com',
	'+.m-team.cc',
	'+.m-team.io'
];

export const SNIFFER_SKIP_DOMAIN = [
	'Mijia Cloud',
	'dlg.io.mi.com',
	'+.oray.com',
	'+.sunlogin.net',
	'+.push.apple.com',
	'tjupt.org',
	'+.tjupt.org'
];

// 注意：ip_rules 里的名字必须在上游 geo/geoip/<name>.mrs 里真实存在，
// 否则生成的 provider 会 404（实测 adobe/github/duolingo/microsoft/tiktok/notion 都没有 geoip 分类，
// 只有 geosite 分类；日志里 "initial rule provider xxx-ip error: 404 Not Found" 就是这些）。
export const UNIFIED_RULES = [
	{
		name: 'Private',
		outbound: 'DIRECT',
		site_rules: ['private'],
		ip_rules: ['private'],
		ip_no_resolve: true
	},
	{
		name: 'Ad Block',
		outbound: 'Ad Block',
		// 只保留 anti-AD 一份广告源（clash / subconverter 走下面的 remote_rules）
		site_rules: [],
		// sing-box / Surge 只能消费各自的 geox 规则集（.srs/.conf），无法使用 clash-domain 的 anti-AD，
		// 因此这两个平台仍用生态同源的 category-ads-all
		geo_site_rules: ['category-ads-all'],
		ip_rules: [],
		remote_rules: [
			{
				name: 'anti-ad',
				type: 'clash-domain',
				url: 'https://fastly.jsdelivr.net/gh/privacy-protection-tools/anti-AD@master/anti-ad-clash.yaml',
				mrs_url: 'https://fastly.jsdelivr.net/gh/privacy-protection-tools/anti-ad.github.io@master/docs/mihomo.mrs',
				interval: 86400
			}
		]
	},
	{
		name: 'PCDN',
		outbound: 'REJECT',
		site_rules: [],
		ip_rules: [],
		// PCDN delivery/control domains from the router note and public blocklists.
		domain_suffix: [
			'mcdn.bilivideo.cn',
			'mcdn.bilivideo.com',
			'mcdn.bilivideo.net',
			'upos-sz-302ppio.bilivideo.com',
			'upos-sz-302ppio.bilivideo.cn',
			'upos-sz-mirrorppio.bilivideo.com',
			'upos-sz-mirrorppio.bilivideo.cn',
			'p2p.bilivideo.com',
			'p2p.bilivideo.cn',
			'szbdyd.com',
			'mountaintoys.cn',
			'pcdn.biliapi.net',
			// Block Bilibili HTTPDNS endpoints that can bypass local DNS filtering.
			'httpdns.bilivideo.com',
			'httpdns.biliapi.net',
			// Dedicated Bilibili WebRTC STUN host; avoid blocking all chat.bilibili.com.
			'stun.chat.bilibili.com',
			// Publicly listed video PCDN / P2P endpoints.
			'onethingpcs.com',
			'tpa-hcdn.iqiyi.com',
			'hcdn.qiyi.com',
			'pdata.video.qiyi.com',
			'data-qvs.iqiyi.com',
			'p2p.iqiyi.com',
			'p2p.qiyi.com',
			'hcdn.video.qq.com',
			'pcdn.video.qq.com',
			'vodlive.qq.com',
			'iwan-s.video.qq.com',
			'p2p.huya.com',
			'stun.huya.com',
			'p2p.qq.com',
			'p2ptun.qq.com',
			'p2pupdate.gamedl.qq.com',
			'p2pupgrade.gamedl.qq.com',
			'vlivep2p.tc.qq.com',
			'p2p.bilibili.com',
			'atm.youku.com',
			'p2p.youku.com',
			'pcdn.youku.com',
			'pcdn.livelive.cn',
			'pcdn.volcvideo.com',
			'p2p-live.douyin.com',
			'p2p.snssdk.com',
			'p2p.zijieapi.com',
			'pcdn.xmcdn.com',
			'pcdn.yximgs.com',
			'pcdn.mgtv.com',
			'p2p.mgtv.com',
			'pcdn.wasu.cn',
			'p2p.wasu.cn',
			'p2p.cctv.cn',
			'stun.hitv.com',
			'stun.douyucdn.cn',
			'stun1.douyucdn.cn',
			'p2p.douyucdn.cn',
			'dyp2p-ali.douyucdn.cn',
			'dyp2p-hw.douyucdn.cn',
			'p2p-ali.douyucdn.cn',
			'p2pchunk-hw.douyucdn.cn',
			'p2pchunk-table.douyucdn.cn',
			'p2pchunk-ws.douyucdn.cn',
			'p2perrorlog.douyucdn.cn',
			'p2plive-ali.douyucdn.cn',
			'p2plive-ws.douyucdn.cn',
			'p2plog.douyucdn.cn',
			'p2pvod-ws.douyucdn.cn',
			// QQ Music, NetEase Cloud Music and Kugou P2P / upload services.
			'p.tencentmusic.com',
			'musicps.p2p.qq.com',
			'musicstun.p2p.qq.com',
			'musicpunch.p2p.qq.com',
			'punch.p2p.qq.com',
			'p2p.music.qq.com',
			'stun.qqlive.qq.com',
			'stun-a1.qq.com',
			'tp2p.kg.qq.com',
			'twns.p2ptun.qq.com',
			'trackercdn.kugou.com',
			'mobiletrackercdn.kugou.com',
			'd.kugou.com',
			'163jiasu.com',
			'sf.163.com',
			'sd-gl.xinqiucc.com',
			'ac.dun.163.com',
			'fp-upload.dun.163.com',
			// Xunlei / Baidu PCDN endpoints.
			'down.sandai.net',
			'hub.p2p.xunlei.com',
			'p2p.xunlei.com',
			'pcdn.cloud.xunlei.com',
			'd.pcs.baidu.com',
			'p2p.baidupcs.com',
			'p.bokecc.com',
			'p2p.wanmei.com',
			// Common PCDN infrastructure domains (not specific to one video app).
			'paigslb.com',
			'p-cdn.com',
			'pscdn.co',
			'bsccdn.net',
			'bsclink.cn',
			'bsgslb.cn',
			'gjfzpt.cn',
			'ietheivaicai.com',
			'jomodns.cn',
			'kuiniuca.com',
			'nexusedgeio.com',
			'pkoplink.com',
			'pplive-p2p.com',
			'saxysec.com',
			'uhabo.com',
			'xycdn.com',
			'yfcloud.com',
			'kspcdn.com',
			'ws-p2p.com',
			// Additional dedicated P2P signaling/tracker hosts from public rulesets.
			'signal.qvb.qcloud.com',
			'slb-p2p.vcloud.ks-live.com',
			'yximgs-webrtc.liveplay.myqcloud.com',
			'p2p-punch.xxpkg.com',
			'stun.yfp2p.net',
			'p2p.tracker.tv.sohu.com',
			'conf-darwin.xycdn.com',
			'seeds-open.xycdn.com',
			'ttxyajs.data.kuiniuca.com',
			'sd-gl.xycdn.com'
		],
		// Covers PCDN control-plane hosts such as pcdn-*.biliapi.net.
		domain_keyword: ['pcdn']
	},
	{
		name: 'Aethersailor Direct',
		outbound: 'DIRECT',
		site_rules: [],
		ip_rules: [],
		remote_rules: [
			{ type: 'clash-domain', url: 'https://testingcf.jsdelivr.net/gh/Aethersailor/Custom_OpenClash_Rules@main/rule/Custom_Direct_Domain.yaml' },
			{ type: 'clash-classic', match_phase: 'ip', url: 'https://testingcf.jsdelivr.net/gh/Aethersailor/Custom_OpenClash_Rules@main/rule/Custom_Direct_Classical_IP.yaml' }
		]
	},
	{
		name: 'Aethersailor Proxy',
		outbound: 'Node Select',
		site_rules: [],
		ip_rules: [],
		remote_rules: [
			{ type: 'clash-domain', url: 'https://testingcf.jsdelivr.net/gh/Aethersailor/Custom_OpenClash_Rules@main/rule/Custom_Proxy_Domain.yaml' },
			{ type: 'clash-classic', match_phase: 'ip', url: 'https://testingcf.jsdelivr.net/gh/Aethersailor/Custom_OpenClash_Rules@main/rule/Custom_Proxy_Classical_IP.yaml' }
		]
	},
	{
		name: 'MTeam',
		outbound: 'MTeam',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'm-team.cc',
			'm-team.io'
		]
	},
	{
		name: 'PublicTracker',
		outbound: 'DIRECT',
		site_rules: ['category-public-tracker'],
		ip_rules: [],
		domain_suffix: ['tracker.m-team.cc']
	},
	{
		name: 'PT',
		outbound: 'DIRECT',
		site_rules: ['category-pt'],
		ip_rules: [],
		domain_suffix: [
			'ptfans.cc',
			'ptlover.cc',
			'halomt.com',
			'tjupt.org'
		]
	},
	{
		name: 'PersonalDirect',
		outbound: 'DIRECT',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'dpdns.org',
			'eu.org',
			'qzz.io',
			'de5.net',
			'cc.cd',
			'gv.uy',
			'tailwindcss.com',
			'parsec.app',
			'obsidian.md',
			'genymotion.com'
		]
	},
	{
		name: 'PersonalProxy',
		outbound: 'Node Select',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'uuidgenerator.net'
		]
	},
	{
		name: 'Youtube',
		outbound: 'Youtube',
		site_rules: ['youtube'],
		ip_rules: []
	},
	{
		name: 'Provider',
		outbound: 'Provider',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'crush91.cc',
			'yiycom.com'
		]
	},
	{
		name: 'Gemini',
		outbound: 'Gemini',
		site_rules: ['google-gemini'],
		ip_rules: []
	},
	{
		name: 'ClaudeCode',
		outbound: 'ClaudeCode',
		site_rules: ['anthropic'],
		ip_rules: []
	},
	{
		name: 'IBKR',
		outbound: 'IBKR',
		site_rules: ['ibkr'],
		ip_rules: [],
		domain_suffix: [
			'ibkr.com.cn'
		]
	},
	{
		name: 'PayPal',
		outbound: 'PayPal',
		site_rules: ['paypal'],
		ip_rules: [],
		domain_suffix: [
			'paypal-mktg.com'
		]
	},
	{
		name: 'UK Mobile',
		outbound: 'UK Mobile',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'lebara.com',
			'lebara.co.uk',
			'lebara-new.app.baqend.com',
			'co.uk',
			'asda.com'
		]
	},
	{
		name: 'Telegram',
		outbound: 'Telegram',
		site_rules: ['telegram'],
		ip_rules: ['telegram'],
		ip_no_resolve: true
	},
	{
		name: 'Docker',
		outbound: 'Docker',
		site_rules: ['docker'],
		ip_rules: []
	},
	{
		name: 'ChatGPT',
		outbound: 'ChatGPT',
		site_rules: ['openai'],
		ip_rules: []
	},
	{
		name: 'X',
		outbound: 'X',
		site_rules: ['twitter'],
		ip_rules: []
	},
	{
		name: 'Reddit',
		outbound: 'Reddit',
		site_rules: ['reddit'],
		ip_rules: []
	},
	{
		name: 'Duolingo',
		outbound: 'DIRECT',
		site_rules: ['duolingo'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		name: 'Notion',
		outbound: 'Notion',
		site_rules: ['notion'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		name: 'Discord',
		outbound: 'Discord',
		site_rules: ['discord'],
		ip_rules: []
	},
	{
		name: 'Grok',
		outbound: 'AI Services',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'grok.com',
			'grokipedia.com',
			'grok.x.com',
			'x.ai'
		]
	},
	{
		name: 'AI Services',
		outbound: 'AI Services',
		site_rules: ['category-ai-!cn'],
		ip_rules: [],
		domain_suffix: ['workbuddy.ai']
	},
	{
		name: 'Apple',
		outbound: 'Apple',
		site_rules: ['apple'],
		ip_rules: []
	},
	{
		name: 'Netflix',
		outbound: 'Netflix',
		site_rules: ['netflix'],
		ip_rules: ['netflix'],
		ip_no_resolve: true
	},
	{
		name: 'TikTok',
		outbound: 'TikTok',
		site_rules: ['tiktok'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		name: 'Instagram',
		outbound: 'Instagram',
		site_rules: ['instagram'],
		ip_rules: [],
		// Instagram 刷新接口会被 anti-AD 误判，需先于 Ad Block 匹配放行到对应策略组
		adblock_bypass_domain_suffix: ['graph.instagram.com']
	},
	{
		name: 'Investing',
		outbound: 'Investing',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'investing.com',
			'benzinga.com',
			'alpaca.markets',
			'massive.com',
			'barchart.com',
			'jdbinvesting.com',
		]
	},
	{
		name: 'Github',
		outbound: 'Github',
		site_rules: ['github'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		// 通用工具组沿用旧订阅中的 Speedtest 规则标识。
		name: 'Speedtest',
		outbound: 'Speedtest',
		site_rules: ['category-speedtest'],
		ip_rules: [],
		domain_suffix: [
			'kbro.com.tw',
			'kbro.com.sg',
			'kbro.com',
			'ooklaserver.net',
			'ghostty.org',
			'fyb-aff02.com'
		]
	},
	{
		name: 'Steam',
		outbound: 'Steam',
		site_rules: ['steam'],
		ip_rules: []
	},
	{
		name: 'Crypto',
		outbound: 'Crypto',
		site_rules: [
			'okx',
			'binance',
			'bybit'
		],
		ip_rules: [],
		domain_suffix: [
			'bybitx.global',
			'ng-dex.com',
			'turingfraud.net'
		]
	},
	{
		name: 'Kraken',
		outbound: 'Kraken',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'kraken.com',
			'kraken.zendesk.com'
		]
	},
	{
		name: 'Moomoo',
		outbound: 'Moomoo',
		site_rules: [],
		ip_rules: [],
		domain_suffix: [
			'moomoo.com',
			'moomoo.com.sg',
			'moomoo.us',
			'moomoobull.com',
			'futunn.com',
			'futuapi.com',
			'futusg.com',
			'futuhk.com',
			'futu.com'
		]
	},
	{
		name: 'Social Media',
		outbound: 'Social Media',
		// Explicit sources retain Reddit/Discord coverage when their individual groups are disabled.
		site_rules: ['twitter', 'reddit', 'instagram', 'discord', 'category-social-media-!cn'],
		ip_rules: []
	},
	{
		name: 'Cloudflare',
		outbound: 'Cloudflare',
		site_rules: ['cloudflare'],
		ip_rules: ['cloudflare'],
		ip_no_resolve: true
	},
	{
		name: 'Adobe',
		outbound: 'Adobe',
		site_rules: ['adobe'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		name: 'Google',
		outbound: 'Google',
		site_rules: ['google'],
		ip_rules: ['google'],
		ip_no_resolve: true,
		domain_suffix: ['gstatic.com']
	},
	{
		name: 'Microsoft',
		outbound: 'Microsoft',
		site_rules: ['microsoft'],
		ip_rules: [],
		ip_no_resolve: true
	},
	{
		name: 'GFW',
		outbound: 'Node Select',
		site_rules: ['gfw'],
		ip_rules: []
	},
	{
		name: 'Location:CN',
		outbound: 'DIRECT',
		site_rules: ['cn'],
		ip_rules: ['cn'],
		ip_no_resolve: true
	},
	{
		name: 'CN Available',
		outbound: 'DIRECT',
		site_rules: ['google-cn', 'category-games@cn', 'category-game-platforms-download', 'category-public-tracker'],
		ip_rules: []
	},
	{
		name: 'Non-Standard Port',
		outbound: 'Non-Standard Port',
		site_rules: [],
		ip_rules: [],
		remote_rules: [
			{ type: 'clash-classic', match_phase: 'fallback', url: 'https://testingcf.jsdelivr.net/gh/Aethersailor/Custom_OpenClash_Rules@main/rule/Custom_Port_Direct.yaml' }
		]
	}
];

export const DIRECT_DEFAULT_RULES = new Set([
	'Private',
	'Location:CN',
	'CN Available',
	'Aethersailor Direct',
	'Non-Standard Port'
]);

export const REJECT_DEFAULT_RULES = new Set([
	'Ad Block',
	'PCDN'
]);

export const PREDEFINED_RULE_SETS = {
	minimal: ['Private', 'PCDN', 'Location:CN', 'GFW'],
	balanced: [
		'Private', 'Ad Block', 'PCDN', 'Location:CN', 'CN Available',
		'Telegram', 'ChatGPT', 'AI Services',
		'Google', 'Github', 'Youtube', 'GFW'
	],
	// Keep dedicated AI, payment, finance, media and application selectors.
	compact: UNIFIED_RULES.map(rule => rule.name).filter(name => ![
		'X', 'Reddit', 'Instagram', 'Discord'
	].includes(name)),
	comprehensive: UNIFIED_RULES.map(rule => rule.name)
};

// DNS 分流用到的规则集：clash 的 dns.nameserver-policy 用 rule-set: 引用、
// sing-box 的 dns.rules 用 rule_set: 引用，所以必须始终生成：
// 少了 mihomo 报 not found rule-set，sing-box 则会出现悬空的 rule_set 引用。
export const DNS_POLICY_RULE_SETS = ['cn', 'private', 'geolocation-!cn'];

export const SITE_RULE_SETS = UNIFIED_RULES.reduce((acc, rule) => {
	const sites = [...(rule.site_rules || []), ...(rule.geo_site_rules || []), ...DNS_POLICY_RULE_SETS];
	sites.forEach(site_rule => {
		acc[site_rule] = `geosite-${site_rule}.srs`;
	});
	return acc;
}, {});

export const IP_RULE_SETS = UNIFIED_RULES.reduce((acc, rule) => {
	rule.ip_rules.forEach(ip_rule => {
		acc[ip_rule] = `geoip-${ip_rule}.srs`;
	});
	return acc;
}, {});

export const CLASH_SITE_RULE_SETS = UNIFIED_RULES.reduce((acc, rule) => {
	rule.site_rules.forEach(site_rule => {
		acc[site_rule] = `${site_rule}.mrs`;
	});
	return acc;
}, {});

export const CLASH_IP_RULE_SETS = UNIFIED_RULES.reduce((acc, rule) => {
	rule.ip_rules.forEach(ip_rule => {
		acc[ip_rule] = `${ip_rule}.mrs`;
	});
	return acc;
}, {});

// Domain exceptions precede broad service rules; IP rules are emitted separately.
export const RULE_PRIORITIES = {
	Private: 0, 
	PCDN: 5,
	'Ad Block': 10,
	PersonalDirect: 20, 
	PublicTracker: 19,
	PersonalProxy: 20, 
	MTeam: 20, 
	Provider: 20,
	PT: 20,
	Youtube: 30,
	Gemini: 30, 
	ClaudeCode: 30, 
	ChatGPT: 30,
	Grok: 30,
	// Specific AI/social policies precede Google's shared hosting domains.
	'AI Services': 31,
	Kraken: 34,
	X: 32,
	Reddit: 32, 
	Instagram: 32, 
	Discord: 32, 
	'Social Media': 33,
	// Google resources must use the service policy before google-cn can force DIRECT.
	Google: 35,
	'CN Available': 40,
	'Aethersailor Direct': 70, 
	'Aethersailor Proxy': 70,
	GFW: 80, 
	'Location:CN': 90, 
	'Non-Standard Port': 100
};
