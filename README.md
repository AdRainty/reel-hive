# ReelHive

**ReelHive** 是一个自托管的个人媒体服务器与播放平台，帮助你集中管理和播放电影、剧集、音乐和照片，通过浏览器随时随地访问。

---

## 核心功能

- **多类型媒体管理** — 电影、电视剧、音乐、照片，支持自定义库路径扫描导入
- **TMDB 元数据自动匹配** — 自动获取封面、简介、演职员、类型等信息，支持批量匹配和手动修正
- **蜜柑计划 RSS 订阅** — 追番列表订阅，实时获取最新番剧资源
- **Jackett 全网磁力搜索** — 集成 Jackett 搜索引擎，在 TMDB 页面一键搜索全网磁力资源
- **一键发送下载器** — 支持 qBittorrent 和 Aria2，可配置保存路径和重命名格式
- **合集管理** — 电影系列、电视剧季、音乐专辑、照片合集，支持拖拽排序
- **视频/音频流播放** — 基于 HTTP Range 的流式播放，支持快进快退
- **多用户与权限** — 管理员/成员/访客三种角色，支持头像上传、密码修改
- **深色模式** — 支持明暗主题切换，跟随系统偏好

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 后端 | Go (Golang) + Gin |
| 前端 | React 19 + TypeScript + Tailwind CSS 4 |
| 构建 | Vite 8 |
| 数据库 | PostgreSQL + GORM |
| 认证 | JWT (HS256) + bcrypt |
| 配置 | TOML |

---

## 快速开始

### 前置要求

- Go 1.26+
- PostgreSQL
- Node.js（用于前端构建）

### 1. 配置

```bash
git clone <repo-url> reelhive
cd reelhive
cp config.toml.example config.toml
```

编辑 `config.toml`，填写数据库连接信息和 TMDB API Key（其他配置可在后台管理页面动态修改）：

```toml
[server]
port = 8080

[database]
host = "localhost"
port = 5432
user = "reelhive"
password = "reelhive"
dbname = "reelhive"

[tmdb]
api_key = "你的 TMDB API Key"
```

### 2. 启动后端

```bash
go run ./cmd/server/
```

服务启动在 `http://localhost:8080`，首次访问会引导创建管理员账户。

### 3. 启动前端（开发模式）

```bash
cd web
npm install
npm run dev
```

前端开发服务器运行在 `http://localhost:3000`，自动代理 API 请求到后端。

### 4. 生产构建

```bash
cd web && npm run build
```

构建产物在 `web/dist/`，后端会自动 serve 静态文件。

---

## 使用流程

1. **创建管理员账户** — 首次访问自动跳转初始化页面
2. **配置 TMDB API Key** — 在后台设置页填写，用于元数据抓取
3. **添加媒体库路径** — 在后台库管理中配置电影/剧集/音乐/照片的扫描目录
4. **扫描媒体** — 执行扫描任务，自动识别文件类型
5. **匹配元数据** — 批量匹配已扫描的媒体，自动获取封面和详情
6. **（可选）配置下载器** — 设置 qBittorrent 或 Aria2，在 TMDB 探索页面搜索磁力资源并一键下载

---

## 项目结构

```text
reelhive/
├── cmd/server/              # 应用入口
├── internal/
│   ├── config/              # TOML 配置加载
│   ├── database/            # 数据库连接与迁移
│   ├── handler/             # HTTP 处理器（路由）
│   ├── middleware/           # JWT 认证中间件
│   ├── model/               # GORM 数据模型
│   └── service/             # 业务逻辑层
├── web/
│   ├── src/
│   │   ├── components/      # 可复用组件
│   │   ├── context/         # React Context（认证、主题）
│   │   ├── pages/           # 页面组件
│   │   ├── router/          # 路由配置
│   │   └── styles/          # 样式
│   └── package.json
├── config.toml.example      # 配置示例
└── config.toml              # 本地配置（gitignore）
```

---

## 环境变量覆盖

所有 config.toml 中的配置均可通过环境变量覆盖：

| 环境变量 | 对应配置 |
|----------|----------|
| `REELHIVE_PORT` | 服务端口 |
| `TMDB_API_KEY` | TMDB API Key |
| `MIKAN_RSS_TOKEN` | 蜜柑 RSS Token |
| `JACKETT_URL` | Jackett 服务地址 |
| `JACKETT_API_KEY` | Jackett API Key |
| `DOWNLOAD_TYPE` | 下载器类型 |
| `DOWNLOAD_URL` | 下载器地址 |
| `DOWNLOAD_SAVE_PATH` | 下载保存路径 |

---

## 开源协议

GPL-3.0-or-later
