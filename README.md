# juke-painter 海报生成组件

基于 Vue 3 + TypeScript + uni-app 的海报生成组件，主要支持微信小程序环境。

## 特性

- ✅ 支持 JSON 配置和 Template 模板两种定义方式
- ✅ 丰富的 CSS 样式支持（flex 布局、渐变、阴影等）
- ✅ 集成 uqrcodejs 自动生成二维码
- ✅ 支持文本、图片、形状等多种元素
- ✅ 内置预览和保存到相册功能
- ✅ 完善的错误处理和进度反馈

## 安装

组件位于 `src/components/juke-painter/`，可直接引入使用。

## 基础用法

### JSON 配置方式

```vue
<template>
  <juke-painter
    :config="posterConfig"
    :is-canvas-to-temp-file-path="true"
    @success="handleSuccess"
  />
</template>

<script setup>
import JukePainter from "@/components/juke-painter/juke-painter.vue";
import { ref } from "vue";

const posterConfig = ref({
  width: 375,
  height: 667,
  background: "#ffffff",
  views: [
    {
      type: "text",
      text: "标题文本",
      css: {
        fontSize: "28px",
        color: "#333333",
        padding: "20rpx",
      },
    },
    {
      type: "qrcode",
      content: "https://www.example.com",
      css: {
        width: 100,
        height: 100,
        margin: "20rpx auto",
      },
    },
  ],
});

const handleSuccess = (path) => {
  console.log("生成成功:", path);
};
</script>
```

## Props

| 属性                        | 类型                | 默认值  | 说明                |
| --------------------------- | ------------------- | ------- | ------------------- |
| config                      | `PainterConfig`     | -       | JSON 方式的海报配置 |
| css                         | `ViewCss`           | -       | 海报最外层样式      |
| custom-style                | `string`            | -       | canvas 元素的样式   |
| hidden                      | `boolean`           | `false` | 隐藏画板            |
| is-canvas-to-temp-file-path | `boolean`           | `false` | 是否生成图片        |
| after-delay                 | `number`            | `100`   | 生成图片延迟（ms）  |
| type                        | `'2d' \| ''`        | `'2d'`  | canvas 类型         |
| file-type                   | `'png' \| 'jpg'`    | `'png'` | 生成图片格式        |
| path-type                   | `'url' \| 'base64'` | `'url'` | 图片路径类型        |
| pixel-ratio                 | `number`            | 自动    | 像素密度            |

## Events

| 事件名   | 参数                    | 说明         |
| -------- | ----------------------- | ------------ |
| success  | `(path: string)`        | 生成图片成功 |
| fail     | `(error: PainterError)` | 生成失败     |
| done     | `()`                    | 绘制完成     |
| progress | `(percent: number)`     | 绘制进度     |

## 暴露方法

| 方法                 | 参数                       | 返回值            | 说明               |
| -------------------- | -------------------------- | ----------------- | ------------------ |
| render               | `(config?: PainterConfig)` | `Promise<string>` | 渲染海报并生成图片 |
| canvasToTempFilePath | `(options?)`               | `Promise<string>` | 导出 canvas 为图片 |

### 使用示例

```vue
<script setup>
import { ref } from "vue";

const painterRef = ref();

const handleGenerate = async () => {
  const imagePath = await painterRef.value.render();
  console.log("生成的图片:", imagePath);
};
</script>

<template>
  <juke-painter ref="painterRef" :config="config" />
  <button @click="handleGenerate">生成海报</button>
</template>
```

## 元素类型

### 1. View 容器

```javascript
{
  type: 'view',
  css: {
    width: '100%',
    padding: '20rpx',
    backgroundColor: '#ffffff',
  },
  views: [
    // 子元素...
  ]
}
```

### 2. 文本元素

```javascript
{
  type: 'text',
  text: '这是文本内容',
  css: {
    fontSize: '28rpx',
    color: '#333333',
    lineHeight: 1.5,
    textAlign: 'center',
  }
}
```

### 3. 图片元素

```javascript
{
  type: 'image',
  src: '/static/logo.png', // 或网络图片URL
  css: {
    width: 200,
    height: 200,
    objectFit: 'cover',
    borderRadius: '10rpx',
  }
}
```

### 4. 二维码元素

```javascript
{
  type: 'qrcode',
  content: 'https://www.example.com',
  size: 200,
  background: '#ffffff',
  foreground: '#000000',
  correctLevel: 1, // 容错级别 0-3
  css: {
    width: 100,
    height: 100,
  }
}
```

### 5. 矩形元素

```javascript
{
  type: 'rect',
  css: {
    width: 100,
    height: 50,
    backgroundColor: '#007aff',
    borderRadius: '8rpx',
  }
}
```

### 6. 圆形元素

```javascript
{
  type: 'circle',
  css: {
    width: 80,
    height: 80,
    backgroundColor: '#ff6b6b',
  }
}
```

### 7. 线条元素

```javascript
{
  type: 'line',
  css: {
    width: 200,
    height: 2,
    borderWidth: 2,
    borderColor: '#cccccc',
    borderStyle: 'dashed',
  }
}
```

## CSS 样式支持

### 尺寸属性

- `width`, `height`, `minWidth`, `maxWidth`
- 支持单位：`rpx`, `px`, `%`

### 间距属性

- `margin`, `padding`（支持简写和单独设置）
- 支持单位：`rpx`, `px`, `auto`

### 文本样式

- `fontSize`, `color`, `fontWeight`
- `lineHeight`, `lineClamp`（行数限制）
- `textAlign`, `textDecoration`
- `textStroke`（文字描边）

### 布局属性

- `display`: `block | flex | none`
- `flex`, `flexDirection`
- `justifyContent`, `alignItems`, `alignSelf`
- `position`: `absolute | fixed | relative`
- `left`, `top`, `right`, `bottom`

### 视觉效果

- `background`（支持渐变）
  - `linear-gradient(135deg, #ff971b 0%, #ff5000 100%)`
  - `radial-gradient(#0ff 15%, #f0f 60%)`
- `backgroundColor`, `backgroundImage`
- `border`, `borderRadius`
- `boxShadow`
- `opacity`, `rotate`

### 图片适应

- `objectFit`: `cover | contain | fill | none`

## 完整示例

```javascript
const posterConfig = {
  width: 375,
  height: 667,
  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  views: [
    // 标题
    {
      type: "text",
      text: "欢迎使用 juke-painter",
      css: {
        width: "100%",
        paddingTop: 40,
        paddingLeft: 20,
        paddingRight: 20,
        fontSize: "32px",
        color: "#ffffff",
        fontWeight: "bold",
        textAlign: "center",
      },
    },
    // 内容卡片
    {
      type: "view",
      css: {
        width: "90%",
        marginTop: 40,
        marginLeft: "auto",
        marginRight: "auto",
        padding: "30rpx",
        backgroundColor: "#ffffff",
        borderRadius: "20rpx",
        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
      },
      views: [
        {
          type: "text",
          text: "这是一个示例海报",
          css: {
            fontSize: "24px",
            color: "#333333",
            marginBottom: 15,
          },
        },
        {
          type: "image",
          src: "/static/logo.png",
          css: {
            width: 100,
            height: 100,
            marginLeft: "auto",
            marginRight: "auto",
            borderRadius: "50%",
          },
        },
      ],
    },
    // 二维码
    {
      type: "qrcode",
      content: "https://github.com/uniapp",
      css: {
        width: 120,
        height: 120,
        marginTop: 30,
        marginLeft: "auto",
        marginRight: "auto",
      },
    },
  ],
};
```

## 注意事项

1. **微信小程序环境**

   - 组件主要为微信小程序优化
   - 二维码生成需要真实的 canvas 元素（组件已自动处理）
   - 网络图片需要配置合法域名

2. **图片资源**

   - 本地图片直接使用相对路径
   - 网络图片会自动下载到本地临时目录
   - 建议预加载大图片以提升性能

3. **性能优化**

   - 复杂海报建议设置`after-delay`延迟生成
   - 避免过多嵌套层级
   - 合理使用图片尺寸

4. **二维码**
   - 依赖`uqrcodejs`库
   - 二维码内容长度会影响生成时间
   - 建议尺寸不小于 100px

## 故障排查

### 图片不显示

- 检查图片路径是否正确
- 网络图片确认域名已配置
- 查看控制台错误信息

### 二维码生成失败

- 确认已安装`uqrcodejs`
- 检查 canvas 元素是否正常创建
- 增大`after-delay`延迟时间

### 样式不生效

- 确认 CSS 属性名使用驼峰命名
- 检查单位是否正确（rpx/px/%）
- 查看验证错误提示

## License
