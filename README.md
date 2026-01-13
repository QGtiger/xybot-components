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

## 组件注册表 (registry.json)

`registry.json` 是组件库的核心配置文件，CLI 工具通过它来管理组件的安装和更新。

### 作用

1. **组件发现** - 定义所有可用的组件及其描述
2. **文件映射** - 指定每个组件需要下载的源文件
3. **依赖管理** - 声明组件所需的 npm 包依赖
4. **内部依赖** - 管理组件之间的依赖关系（如 Button 依赖 cn 工具函数）

### 工作流程

```
┌─────────────────┐     fetch      ┌──────────────────┐
│   CLI 工具       │ ────────────> │  GitHub 仓库      │
│  (add button)   │               │  registry.json   │
└────────┬────────┘               └────────┬─────────┘
         │                                 │
         │  解析组件信息                     │
         │  - files: 需要下载的文件          │
         │  - dependencies: npm 依赖        │
         │  - registryDependencies: 内部依赖 │
         ▼                                 │
┌─────────────────┐     download   ┌──────────────────┐
│   用户项目       │ <──────────── │  组件源码文件      │
│  src/components │               │  button.tsx      │
└─────────────────┘               └──────────────────┘
```

### 结构说明

```json
{
  "version": "0.1.0",                    // 注册表版本
  "baseUrl": "https://raw.github...",   // 文件下载基础 URL
  
  "utils": [...],      // 工具函数（如 cn）
  "styles": [...],     // 样式文件（如 globals.css）
  "tokens": [...],     // 设计令牌
  
  "components": [      // 组件列表
    {
      "name": "button",                          // 组件名称
      "description": "A button component...",   // 组件描述
      "files": ["components/button/button.tsx"], // 源文件路径
      "dependencies": ["class-variance-authority"], // npm 依赖
      "registryDependencies": ["cn"]             // 依赖的其他注册项
    }
  ]
}
```

### 添加新组件

1. 在 `packages/templates/components/` 下创建组件文件
2. 在 `registry.json` 的 `components` 数组中添加配置：

```json
{
  "name": "card",
  "description": "A card container component",
  "files": ["components/card/card.tsx", "components/card/index.ts"],
  "dependencies": [],
  "devDependencies": [],
  "registryDependencies": ["cn"]
}
```

3. CLI 就能自动发现并安装新组件了

## Storybook Stories 文件

每个组件都有对应的 `.stories.tsx` 文件，用于在 Storybook 中展示组件的各种状态和用法。

### 作用

1. **组件文档** - 自动生成组件的交互式文档
2. **开发调试** - 独立开发和测试组件的各种状态
3. **视觉测试** - 展示组件的所有变体，便于 UI 审查
4. **使用示例** - 为用户提供组件的使用参考

### Stories 文件结构

```typescript
// button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from './button'

// Meta 配置：定义组件的基本信息和控件
const meta: Meta<typeof Button> = {
  title: 'Components/Button',    // Storybook 侧边栏的路径
  component: Button,             // 关联的组件
  tags: ['autodocs'],            // 自动生成文档
  argTypes: {                    // 定义控件类型
    variant: {
      control: 'select',
      options: ['default', 'destructive', 'outline'],
    },
  },
}
export default meta

// 定义类型
type Story = StoryObj<typeof Button>

// 每个 export 就是一个 Story（示例）
export const Default: Story = {
  args: {
    children: 'Button',
  },
}

export const Destructive: Story = {
  args: {
    variant: 'destructive',
    children: 'Delete',
  },
}

// 自定义渲染：展示多个变体
export const AllVariants: Story = {
  render: () => (
    <div className="flex gap-4">
      <Button variant="default">Default</Button>
      <Button variant="outline">Outline</Button>
    </div>
  ),
}
```

### 运行 Storybook

```bash
pnpm storybook
```

访问 http://localhost:6006 查看组件文档。

## License

MIT

