# Rule_for_self

面向 FiClash、OpenClash、Stash 与 Loon 的个人规则与覆写配置。FiClash、OpenClash 和 Stash 基于 Mihomo，共用“中国/私网直连 + 专用业务 / GFW / 自定义代理优先 + 其余流量代理”的策略：最终规则为 `MATCH,🐟 漏网之鱼`，默认项为 `🚀 节点选择`，`DIRECT` 仅作为手动回退。Loon 使用其原生规则格式，不能直接加载 Mihomo MRS。

## 使用入口

| 客户端 | 文件 | 作用 |
| --- | --- | --- |
| FlClash | `FIClash自定义代理组和规则组(实验).js` | 后处理脚本，包含实验节点组。 |
| FlClash | `FIClash地区分组覆写(通用).js` | 后处理脚本，过滤实验节点和订阅提示，按地区分组。 |
| OpenClash | `OpenClash_Overwrite.yaml` | 原生 `[YAML]` 覆写模块；保留 OpenClash 的 `oc-*` DNS 规则集。 |
| Stash | `Full_only_self_use_Stash.stoverride` | 覆写配置；使用 MetaCubeX MRS 规则集。 |
| Loon | `Full_only_self_use_Loon_pure.conf` | 远程主配置；机场订阅仅在 Loon 本地添加，不写入仓库。 |

`Rule_for_self` 是 FiClash、OpenClash、Stash 与 Loon 配置的唯一维护源。客户端应配置本仓库 `main` 分支的远程文件，不保留 `D:\sync\服务器运维` 根目录中的本地副本，以免更新时发生版本漂移。

### OpenClash YAML 模块

`OpenClash_Overwrite.yaml` 是包含 `[YAML]` 标记的 OpenClash 覆写模块，不是可独立运行的 Mihomo 配置，也不是用于直接导入订阅的文件。需要支持 YAML 块及 `where/set` 条件操作的 OpenClash 版本；仅支持基础 YAML 块的旧版本应先升级。

将文件上传到 `/etc/openclash/overwrite/Rule_for_self.yaml`，在覆写模块中启用并选择需要生效的配置文件，然后重启 OpenClash。远程模块地址为 `https://raw.githubusercontent.com/aenron/Rule_for_self/main/OpenClash_Overwrite.yaml`，须在文件推送到 `main` 后使用。

启用时应将 `/etc/openclash/custom/openclash_custom_overwrite.sh` 移出该路径，避免旧脚本随后再次覆写。仓库中的同名 `.sh` 文件保留为迁移参考和回退版本，后续 OpenClash 配置以 YAML 模块为维护入口。

模块保留订阅节点和代理集，整体替换策略组及规则；先按名称删除非 `oc-*` 规则集，再添加仓库定义的规则集。因此 `rule-providers*` 必须位于 `rule-providers` 之前。DNS 使用字段合并，并整体替换 `fallback-filter`，保留 Fake-IP 等无关设置。模块没有旧脚本的节点存在性检查、引用预检查及自定义日志；应用前后应检查 OpenClash 日志和 Mihomo 配置校验结果。

## DNS 与 IPv6

FiClash、OpenClash 与 Stash 使用一致的 DNS 分流策略：`223.5.5.5` / `119.29.29.29` 普通 UDP DNS 用于国内与直连域名，Cloudflare / Google DoH 用于代理业务；`nameserver-policy` 决定查询哪个解析器，靠前的 DNS 专用路由规则决定连接解析器时的出站。FiClash / OpenClash 使用 Mihomo 的 `respect-rules: true`（并关闭 `prefer-h3`），Stash 使用 `follow-rule: true`。`dns.alidns.com` / `doh.pub` 和启动 DNS 的两个 IPv4 地址固定 `DIRECT`，`cloudflare-dns.com` / `dns.google` 固定交给 `🚀 节点选择`，DoH URL 不附加代理策略组片段。

三端的启动 DNS 和独立节点域名解析 DNS 均为 `223.5.5.5` / `119.29.29.29`，避免节点解析依赖代理本身；使用 IPv4 DNS 地址不影响业务域名的 AAAA 解析。国内 DNS 固定直连，境外 DoH fallback 和业务分流继续保留。Telegram / Netflix 的 IP 规则使用 `no-resolve`，避免在国内域名规则之前触发不必要的解析。

Stash 的 DNS 上游列表和 `nameserver-policy` 使用 `#!replace`，避免与订阅 DNS 拼接；其余 DNS 字段（如 `fake-ip-filter`）仍保留。FiClash 保留本机 WPS / WebDAV 等设置；OpenClash 保留生成的 `oc-*` 规则集及无关 DNS 字段。后续覆写及客户端选项仍可能覆盖配置，部署后应检查实际运行配置。Loon 仍使用自身原生 DNS 配置，不在本次三端统一范围内。

FiClash、OpenClash 与 Stash 会从本仓库 `main` 分支下载下列可读自定义规则；Loon 通过原生 `.list` 文件加载对应的自定义规则。应用脚本或覆写后重新加载配置（或更新订阅）即可生效。

## 可编辑自定义规则

| 文件 | `behavior` / `format` | 用途 |
| --- | --- | --- |
| `Proxy_Domain.yaml` | `domain` / `yaml` | 强制代理的域名；例如 `+.flower.yt`。 |
| `Gmail_Domain.yaml` | `domain` / `yaml` | Gmail 专用代理域名；优先于 GoogleCN。 |
| `Proxy_Classical.list` | `classical` / `text` | 强制代理的关键字、进程或端口等规则。 |
| `Direct_Domain.yaml` | `domain` / `yaml` | 强制直连的域名。 |
| `Direct_IP.yaml` | `ipcidr` / `yaml` | 强制直连的 IP CIDR。 |
| `Direct_Classical.list` | `classical` / `text` | 强制直连的关键字、进程或端口等规则。 |

YAML 域名规则中，裸域名表示精确匹配；`+.example.com` 表示该域名和全部子域名。IP 规则必须填写 CIDR。上述文件供 Mihomo 系客户端直接加载，无需编译为 `.mrs`；Loon 使用 `Loon_CustomProxy.list` 与 `Loon_CustomDirect.list`，修改自定义规则时应同步维护对应 Loon 语法。

Hugging Face 的 Xet、CDN 与 LFS 文件传输域名列在 `Proxy_Domain.yaml`（Loon 对应 `Loon_CustomProxy.list`），先于 AI 规则命中 `🚀 节点选择`；`huggingface.co` 主站及 API 仍按 `🤖 AI 服务` 分流。端点依据 [Hugging Face 官方下载文档](https://huggingface.co/docs/hub/models-downloading#downloading-behind-a-proxy-or-firewall)；若下载基础设施新增域名，需同步更新这两份列表。

## 规则优先级

Windows FiClash 为 `192.168.10.0/24` 设置首条 `LAN-Tailscale` 规则，通过绑定 `Tailscale` 网卡的 `direct` 出口访问远程内网，避免 TUN 自动检测选择 WLAN 导致 WebDAV 等连接超时。使用此脚本的 Windows 主机需已安装并连接 Tailscale，且具有该子网的访问路由。

FiClash、OpenClash 与 Stash 中，自定义直连 / 代理规则和专用业务规则优先，随后是 GFW 通用代理规则；再匹配 MetaCubeX 的 `private` 与 `cn` 域名/IP MRS 并直连；剩余境外或未知流量进入 `🐟 漏网之鱼`。GitHub 规则独立于微软服务规则，并排在微软规则之前；Telegram 和 Netflix 同时加载域名及官方 IP 段规则，以覆盖移动端直连 IP 的流量。已移除上游失效的 `ProxyMedia` / `🌍 国外媒体` 规则集与策略组，避免规则下载 404。

Loon 的服务规则来自 Blackmatrix7 的 Loon 原生 `.list`；其当前 `FINAL,DIRECT` 为独立的默认直连策略，不等同于 Mihomo 三端的 `🐟 漏网之鱼` 兜底。

`ProxyList.list` 和 `DirectList.list` 已迁移并移除；历史规则中的域名、IP、`DOMAIN-KEYWORD` 和 `PROCESS-NAME` 分别归入以上可读文件。
