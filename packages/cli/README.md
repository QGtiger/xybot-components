# @xybot/components CLI

命令行工具，用于将 xybot 组件添加到你的项目中。

## 安装

```bash
# 全局安装
npm install -g @xybot/components

# 或者使用 npx 直接运行
npx @xybot/components <command>
```

## components.json 配置文件

`components.json` 是 CLI 工具的**核心配置文件**，它告诉 CLI 如何在你的项目中安装和管理组件。

### 没有 components.json 会怎样？

```bash
$ npx @xybot/components add button

✖ No configuration found. Run `xybot-ui init` first.
```

**CLI 会直接报错退出**，因为它不知道：
- 组件应该放在哪个目录
- 导入路径别名是什么
- 如何转换组件中的 import 语句

### 有 components.json 会如何工作？

当你运行 `add` 命令时，CLI 会：

```
┌─────────────────────────────────────────────────────────────────┐
│  1. 读取 components.json                                        │
│     获取用户配置的路径和别名                                       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. 下载组件源码                                                 │
│     从 GitHub 获取 button.tsx                                   │
│                                                                 │
│     // 原始代码                                                  │
│     import { cn } from '@/utils'                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. 根据配置转换导入路径                                          │
│                                                                 │
│     aliases.utils = "@/lib/utils"                               │
│                                                                 │
│     // 转换后的代码                                              │
│     import { cn } from '@/lib/utils'                            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. 根据配置写入正确的目录                                        │
│                                                                 │
│     aliases.components = "@/components"                         │
│     → 解析为 src/components/                                    │
│                                                                 │
│     写入: src/components/ui/button.tsx                          │
└─────────────────────────────────────────────────────────────────┘
```

### 配置字段详解

```json
{
  "aliases": {
    "components": "@/components",
    // 组件导入别名
    // 决定组件文件放在哪里
    // @/components → src/components/
    
    "utils": "@/lib/utils"
    // 工具函数导入别名
    // 决定 cn 函数放在哪里
    // @/lib/utils → src/lib/utils.ts
  }
}
```

### 别名解析规则

CLI 会将 `@/` 前缀转换为 `src/`：

| 别名配置 | 实际路径 |
|---------|---------|
| `@/components` | `src/components/` |
| `@/lib/utils` | `src/lib/utils.ts` |
| `@/ui` | `src/ui/` |

### 示例：不同项目的配置

**Next.js 项目（App Router）**
```json
{
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "app/globals.css"
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

**Vite + React 项目**
```json
{
  "tailwind": {
    "config": "tailwind.config.js",
    "css": "src/index.css"
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/utils"
  }
}
```

**自定义目录结构**
```json
{
  "aliases": {
    "components": "@/shared/ui",
    "utils": "@/shared/lib/cn"
  }
}
```

### 相关文件

| 文件 | 作用 |
|------|------|
| `components.json` | 用户配置，告诉 CLI 如何工作 |
| `.xybot-components.json` | 自动生成，记录已安装的组件和版本 |
| `registry.json` | 远程仓库中的组件注册表 |

---

## 命令

### `init` - 初始化项目

在你的项目中初始化 xybot-components 配置。

```bash
npx @xybot/components init
```

#### 功能

1. **创建配置文件** - 生成 `components.json` 配置文件
2. **交互式配置** - 通过问答方式配置：
   - 组件导入别名（如 `@/components`）
   - 工具函数导入别名（如 `@/lib/utils`）
3. **创建目录** - 自动创建组件和工具函数目录
4. **安装依赖** - 自动安装基础依赖（`clsx`、`tailwind-merge`）

#### 选项

| 选项 | 说明 |
|------|------|
| `-y, --yes` | 跳过确认提示，使用默认配置 |
| `-c, --cwd <path>` | 指定工作目录（默认当前目录） |

#### 生成的配置文件

```json
// components.json
{
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

#### 工作流程

```
┌──────────────────────────────────────────────────────────┐
│                    npx @xybot/components init            │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  1. 检查是否已存在 components.json                        │
│     - 存在则询问是否覆盖                                   │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  2. 交互式问答配置                                        │
│     - 组件别名？（默认 @/components）                      │
│     - 工具别名？（默认 @/lib/utils）                       │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  3. 写入 components.json 配置文件                         │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  4. 创建目录                                              │
│     - src/components/                                    │
│     - src/lib/                                           │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  5. 检测包管理器并安装依赖                                 │
│     - 自动检测 npm/yarn/pnpm/bun                         │
│     - 安装 clsx, tailwind-merge                          │
└──────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────┐
│  ✔ 初始化完成！                                           │
│  现在可以运行: npx @xybot/components add button          │
└──────────────────────────────────────────────────────────┘
```

---

### `add` - 添加组件

从远程仓库下载组件源码到你的项目。

```bash
# 添加单个组件
npx @xybot/components add button

# 添加多个组件
npx @xybot/components add button input

# 交互式选择
npx @xybot/components add

# 添加所有组件
npx @xybot/components add --all
```

#### 选项

| 选项 | 说明 |
|------|------|
| `-y, --yes` | 跳过确认提示 |
| `-o, --overwrite` | 覆盖已存在的文件 |
| `-a, --all` | 添加所有可用组件 |
| `-c, --cwd <path>` | 指定工作目录 |

#### 功能

1. **获取组件注册表** - 从 GitHub 获取 `registry.json`
2. **解析依赖** - 分析组件所需的 npm 依赖和内部依赖（如 `cn` 工具函数）
3. **下载源码** - 从 GitHub Raw URL 下载组件文件
4. **转换导入路径** - 将 `@/utils` 转换为用户配置的别名
5. **安装依赖** - 自动安装组件所需的 npm 包
6. **记录安装** - 在 `.xybot-components.json` 中记录已安装的组件

---

### `update` - 更新组件

更新已安装的组件到最新版本。

```bash
# 更新单个组件
npx @xybot/components update button

# 更新所有组件
npx @xybot/components update --all

# 交互式选择
npx @xybot/components update
```

#### 选项

| 选项 | 说明 |
|------|------|
| `-y, --yes` | 跳过确认提示 |
| `-a, --all` | 更新所有已安装组件 |
| `-c, --cwd <path>` | 指定工作目录 |

---

## 开发

### 构建

```bash
pnpm build
```

### 开发模式

```bash
pnpm dev
```

### 本地测试

```bash
# 在 CLI 目录
pnpm build

# 链接到全局
pnpm link --global

# 在测试项目中使用
xybot-ui init
```

## 技术栈

- **commander** - 命令行参数解析
- **prompts** - 交互式命令行提示
- **chalk** - 终端输出美化
- **ora** - 加载动画
- **fs-extra** - 文件系统操作
- **execa** - 执行外部命令
- **zod** - 配置验证

