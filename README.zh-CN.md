# SSH Hold Deck

已有安装的数据迁移、服务部署与回滚见 [Rust 迁移与运维说明](docs/MIGRATION.md)。

[English](README.md) | **简体中文**

SSH Hold Deck 面向需要让 AI Agent 参与远程开发或运维、又不希望交出服务器 SSH 密码的开发者。项目基于开源工具 [ssh-hold](https://github.com/CherryLover/ssh-hold)，提供本地 Web 控制台、持久化配置、多标签 Web 终端、JumpServer 集成和 Agent Skill 管理，程序运行不再依赖 Node.js。

## 为什么需要 SSH Hold Deck？

远程开发和运维经常陷入两难：把服务器密码交给 AI Agent，才能获得自动化效率；不交密码，又只能手动完成每一步。SSH Hold Deck 将这两件事分开处理：由你先建立并验证 SSH 连接，将凭据保留在本地服务中，再通过内置 Skill 让 AI Agent 复用已经授权的通道。这样，Agent 可以在服务器上执行任务，而不需要反复获取或看到原始 SSH 密码。

它主要解决以下实际问题：

- **避免凭据进入提示词和聊天记录**：Agent 获取的是通道和任务接口，而不是服务器密码或私钥内容。
- **一次连接，持续复用**：通过 ssh-hold 建立长连接，多个命令、会话和 Agent 任务可以复用同一通道，减少重复登录。
- **保留人工控制权**：由你决定创建哪些通道、何时连接，以及为哪些 Agent 安装 Skill；断开通道即可立即切断访问路径。
- **统一处理不同服务器**：在一个本地控制台中管理直连 SSH 主机和 JumpServer 资产，并可随时打开 Web 终端进行人工检查或接管。

SSH Hold Deck 不能替代本机安全和 Agent 权限控制。它提供的是一个清晰、实用的边界：凭据留在你控制的本地 SSH 服务中，Agent 通过明确、可复用的连接开展工作。

## 产品截图

以下截图仅用于演示，使用的是虚构的通道名称和地址，不包含真实基础设施信息。截图展示英文界面，以及连接 SSH 通道后进入 Web 终端的效果。

### 通道列表

![英文通道列表](docs/assets/english-channel-list.png)

### 已连接的 SSH Web 终端

![英文 SSH Web 终端](docs/assets/english-web-terminal.png)

## 功能

- 添加、编辑、连接、断开和删除通道，支持为通道设置分组，并按名称、地址、分组、状态和认证方式筛选。
- 用户名与主机分别填写，支持密码、私钥路径和私钥文件选择。
- 选择已连接的通道作为跳板，复用其 ControlMaster 套接字。
- SQLite 直接读取列表；在左下角“设置 → 刷新设置”调整后台检查间隔（5–3600 秒，默认 30 秒）。状态变化通过 SSE 实时推送，自动更新对应行；手动刷新可立即检查。
- 通道分页（每页 10/20/50/100 条，默认 20 条），默认按开通时间降序；数据行独立滚动，表头与操作列固定。
- 工具栏导入按钮从 `~/.ssh/hold/*/meta` 导入配置，同名更新，保留保存的凭据。
- xterm.js 多标签终端，同一通道可多开，支持缩放、收起和全屏。
- Web 登录、修改密码、退出登录，以及简体中文和英文界面。
- JumpServer 配置、授权资产搜索、账户选择及连接令牌认证。

## 环境要求

macOS 桌面应用、Windows/WSL2 安装包及 GitHub Release 自动打包见
[桌面构建与发布说明](docs/DESKTOP.md)。Windows 使用已初始化的 WSL2 发行版运行
SSH 后端，不依赖原生 Windows 执行 ssh-hold。

- 编译需要 Rust stable 和原生编译工具，SQLite 随程序编译。
- Node.js 24 和 npm 仅用于准备前端静态资源及开发测试。
- OpenSSH 客户端，以及 PATH 中可执行的 `ssh-hold`。
- 当前开发环境为 macOS；Linux 尚未完整验证，原生 Windows 不在当前支持范围。

**安装或运行本项目前，请先安装 [ssh-hold](https://github.com/CherryLover/ssh-hold)。** 本仓库不包含该 CLI，请参照 [ssh-hold 上游 README 与安装说明](https://github.com/CherryLover/ssh-hold#readme) 完成安装，并准备其认证助手和其他依赖。确认在启动 Web 服务的同一环境中可以执行 `ssh-hold list`。

请使用兼容版本，至少支持 `list`、`status <name>`、`start`、`stop <name>` 和 `shell <name>`；`start` 须支持 `-n`、`-p`、`-i`、`--password-stdin`、`--insecure`、重复的 `-o`，以及 `SSH_HOLD_DIR`。

## 快速开始

设置页的“服务配置”支持检测和修改监听端口（1024–65535）。检测会排除当前服务自身，并在系统允许时显示其他占用进程的名称和 PID。保存时会再次检测，成功监听新端口后才切换 Web 服务并跳转；Web 终端会断开，ssh-hold 保活通道不会被停止。启用“自动选择可用端口”后，配置端口被占用时由系统分配空闲端口；实际端口显示在启动日志和设置页中。配置存入 SQLite，显式设置的 `PORT` 环境变量优先于保存的端口。

在克隆后的项目目录执行：

```sh
cargo --version
ssh -V
command -v ssh-hold
ssh-hold list
npm ci
npm run web:prepare
npm start
```

打开 [http://localhost:8787](http://localhost:8787)。首次访问设置 8–256 个字符的 Web 登录密码，之后使用此密码登录。它与目标服务器的 SSH 密码互相独立。

服务仅监听 localhost。请在本机打开 `http://localhost:8787`，其他电脑无法连接。HTTP 不加密密码和终端流量，请仅在本机使用。语言选择提供自动、简体中文和英文；自动模式跟随浏览器语言。仓库文档默认英文，可通过顶部链接切换中文。

## 使用

### 导入与刷新

首次启动自动导入 CLI 元数据，并迁移旧 `.web-vault` 中的凭据，原文件保留。列表从 SQLite 读取，不等待远端检查。

- **导入**：点击刷新旁边的导入按钮，从 `~/.ssh/hold/*/meta` 重新导入源配置；同名更新、不重复，保留已有密码和私钥路径。源文件缺失时保留数据库记录。
- **刷新**：立即检查连接状态，不导入配置。
- CLI 元数据不含密码和私钥路径；导入后可能需要先编辑补全，连接按钮才可用。
- 后台检查更新数据库，已打开的页面不自动轮询列表。

### 通道与跳板

新增或编辑时设置用户名、主机、端口及认证方式，保存后发起连接。编辑时可以修改通道名称，其他通道对它的跳板引用会自动更新。选择跳板时须先连接跳板通道；不允许自身引用和循环依赖。断开通道保留数据库配置，删除则移除配置并关闭连接。一次性密码失效后无法靠保存的旧密码重新认证。

### Web Terminal

畅通通道可打开终端，每次点击创建独立 Tab。关闭 Tab 只结束该 Shell，不关闭 SSH 主通道；收起保留会话，刷新浏览器或重启服务会结束终端会话。最多同时运行 24 个终端。终端输入输出默认不记录到数据库或应用日志，但远端 Shell 或堡垒机可能有自己的历史和审计。

### JumpServer

在 JumpServer 页面设置 HTTPS API 地址、Access Key ID/Secret、组织 UUID 和 SSH 网关地址/端口。API 与 SSH 端口独立设置。编辑时，地址和 Key ID 不变且 Secret 留空会保留原 Secret。

「集成管理」中的 JumpServer 开关用于启用或停用该集成。关闭后，添加或编辑通道时会隐藏「连接来源」字段；已连接的 JumpServer 通道仍可继续使用，如需编辑这些通道，请先重新启用。开启时若尚未配置任何堡垒机，会直接打开配置对话框。停用期间，通道列表中未连接的 JumpServer 通道会整行置灰，不能连接、打开终端或修改，但仍可删除；已连接的通道可继续使用，断开后也会进入该状态。开关状态保存在本机配置中，并随配置备份导出。

新增通道时选择 JumpServer 资产，搜索授权资产并选择可用账户。每次连接申请新的普通连接令牌，再通过 KoKo 认证；通道仅保存资产和账户引用，不保存临时令牌。已验证版本为 **JumpServer v4.10.19 CE**。需手动填写凭据的账户不提供选择；审批、额外认证及访问限制需在 JumpServer 中处理。仍被通道引用的堡垒机配置不可删除。

## 配置

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `PORT` | `8787` | 本地 HTTP 端口 |
| `SSH_HOLD_DIR` | `~/.ssh/hold` | CLI 元数据和套接字目录 |
| `SSH_HOLD_WEB_DATA_DIR` | 项目下的 `data/` | SQLite 和上传私钥的存储目录 |
| `SSH_HOLD_PUBLIC_DIR` | `desktop/backend/public`，不存在时使用 `public` | 已准备的浏览器静态资源 |

```sh
PORT=8888 SSH_HOLD_WEB_DATA_DIR="$HOME/.local/share/ssh-hold-deck" npm start
```

## 存储与安全

SSH 主机指纹变化时，连接弹窗会展示旧指纹和当前指纹。通过服务器控制台或管理员核实后确认信任，Deck 会备份 `~/.ssh/known_hosts`、替换对应主机记录并自动重连，继续使用正常指纹校验。确认有效期为两分钟；无法核实或不支持的冲突保留原始 SSH 错误。

数据库位于 `data/channels.sqlite`，密钥文件位于 `data/vault.key`，上传的私钥位于 `data/keys/`。数据库和上传私钥文件权限设为 `600`。Web 密码使用加盐 scrypt 哈希；会话 Cookie 使用 HttpOnly、SameSite=Strict，12 小时过期。终端需要有效登录会话及有效期 30 秒的一次性令牌。

连接配置和 JumpServer Secret 使用 AES-256-GCM 加密，密钥为随机生成并保存在 `data/vault.key`（权限 `600`，首次启动时创建）。密钥不再随主机名或网络名称变化，重命名电脑或切换网络后已保存的凭据仍可读取。更早的版本用本机用户名和主机名派生密钥；当数据目录中还没有密钥文件时，会尝试用旧派生密钥匹配并沿用。仍无法解密的记录会在界面中标记为「无法解密」，可删除后重建或用备份恢复。这不是防御本机攻击者的凭据保险库：能读取数据目录的人也能读取密钥文件；数据库状态快照也不加密。上传的私钥以明文文件保存，仅依赖文件权限保护。不要提交数据库、私钥、凭据、会话信息或含真实目标的截图。

如果记录仍无法解密且知道旧机器的身份信息，可在数据目录创建 `legacy-identity.txt`，每行写一组 `旧用户名:旧主机名`（只写主机名则使用当前用户名），然后重启。匹配到旧密钥后，后端会把无法使用的 `vault.key` 备份为 `vault.key.unreadable-*`，并换用匹配的密钥。

备份时停止服务，备份完整数据目录，并将备份视为机密，因为其中包含 `data/vault.key`。跨用户或跨主机迁移时需连同 `vault.key` 一起复制才能读取已加密记录；建议改用加密的配置备份导出。详见 [安全说明](SECURITY.md)。

## 开发与验证

目录结构和模块职责见 [项目架构](docs/ARCHITECTURE.md)。

```sh
npm ci
npm test
```

测试启动 Rust 后端，使用模拟 SSH 命令和临时目录，不要求真实 JumpServer 凭据；兼容性测试核对旧版 JavaScript 的凭据及备份格式。

主要模块位于 `backend-rust/src/`：`lib.rs`（HTTP 和登录）、`store.rs`（SQLite）、`channels.rs`（通道）、`jumpserver.rs`（堡垒机 API）、`terminal.rs`（PTY/WebSocket）；`public/` 为前端。编译和资源准备完成后，可直接运行 `./backend-rust/target/release/ssh-hold-backend`，无需 Node 或 npm。部署到其他目录时，通过 `SSH_HOLD_PUBLIC_DIR` 指向准备好的 `desktop/backend/public`。同一用户、同一主机下可直接沿用原 SQLite 数据、密码哈希及加密凭据。

## 故障排查

| 问题 | 检查方式 |
| --- | --- |
| 找不到 ssh-hold | 确认启动服务的 PATH 包含 CLI，终端执行 `ssh-hold list` |
| 浏览器资源缺失 | 执行 `npm run web:prepare`，或通过 `SSH_HOLD_PUBLIC_DIR` 指定已准备的资源目录 |
| PTY 启动失败 | 检查 ssh-hold 可执行权限，以及系统是否允许分配 PTY |
| 连接按钮禁用 | 编辑并补全用户名、主机及密码或私钥路径 |
| 跳板不可用 | 先连接跳板；必要时使用导入按钮导入其记录 |
| 终端被拒绝 | 使用 localhost 访问并重新登录，确认通道畅通 |
| 畅通但保活停止 | SSH 主连接与额外保活进程独立，点击刷新确认最新状态 |

## 配置备份与还原

在「设置 → 系统 → 配置备份」输入至少 8 位备份密码，点击「导出配置」保存加密 JSON 文件。备份包含全部通道、连接密码及私钥、JumpServer 密钥、登录配置、服务设置和当前浏览器的界面偏好；桌面客户端还包含关闭行为与托盘设置。请同时保管备份文件及密码，遗失密码无法解密。

还原时输入该备份密码，点击「导入配置」选择文件并确认覆盖。文件校验通过后以事务替换配置，私钥重新保存为本机权限受限文件，并退出现有登录；请使用备份中的登录密码重新登录。端口设置在下次启动应用时生效。备份不包含运行中的 SSH/终端会话、系统 SSH 配置或外部安装的软件；导入不会自动建立连接。

## 上游项目与致谢

本项目建立在 [CherryLover/ssh-hold](https://github.com/CherryLover/ssh-hold) 之上，感谢其作者及贡献者提供 SSH 通道管理的基础能力。

- **ssh-hold**：底层 CLI，负责通道生命周期和 SSH 连接复用；安装、命令行用法及其许可证请参阅上游仓库。
- **SSH Hold Deck**：本仓库提供围绕该 CLI 的 Web 界面、配置持久化和浏览器终端。

如果这两个工具对你有帮助，欢迎同时 Star 和 Watch 本仓库及 [ssh-hold](https://github.com/CherryLover/ssh-hold)。也欢迎上游维护者将本项目作为社区 Web 管理界面加入相关项目列表，方便用户双向发现。本项目独立维护，相关链接不代表上游官方背书或合作关系。

## 参与和许可证

参与方式见 [CONTRIBUTING.md](CONTRIBUTING.md)，发布检查见 [docs/PUBLISHING.md](docs/PUBLISHING.md)。

**许可证待项目所有者确定。** 当前仓库未提供 LICENSE，因此尚未授予开源使用、修改或再分发许可。发布为开源软件前需要添加选定许可证；第三方依赖仍适用各自许可证。
