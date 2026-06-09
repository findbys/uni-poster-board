# 开发指南

## 环境准备

### 系统要求
- Node.js >= 16.0.0
- npm >= 8.0.0 或 yarn >= 1.22.0

### 安装依赖
```bash
npm install
# 或
yarn install
# 或
pnpm install
```

> 注意：由于项目使用了 `uqrcodejs` 作为二维码生成依赖，可能需要额外安装此依赖：
> ```bash
> npm install uqrcodejs
> ```

## 开发命令

```bash
# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览构建结果
npm run preview

# 运行测试
npm run test

# 运行测试（带UI界面）
npm run test:ui

# 生成测试覆盖率报告
npm run test:coverage

# 代码检查
npm run lint

# 代码格式化
npm run format
```

## 项目架构

### 技术栈
- **Vue 3** - 渐进式JavaScript框架
- **TypeScript** - JavaScript超集，提供类型安全
- **Vite** - 新一代构建工具
- **uni-app** - 跨平台开发框架
- **uqrcodejs** - 二维码生成库

### 设计模式
- **组件化开发** - 基于Vue 3的组件设计
- **插件模式** - 模块化的功能扩展

## 代码规范

### 命名约定
- 组件名：大驼峰命名（PascalCase）
- 变量名：小驼峰命名（camelCase）
- 常量名：全大写加下划线（UPPER_CASE）
- 文件名：小写字母加连字符（kebab-case）

### TypeScript最佳实践
- 优先使用接口而非类型别名
- 合理使用泛型提高复用性
- 为公共API提供完整的类型定义

### Vue组件规范
- 使用 `<script setup>` 语法糖
- 合理组织模板、脚本、样式三部分
- 组件props要有明确的类型定义

## 功能开发

### 海报元素开发

1. 在 `src/types/types.ts` 中定义新元素接口
2. 在 `src/core/renderer.ts` 中实现对应的绘制方法
3. 在 `src/components/juke-painter.vue` 中添加元素处理逻辑

### 模板语法扩展

在 `src/core/template-parser.ts` 中扩展模板解析能力：

```typescript
// 示例：添加新的元素标签解析
case 'custom-element':
  element = {
    type: 'custom-element',
    // ... 其他属性
    css,
  }
  break
```

## 测试策略

### 单元测试
- 测试核心渲染逻辑
- 测试工具函数
- 测试边界情况和异常处理

### 集成测试
- 测试组件间的协作
- 测试完整的生成流程
- 测试不同平台的兼容性

### 编写测试的原则
- 每个功能模块都要有对应的测试
- 测试应该独立且可重复运行
- 关注测试的可读性和维护性

## 调试技巧

### 浏览器调试
- 使用Vue DevTools查看组件状态
- 利用Chrome DevTools调试Canvas绘制
- Console.log调试关键变量

### 移动端调试
- 使用微信开发者工具调试小程序
- 利用vConsole进行移动端日志查看

## 性能优化

### Canvas优化
- 合理使用离屏Canvas
- 避免频繁的重绘操作
- 使用requestAnimationFrame优化动画

### 内存管理
- 及时释放不需要的资源
- 避免内存泄漏
- 合理使用缓存机制

## 发布流程

### 版本管理
遵循语义化版本规范（SemVer）：
- MAJOR: 不兼容的API变更
- MINOR: 向后兼容的功能新增
- PATCH: 向后兼容的问题修复

### 发布步骤
1. 确保所有测试通过
2. 更新CHANGELOG.md
3. 运行 `npm run release`
4. 推送代码到远程仓库

## 常见问题

### 构建问题
- 清除node_modules重新安装
- 检查Node.js版本兼容性
- 查看构建日志定位具体错误

### 类型错误
- 确保TypeScript配置正确
- 检查类型定义文件完整性
- 使用类型断言谨慎处理

### 平台兼容性
- 测试多个目标平台
- 注意各平台API差异
- 处理好异步操作的兼容性

### 二维码生成问题
- 确保已安装 `uqrcodejs` 依赖
- 检查canvas元素是否正确创建
- 增大延迟时间以确保生成成功

## 贡献代码

### 提交规范
使用Angular提交规范：
```
<type>(<scope>): <subject>

<body>

<footer>
```

### 分支管理
- main: 稳定版本分支
- develop: 开发主分支
- feature/*: 功能开发分支
- hotfix/*: 紧急修复分支

### PR要求
- 通过所有自动化检查
- 包含相应的测试用例
- 更新相关文档
- 遵循代码风格规范