// FlClash 地区分组覆写。使用常规订阅节点，按地区生成策略组。

function main(config) {
  // 统一 TUN MTU，保留客户端已有的其他 TUN 设置。
  config.tun = {
    ...config.tun,
    mtu: 1492,
    "route-exclude-address": [
      ...new Set([
        ...(config.tun?.["route-exclude-address"] ?? []),
        "10.89.133.0/24",
      ]),
    ],
  };

  // 从同一个节点池构建全量组和地区组。
  const excludedName = /实验|實驗|^\s*(?:剩余流量|剩餘流量|套餐到期|到期时间|到期時間|已用|traffic|expire)\s*[：:]/i;
  const eligibleProxies = (Array.isArray(config.proxies) ? config.proxies : [])
    .filter(proxy => typeof proxy?.name === "string" && proxy.name.trim() && !excludedName.test(proxy.name));
  const proxyNames = eligibleProxies.map(proxy => proxy.name);

  if (proxyNames.length === 0) {
    throw new Error("订阅中没有可用于地区分组的节点");
  }

  const regions = [
    { name: "香港", names: /香港|Hong\s*Kong/i, codes: "HK|HKG", flags: "🇭🇰", tolerance: 50 },
    { name: "台湾", names: /台湾|臺灣|台灣|Taiwan/i, codes: "TW|TWN", flags: "🇹🇼", tolerance: 50 },
    { name: "日本", names: /日本|东京|東京|大阪|Japan/i, codes: "JP|JPN", flags: "🇯🇵", tolerance: 50 },
    { name: "新加坡", names: /新加坡|狮城|獅城|Singapore/i, codes: "SG|SGP", flags: "🇸🇬", tolerance: 50 },
    { name: "美国", names: /美国|美國|洛杉矶|洛杉磯|西雅图|西雅圖|United States/i, codes: "US|USA", flags: "🇺🇸", tolerance: 150 },
    { name: "韩国", names: /韩国|韓國|首尔|首爾|South Korea/i, codes: "KR|KOR", flags: "🇰🇷", tolerance: 50 },
    { name: "加拿大", names: /加拿大|Canada/i, codes: "CA|CAN", flags: "🇨🇦" },
    { name: "欧洲", names: /英国|英國|德国|德國|法国|法國|瑞典|瑞士|意大利|義大利|西班牙|荷兰|荷蘭|匈牙利|乌克兰|烏克蘭|摩尔多瓦|United Kingdom|Germany|France|Sweden|Switzerland|Italy|Spain|Netherlands|Hungary|Ukraine|Moldova/i, codes: "GB|UK|DE|FR|SE|CH|IT|ES|NL|HU|UA|MD", flags: "🇬🇧🇩🇪🇫🇷🇸🇪🇨🇭🇮🇹🇪🇸🇳🇱🇭🇺🇺🇦🇲🇩" },
    { name: "东南亚", names: /越南|泰国|泰國|马来西亚|馬來西亞|菲律宾|菲律賓|印度尼西亚|印度尼西亞|印尼|Vietnam|Thailand|Malaysia|Philippines|Indonesia/i, codes: "VN|TH|MY|PH|ID", flags: "🇻🇳🇹🇭🇲🇾🇵🇭🇮🇩" },
    { name: "南亚", names: /印度(?!尼西[亚亞])|巴基斯坦|\bIndia\b|Pakistan/i, codes: "IN|IND|PK", flags: "🇮🇳🇵🇰" },
    { name: "俄罗斯", names: /俄罗斯|俄羅斯|Russia/i, codes: "RU|RUS", flags: "🇷🇺" },
    { name: "土耳其", names: /土耳其|Turkey|Türkiye/i, codes: "TR|TUR", flags: "🇹🇷" },
    { name: "中东", names: /阿联酋|阿聯酋|以色列|United Arab Emirates|Israel/i, codes: "AE|UAE|IL", flags: "🇦🇪🇮🇱" },
    { name: "拉美", names: /墨西哥|巴西|智利|哥伦比亚|哥倫比亞|阿根廷|Mexico|Brazil|Chile|Colombia|Argentina/i, codes: "MX|BR|CL|CO|AR", flags: "🇲🇽🇧🇷🇨🇱🇨🇴🇦🇷" },
    { name: "大洋洲", names: /澳大利亚|澳大利亞|澳洲|新西兰|紐西蘭|Australia|New Zealand/i, codes: "AU|NZ", flags: "🇦🇺🇳🇿" },
    { name: "非洲", names: /尼日利亚|尼日利亞|南非|埃及|Nigeria|South Africa|Egypt/i, codes: "NG|ZA|EG", flags: "🇳🇬🇿🇦🇪🇬" }
  ];

  for (const region of regions) {
    region.codePattern = new RegExp("(?:^|[^a-z])(?:" + region.codes + ")(?=[^a-z]|$)", "i");
    region.flagList = region.flags.match(/../gu);
    region.nodes = [];
  }

  const unrecognized = { name: "未识别地区", nodes: [] };
  for (const name of proxyNames) {
    const byName = regions.filter(region => region.names.test(name));
    const byFlag = regions.filter(region => region.flagList.some(flag => name.includes(flag)));
    const matched = byName.length ? byName : byFlag.length ? byFlag
      : regions.filter(region => region.codePattern.test(name));

    for (const region of matched.length ? matched : [unrecognized]) {
      region.nodes.push(name);
    }
  }

  const urlTestBase = {
    type: "url-test",
    url: "http://www.gstatic.com/generate_204",
    interval: 300,
    lazy: true
  };

  const regionGroups = [...regions, unrecognized]
    .filter(region => region.nodes.length > 0)
    .map(region => ({
      name: proxyNames.includes(region.name) ? "🌐 " + region.name : region.name,
      ...(region.tolerance ? { ...urlTestBase, tolerance: region.tolerance } : { type: "select" }),
      proxies: region.nodes
    }));
  const regionNames = regionGroups.map(group => group.name);
  const select = (name, proxies) => ({ name, type: "select", proxies });
  const mainGroup = "🚀 节点选择";
  const autoGroup = "♻️ 自动选择";
  const manualGroup = "🚀 手动切换";
  const businessChoices = [mainGroup, autoGroup, manualGroup, ...regionNames];
  const usGroup = regionGroups.find(group => group.name === "美国" || group.name === "🌐 美国")?.name;
  const aiChoices = usGroup ? [usGroup, ...businessChoices.filter(name => name !== usGroup)] : businessChoices;

  config.proxies = eligibleProxies;
  config["proxy-groups"] = [
    select(mainGroup, [autoGroup, manualGroup, ...regionNames, "DIRECT"]),
    select(manualGroup, proxyNames),
    { name: autoGroup, ...urlTestBase, tolerance: 50, proxies: proxyNames },
    select("🤖 AI 服务", [...aiChoices, "DIRECT"]),
    select("Telegram", [...businessChoices, "DIRECT"]),
    select("🎥 奈飞视频", [...businessChoices, "DIRECT"]),
    select("Ⓜ️ 微软服务", ["DIRECT", ...businessChoices]),
    select("🍎 苹果服务", ["DIRECT", ...businessChoices]),
    select("🎮 游戏平台", [...businessChoices, "DIRECT"]),
    select("🎯 全球直连", ["DIRECT", mainGroup, manualGroup, autoGroup]),
    select("🐟 漏网之鱼", [...businessChoices, "DIRECT"]),
    ...regionGroups
  ];

  // ----------------------------------------------------------
  // 5. 完全覆盖机场 rule-providers
  // ----------------------------------------------------------

  // 规则源位于 GitHub Raw，统一经主代理组下载，避免直连失败后规则集为空。
  const RULE_PROVIDER_PROXY = "🚀 节点选择";

  const classicalProvider = (url) => ({
    type: "http",
    behavior: "classical",
    format: "text",
    url,
    proxy: RULE_PROVIDER_PROXY,
    interval: 86400
  });

  // MetaCubeX 的 .mrs 是 Mihomo 预编译规则集：域名与 IP 规则分别加载。
  // classical 规则（如 DOMAIN-KEYWORD）不能转换为 .mrs，保留为文本规则集。
  const mrsProvider = (url, behavior, path) => ({
    type: "http",
    behavior,
    format: "mrs",
    path,
    url,
    proxy: RULE_PROVIDER_PROXY,
    interval: 86400
  });

  // 自定义规则保持 YAML / 文本，便于直接在 aenron/Rule_for_self 仓库维护。
  const yamlProvider = (url, behavior, path) => ({
    type: "http",
    behavior,
    format: "yaml",
    path,
    url,
    proxy: RULE_PROVIDER_PROXY,
    interval: 86400
  });

  const metaDomain = (name) => mrsProvider(
    `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/${name}.mrs`,
    "domain",
    `./ruleset/${name}-domain.mrs`
  );

  const metaIp = (name) => mrsProvider(
    `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/${name}.mrs`,
    "ipcidr",
    `./ruleset/${name}-ip.mrs`
  );

  config["rule-providers"] = {

    // MetaCubeX / MetaRulesDat：常用业务和基础直连规则。
    AI: metaDomain("category-ai-!cn"),
    GitHub: metaDomain("github"),
    OneDrive: metaDomain("onedrive"),
    Microsoft: metaDomain("microsoft"),
    ProxyGFWlist: metaDomain("gfw"),
    PrivateDomain: metaDomain("private"),
    PrivateIP: metaIp("private"),
    ChinaDomain: metaDomain("cn"),
    ChinaIP: metaIp("cn"),
    Telegram: metaDomain("telegram"),
    TelegramIP: metaIp("telegram"),
    Apple: metaDomain("apple"),
    Netflix: metaDomain("netflix"),
    NetflixIP: metaIp("netflix"),
    // aenron/Rule_for_self：直接读取可编辑的 YAML / 文本自定义规则。
    // 自定义规则直接维护在仓库根目录的 YAML / 文本文件中。
    CustomProxyDomain: yamlProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Proxy_Domain.yaml",
      "domain",
      "./ruleset/custom-proxy-domain.yaml"
    ),
    CustomDirectDomain: yamlProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Direct_Domain.yaml",
      "domain",
      "./ruleset/custom-direct-domain.yaml"
    ),
    CustomDirectIp: yamlProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Direct_IP.yaml",
      "ipcidr",
      "./ruleset/custom-direct-ip.yaml"
    ),
    CustomProxyClassical: classicalProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Proxy_Classical.list"
    ),
    CustomDirectClassical: classicalProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Direct_Classical.list"
    ),
    Gmail: yamlProvider(
      "https://raw.githubusercontent.com/aenron/Rule_for_self/main/Gmail_Domain.yaml",
      "domain",
      "./ruleset/gmail-domain.yaml"
    ),

    GoogleCN: metaDomain("google@cn"),
    SteamCN: metaDomain("steam@cn"),
    Epic: metaDomain("epicgames"),
    Sony: metaDomain("sony"),
    Steam: metaDomain("steam"),
    Nintendo: metaDomain("nintendo")

  };


  // ----------------------------------------------------------
  // 6. 完全覆盖机场 rules
  //
  // 顺序遵循 README.md 中定义的策略优先级。
  // ----------------------------------------------------------

  config.rules = [
    // DNS transport routing precedes general business rules.
    "DOMAIN,dns.alidns.com,DIRECT",
    "DOMAIN,doh.pub,DIRECT",
    "IP-CIDR,223.5.5.5/32,DIRECT,no-resolve",
    "IP-CIDR,119.29.29.29/32,DIRECT,no-resolve",
    "DOMAIN,cloudflare-dns.com,🚀 节点选择",
    "DOMAIN,dns.google,🚀 节点选择",
    // Syncthing 文件同步、发现和中继连接统一直连。
    "PROCESS-NAME,syncthing.exe,DIRECT",


    // eastcom-sw.com 兜底直连
    "DOMAIN-SUFFIX,eastcom-sw.com,DIRECT",

    // 自定义规则：始终拥有最高业务优先级。
    "RULE-SET,CustomProxyDomain,🚀 节点选择",
    "RULE-SET,CustomProxyClassical,🚀 节点选择",
    "RULE-SET,CustomDirectDomain,🎯 全球直连",
    "RULE-SET,CustomDirectIp,🎯 全球直连,no-resolve",
    "RULE-SET,CustomDirectClassical,🎯 全球直连",

    // 专用业务规则必须在 GFW 通用规则前，以便独立策略组实际生效。
    // AI
    "RULE-SET,AI,🤖 AI 服务",

    // Microsoft
    // GitHub 已从 Microsoft 聚合规则中拆出，必须优先于 Microsoft。
    "RULE-SET,GitHub,🚀 节点选择",
    "RULE-SET,OneDrive,Ⓜ️ 微软服务",
    "RULE-SET,Microsoft,Ⓜ️ 微软服务",

    // Gmail 必须先于 GoogleCN；后者包含部分 Gmail 可直连例外域名。
    "RULE-SET,Gmail,🚀 节点选择",

    // 国内服务
    "RULE-SET,GoogleCN,🎯 全球直连",
    "RULE-SET,SteamCN,🎯 全球直连",

    // Telegram
    "RULE-SET,Telegram,Telegram",
    "RULE-SET,TelegramIP,Telegram,no-resolve",

    // Apple
    "RULE-SET,Apple,🍎 苹果服务",

    // 游戏
    "RULE-SET,Epic,🎮 游戏平台",
    "RULE-SET,Sony,🎮 游戏平台",
    "RULE-SET,Steam,🎮 游戏平台",
    "RULE-SET,Nintendo,🎮 游戏平台",

    // Netflix
    "RULE-SET,Netflix,🎥 奈飞视频",
    "RULE-SET,NetflixIP,🎥 奈飞视频,no-resolve",

    // GFW：通用代理兜底，放在所有专用业务规则之后。
    "RULE-SET,ProxyGFWlist,🚀 节点选择",


    // 基础直连规则放在 GFW 之后：专用业务和 GFW 均优先代理。
    "RULE-SET,PrivateDomain,🎯 全球直连",
    "RULE-SET,PrivateIP,🎯 全球直连,no-resolve",
    "RULE-SET,ChinaDomain,🎯 全球直连",
    "RULE-SET,ChinaIP,🎯 全球直连,no-resolve",

    // 其余境外或未知流量进入代理；DIRECT 仅在该组内作为最后手动回退。
    "MATCH,🐟 漏网之鱼"
  ];


// ----------------------------------------------------------
// 7. DNS：国内默认阿里/腾讯 UDP DNS，国外和代理业务使用 Cloudflare/Google DoH。
// ----------------------------------------------------------

config.dns = config.dns || {};

// DNS IPv6 only enables AAAA resolution. The top-level flag allows Mihomo to
// accept IPv6 traffic as well when the platform's TUN implementation supports it.
config.ipv6 = true;

const domesticDns = [
  "223.5.5.5",
  "119.29.29.29"
];

// DNS 出站由前置的 DNS 专用规则决定。
const overseasDns = [
  "https://cloudflare-dns.com/dns-query",
  "https://dns.google/dns-query"
];

config.dns.enable = true;
config.dns["respect-rules"] = true;
config.dns["prefer-h3"] = false;
config.dns.ipv6 = true;
config.dns["cache-algorithm"] = "arc";
// 仅用于解析 DoH 服务器域名的启动 DNS，必须为 IP 地址。
config.dns["default-nameserver"] = ["223.5.5.5", "119.29.29.29"];
config.dns.nameserver = domesticDns;
config.dns.fallback = overseasDns;
config.dns["proxy-server-nameserver"] = ["223.5.5.5", "119.29.29.29"];
config.dns["direct-nameserver"] = domesticDns;
config.dns["direct-nameserver-follow-policy"] = false;
config.dns["fallback-filter"] = {
  geoip: true,
  "geoip-code": "CN",
  "fallback-lazy-query": false
};

// nameserver-policy 优先级高于 nameserver/fallback：明确代理的业务直接使用国外 DoH。
// Preserve client or subscription policies that this override does not manage.
const existingDnsPolicy = config.dns["nameserver-policy"] || {};
const managedDnsPolicy = {
  "rule-set:CustomProxyDomain": overseasDns,
  "rule-set:AI": overseasDns,
  "rule-set:GitHub": overseasDns,
  "rule-set:OneDrive": overseasDns,
  "rule-set:Microsoft": overseasDns,
  "rule-set:ProxyGFWlist": overseasDns,
  "rule-set:Telegram": overseasDns,
  "rule-set:Netflix": overseasDns,
  "rule-set:Epic": overseasDns,
  "rule-set:Sony": overseasDns,
  "rule-set:Steam": overseasDns,
  "rule-set:Nintendo": overseasDns,
  "rule-set:Gmail": overseasDns,
  "rule-set:CustomDirectDomain": domesticDns,
  "rule-set:PrivateDomain": domesticDns,
  "rule-set:ChinaDomain": domesticDns,
  "rule-set:GoogleCN": domesticDns,
  "rule-set:SteamCN": domesticDns
};
config.dns["nameserver-policy"] = {
  ...existingDnsPolicy,
  ...managedDnsPolicy
};

const oldFakeIpFilter = Array.isArray(config.dns["fake-ip-filter"])
  ? config.dns["fake-ip-filter"]
  : [];

const extraFakeIpFilter = [
  "+.tailscale.com",
  "eastcom-sw.com",
  "*.eastcom-sw.com",
  // WPS 云文档使用真实 IP，避免 Fake-IP 导致文档持续加载。
  "+.wps.cn",
  "+.wpscdn.cn",
  "+.kdocs.cn",
  "+.ksord.com"
];

config.dns["fake-ip-filter"] = [
  ...oldFakeIpFilter,
  ...extraFakeIpFilter.filter(
    item => !oldFakeIpFilter.includes(item)
  )
];


// ----------------------------------------------------------
// 8. 返回修改后的配置
// ----------------------------------------------------------

  // 远程内网固定经 Tailscale，避免 TUN 自动检测误选 WLAN 出口。
  const tailscaleDirectName = "LAN-Tailscale";
  config.proxies = [
    ...(config.proxies || []).filter(p =>
      p.name !== tailscaleDirectName && p.name !== "WebDAV-LAN-Tailscale"
    ),
    { name: tailscaleDirectName, type: "direct", "interface-name": "Tailscale" }
  ];
  const tailscaleSubnetRule = "IP-CIDR,192.168.10.0/24," + tailscaleDirectName + ",no-resolve";
  config.rules = [tailscaleSubnetRule, ...(config.rules || []).filter(r =>
    r !== tailscaleSubnetRule &&
    r !== "IP-CIDR,192.168.10.192/32,DIRECT,no-resolve" &&
    r !== "IP-CIDR,192.168.10.192/32,WebDAV-LAN-Tailscale,no-resolve"
  )];

  return config;
}
