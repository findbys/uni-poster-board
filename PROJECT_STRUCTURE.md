# 项目结构说明

```
uni-poster-board/
├── src/                           # 源代码目录
│   ├── components/                # Vue组件
│   │   └── juke-painter/         # 海报生成组件
│   │       └── juke-painter.vue  # 主要的海报生成组件
│   ├── core/                      # 核心逻辑
│   │   ├── renderer.ts           # Canvas渲染器
│   │   └── template-parser.ts    # 模板解析器
│   ├── types/                     # 类型定义
│   │   ├── types.ts              # 主要类型定义
│   │   └── index.ts              # 类型定义入口
│   ├── utils/                     # 工具函数
│   │   ├── utils.ts              # 工具函数
│   │   └── index.ts              # 工具函数入口
│   └── index.ts                  # 库入口文件
├── lib/                           # 构建输出目录（自动生成）
├── examples/                      # 示例代码
│   ├── App.vue                   # 示例应用
│   └── main.ts                   # 示例入口
├── tests/                         # 测试文件
│   ├── poster.test.ts            # 核心功能测试
│   └── factories.test.ts         # 工厂函数测试
├── 配置文件
│   ├── package.json              # 项目配置和依赖
│   ├── tsconfig.json             # TypeScript配置
│   ├── vite.config.ts            # Vite构建配置
│   ├── .eslintrc.cjs             # 代码检查配置
│   ├── .prettierrc               # 代码格式化配置
│   └── .commitlintrc.js          # Git提交规范
├── 文档文件
│   ├── README.md                 # 项目说明文档
│   ├── DEVELOPMENT.md            # 开发指南
│   ├── PROJECT_STRUCTURE.md      # 项目结构说明
│   └── CHANGELOG.md              # 更新日志
└── 其他文件
    ├── .gitignore                # Git忽略配置
    ├── .npmignore                # npm发布忽略配置
    ├── LICENSE                   # MIT开源许可证
    └── index.html                # 示例页面
```

## 目录详细说明

### src/ 源代码目录

**components/juke-painter/** - 海报生成组件
- `juke-painter.vue`: 主要的海报生成组件，提供可视化界面和交互功能

**core/** - 核心逻辑
- `renderer.ts`: 海报生成的核心实现类，处理Canvas绘制逻辑
- `template-parser.ts`: 模板解析器，支持类HTML模板语法

**types/** - 类型定义
- `types.ts`: 主要的接口和类型定义
- `index.ts`: 类型定义入口文件

**utils/** - 工具函数
- `utils.ts`: 尺寸解析、颜色处理、样式解析等功能
- `index.ts`: 工具函数入口文件

**index.ts** - 库入口文件
- 导出主要的类和函数
- 提供统一的API接口

### 构建相关

**lib/** - 输出目录
- 包含编译后的JavaScript文件
- TypeScript声明文件
- CSS样式文件

### 开发相关

**examples/** - 示例代码
- 用于开发和演示的完整应用示例

**tests/** - 测试文件
- 单元测试和集成测试

## 核心概念

### 元素类型

1. **ViewElement** - 容器元素
2. **TextElement** - 文本元素  
3. **ImageElement** - 图片元素
4. **QRCodeElement** - 二维码元素
5. **RectElement** - 矩形元素
6. **CircleElement** - 圆形元素
7. **LineElement** - 线条元素

### 主要类

1. **CanvasRenderer** - Canvas渲染器类
2. **TemplateParser** - 模板解析器类

### 工具函数

- 尺寸解析函数
- 颜色处理函数
- CSS样式解析函数
- 布局计算函数

## 开发流程

1. 修改src/下的源代码
2. 运行 `npm run dev` 启动开发服务器
3. 运行 `npm run build` 构建生产版本
4. 运行 `npm run test` 执行测试

## 发布流程

1. 更新版本号：`npm run release`
2. 自动发布到npm仓库