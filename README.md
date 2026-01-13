# xybot-components

一个 shadcn/ui 风格的 React 组件库，采用复制粘贴模式，允许完全定制。

## 特性

- 🎨 **复制粘贴模式** - 组件源码直接复制到你的项目，可自由修改
- 🔧 **CLI 工具** - 简单的命令行工具，快速添加组件
- 🎯 **TypeScript** - 完整的类型支持
- 💅 **Tailwind CSS** - 使用 Tailwind 构建，易于定制
- 🌙 **暗色模式** - 内置暗色主题支持
- 📖 **Storybook** - 组件文档和开发环境

## 快速开始

### 在你的项目中使用

```bash
# 1. 初始化配置
npx @xybot/components init

# 2. 添加组件
npx @xybot/components add button
npx @xybot/components add input

# 3. 更新组件
npx @xybot/components update button
```

### CLI 命令

#### `init`

在你的项目中初始化 xybot-components 配置。

```bash
npx @xybot/components init
```

这将创建一个 `components.json` 配置文件，并安装必要的依赖。

#### `add [component]`

添加一个或多个组件到你的项目。

```bash
# 添加单个组件
npx @xybot/components add button

# 添加多个组件
npx @xybot/components add button input

# 添加所有可用组件
npx @xybot/components add --all

# 交互式选择
npx @xybot/components add
```

#### `update [component]`

更新已安装的组件到最新版本。

```bash
# 更新单个组件
npx @xybot/components update button

# 更新所有组件
npx @xybot/components update --all
```

## 可用组件

| 组件 | 描述 |
|------|------|
| Button | 多变体、多尺寸的按钮组件 |
| Input | 带错误状态和辅助文本的输入框组件 |

## 开发

### 安装依赖

```bash
pnpm install
```

### 启动 Storybook

```bash
pnpm storybook
```

### 构建 CLI

```bash
pnpm build:cli
```

## 配置文件

`components.json` 配置示例：

```json
{
  "$schema": "https://xybot-components.vercel.app/schema.json",
  "style": "default",
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "src/styles/globals.css",
    "baseColor": "slate",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

## 项目结构

```
xybot-components/
├── packages/
│   ├── templates/                    # 组件源码模板
│   │   ├── components/
│   │   │   ├── button/              # Button 组件
│   │   │   └── input/               # Input 组件
│   │   ├── utils/                   # 公共工具（cn 函数）
│   │   ├── tokens/                  # 设计令牌
│   │   ├── styles/                  # 全局样式
│   │   └── registry.json            # 组件注册表
│   │
│   └── cli/                         # CLI 工具
│       └── src/
│           ├── commands/
│           │   ├── init.ts          # 初始化命令
│           │   ├── add.ts           # 添加组件命令
│           │   └── update.ts        # 更新组件命令
│           └── utils/               # CLI 工具函数
│
├── apps/
│   └── docs/                        # Storybook 文档站
│
├── pnpm-workspace.yaml
├── tailwind.config.ts
└── README.md
```

## License

MIT

