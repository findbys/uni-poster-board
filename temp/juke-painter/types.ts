/**
 * juke-painter 海报生成组件类型定义
 * 支持微信小程序环境
 */

// ==================== CSS样式类型 ====================

/**
 * 尺寸值类型（支持 rpx、px、%）
 */
export type SizeValue = number | string

/**
 * View元素的CSS样式接口
 * 基于用户规范定义的样式属性
 */
export interface ViewCss {
  // 尺寸
  width?: SizeValue
  minWidth?: SizeValue
  maxWidth?: SizeValue
  height?: SizeValue

  // 颜色
  color?: string

  // 定位
  position?: 'absolute' | 'fixed' | 'relative'
  left?: SizeValue
  top?: SizeValue
  right?: SizeValue
  bottom?: SizeValue

  // 边距（支持 auto、rpx、px）
  margin?: SizeValue | string
  marginTop?: SizeValue
  marginRight?: SizeValue
  marginBottom?: SizeValue
  marginLeft?: SizeValue

  // 填充（支持 rpx、px）
  padding?: SizeValue | string
  paddingTop?: SizeValue
  paddingRight?: SizeValue
  paddingBottom?: SizeValue
  paddingLeft?: SizeValue

  // 边框
  border?: string // 简写：border-width border-style border-color
  borderWidth?: SizeValue
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none'
  borderColor?: string
  borderRadius?: SizeValue // 支持 %、rpx、px

  // 文本样式
  lineClamp?: number // 超过行数显示省略号
  verticalAlign?: 'top' | 'middle' | 'bottom' // 文字垂直对齐
  lineHeight?: SizeValue // 支持 rpx、px、em，默认 1.4em
  fontWeight?: 'normal' | 'bold' | number
  fontSize?: SizeValue // 支持 rpx、px，默认 14px
  textDecoration?: 'underline' | 'line-through' | 'overline' | 'none'
  textStroke?: string // 简写：text-stroke-width text-stroke-color
  textStrokeWidth?: SizeValue
  textStrokeColor?: string
  textAlign?: 'left' | 'center' | 'right'
  fontFamily?: string

  // 布局
  display?: 'block' | 'inline-block' | 'flex' | 'none'
  flex?: number | string // 配合 display: flex
  alignSelf?: 'flex-start' | 'flex-end' | 'center'
  justifyContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around'
  alignItems?: 'flex-start' | 'flex-end' | 'center'
  flexDirection?: 'row' | 'column'

  // 阴影
  boxShadow?: string // 完整阴影语法：示例 boxShadow：5px 5px 5px 0px #c7254e

  // 背景
  background?: string // 支持渐变，如 linear-gradient(#ff971b 0%, #ff5000 100%)
  backgroundColor?: string
  backgroundClip?: 'text' | 'border-box' | 'padding-box' | 'content-box' // 文字渐变
  backgroundImage?: string // url(src)
  backgroundRepeat?: 'repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat'

  // 图片适应
  objectFit?: 'cover' | 'contain' | 'fill' | 'none'

  // 其他
  opacity?: number
  zIndex?: number
  rotate?: number // 旋转角度
}

// ==================== 元素类型 ====================

/**
 * 元素类型枚举
 */
export type ElementType = 'view' | 'text' | 'image' | 'qrcode' | 'rect' | 'circle' | 'line'

/**
 * 基础元素接口
 */
export interface BaseElement {
  id?: string
  type: ElementType
  css?: ViewCss
  views?: PainterElement[] // 子元素
}

/**
 * View容器元素
 */
export interface ViewElement extends BaseElement {
  type: 'view'
  views?: PainterElement[]
}

/**
 * 文本元素
 */
export interface TextElement extends BaseElement {
  type: 'text'
  text: string
}

/**
 * 图片元素
 */
export interface ImageElement extends BaseElement {
  type: 'image'
  src: string // 本地图片或网络图片路径
}

/**
 * 二维码元素
 */
export interface QRCodeElement extends BaseElement {
  type: 'qrcode'
  content: string // 二维码内容
  size?: number // 二维码尺寸
  background?: string // 背景色，默认 #ffffff
  foreground?: string // 前景色，默认 #000000
  margin?: number // 边距
  correctLevel?: number // 容错级别 0-3
  logo?: string // 二维码中间logo图片地址
  text?: string // 二维码中间文字
  fontSize?: number // 二维码中间文字大小
}

/**
 * 矩形元素
 */
export interface RectElement extends BaseElement {
  type: 'rect'
}

/**
 * 圆形元素
 */
export interface CircleElement extends BaseElement {
  type: 'circle'
}

/**
 * 线条元素
 */
export interface LineElement extends BaseElement {
  type: 'line'
}

/**
 * 所有元素类型联合
 */
export type PainterElement =
  | ViewElement
  | TextElement
  | ImageElement
  | QRCodeElement
  | RectElement
  | CircleElement
  | LineElement

// ==================== 组件配置类型 ====================

/**
 * 海报配置接口（JSON配置方式）
 */
export interface PainterConfig {
  width: number
  height: number
  background?: string // 背景色或渐变
  backgroundImage?: string // 背景图片
  views: PainterElement[]
  imagePreviewWidth?: number // 预览图片宽度
  imagePreviewHeight?: number // 预览图片高度
}

/**
 * 模板配置接口（Template模板方式）
 */
export interface TemplateConfig {
  template: string // 模板字符串
  data?: Record<string, any> // 模板数据
}

// ==================== 组件Props类型 ====================

/**
 * 组件Props接口
 */
export interface PainterProps {
  /** JSON 方式的海报元素对象集 */
  config?: PainterConfig

  /** 海报内容最外层的样式（body样式） */
  css?: ViewCss

  /** canvas 元素的样式 */
  customStyle?: string

  /** 隐藏画板 */
  hidden?: boolean

  /** 是否生成图片，在 success 事件接收图片地址 */
  isCanvasToTempFilePath?: boolean

  /** 生成图片延迟时间（ms），用于解决生成图片错乱问题 */
  afterDelay?: number

  /** canvas 类型，对微信/头条/支付宝小程序有效 */
  type?: '2d' | 'webgl'

  /** 生成图片的后缀类型 */
  fileType?: 'png' | 'jpg'

  /** 生成图片路径类型 */
  pathType?: 'url' | 'base64'

  /** 生成图片的像素密度，默认为设备像素密度 */
  pixelRatio?: number

  /** 是否自动渲染，默认为 true */
  autoRender?: boolean

  /** 是否显示全屏加载loading，默认为false */
  showFullLoading?: boolean

  /** 是否显示画布loading，默认为true */
  showCanvasLoading?: boolean
}

// ==================== 事件类型 ====================

/**
 * 组件事件接口
 */
export interface PainterEvents {
  /** 生成图片成功 */
  success: (path: string) => void
  /** 生成图片失败 */
  fail: (error: PainterError) => void
  /** 绘制成功 */
  done: () => void
  /** 绘制进度 */
  progress: (percent: number) => void
}

// ==================== 暴露方法类型 ====================

/**
 * canvasToTempFilePath 参数
 */
export interface CanvasToTempFilePathOptions {
  x?: number
  y?: number
  width?: number
  height?: number
  destWidth?: number
  destHeight?: number
  canvasId?: string
  fileType?: 'png' | 'jpg'
  quality?: number
}

/**
 * 组件暴露的方法接口
 */
export interface PainterExposed {
  /** 渲染器，传入JSON绘制海报 */
  render: (config?: PainterConfig) => Promise<string>

  /** 把当前画布指定区域的内容导出生成指定大小的图片 */
  canvasToTempFilePath: (options?: CanvasToTempFilePathOptions) => Promise<string>

  /** 保存图片到相册 */
  saveToAlbum: () => Promise<void>
}

// ==================== 错误类型 ====================

/**
 * 错误类型
 */
export interface PainterError {
  code: string
  message: string
  details?: any
}

/**
 * 验证结果类型
 */
export interface ValidationResult {
  valid: boolean
  errors: PainterError[]
}

// ==================== 渲染相关类型 ====================

/**
 * 渲染上下文
 */
export interface RenderContext {
  ctx: UniApp.CanvasContext
  canvasId: string
  width: number
  height: number
  dpr: number
  proxy?: any
  qrcodeMap?: Map<PainterElement, string> // QRCode元素和CanvasID的映射
}

/**
 * 计算后的元素布局
 */
export interface ComputedLayout {
  x: number
  y: number
  width: number
  height: number
  paddingTop: number
  paddingRight: number
  paddingBottom: number
  paddingLeft: number
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
}

/**
 * 渐变解析结果
 */
export interface GradientResult {
  type: 'linear' | 'radial' | 'none'
  colors: Array<{ color: string; position: number }>
  angle?: number
}

/**
 * 边框解析结果
 */
export interface BorderResult {
  width: number
  style: string
  color: string
}

/**
 * 阴影解析结果
 */
export interface ShadowResult {
  offsetX: number
  offsetY: number
  blur: number
  spread: number
  color: string
  inset: boolean
}
