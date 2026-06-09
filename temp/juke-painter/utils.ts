/**
 * juke-painter 海报生成组件工具函数
 * 提供尺寸解析、颜色处理、样式解析等功能
 */

import type {
  SizeValue,
  ViewCss,
  PainterElement,
  PainterConfig,
  PainterError,
  ValidationResult,
  GradientResult,
  BorderResult,
  ShadowResult,
  ComputedLayout,
} from './types'

// ==================== 尺寸解析 ====================

/**
 * 获取设备信息缓存
 */
let deviceInfoCache: { screenWidth: number; pixelRatio: number } | null = null

const getDeviceInfo = () => {
  if (!deviceInfoCache) {
    const systemInfo = uni.getSystemInfoSync()
    deviceInfoCache = {
      screenWidth: systemInfo.screenWidth || 375,
      pixelRatio: systemInfo.pixelRatio || 2,
    }
  }
  return deviceInfoCache
}

/**
 * 解析尺寸值（支持 rpx、px、%、em）
 * @param value 尺寸值
 * @param parentSize 父元素尺寸（用于计算百分比）
 * @param defaultValue 默认值
 */
export const parseSize = (
  value: SizeValue | undefined,
  parentSize: number = 0,
  defaultValue: number = 0,
): number => {
  if (value === undefined || value === null) {
    return defaultValue
  }

  // 数字类型直接返回
  if (typeof value === 'number') {
    return Math.max(0, value)
  }

  // 字符串类型解析
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase()

    // auto 返回默认值
    if (trimmed === 'auto') {
      return defaultValue
    }

    // rpx 单位
    if (trimmed.endsWith('rpx')) {
      const num = parseFloat(trimmed)
      if (!isNaN(num)) {
        const { screenWidth } = getDeviceInfo()
        return Math.max(0, (num * screenWidth) / 750)
      }
    }

    // px 单位
    if (trimmed.endsWith('px')) {
      const num = parseFloat(trimmed)
      if (!isNaN(num)) {
        return Math.max(0, num)
      }
    }

    // 百分比
    if (trimmed.endsWith('%')) {
      const num = parseFloat(trimmed)
      if (!isNaN(num)) {
        return Math.max(0, (num / 100) * parentSize)
      }
    }

    // em 单位（相对于字体大小，默认14px）
    if (trimmed.endsWith('em')) {
      const num = parseFloat(trimmed)
      if (!isNaN(num)) {
        return Math.max(0, num * 14)
      }
    }

    // 尝试直接解析为数字
    const num = parseFloat(trimmed)
    if (!isNaN(num)) {
      return Math.max(0, num)
    }
  }

  return defaultValue
}

/**
 * 解析行高值
 */
export const parseLineHeight = (
  value: SizeValue | string | undefined,
  fontSize: number,
): number => {
  if (value === undefined || value === null) {
    return fontSize * 1.4
  }

  if (typeof value === 'number') {
    return value > 10 ? value : fontSize * value
  }

  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase()

    if (trimmed.endsWith('em')) {
      const num = parseFloat(trimmed)
      if (!isNaN(num)) {
        return fontSize * num
      }
    }

    if (trimmed.endsWith('px') || trimmed.endsWith('rpx')) {
      return parseSize(trimmed)
    }

    const num = parseFloat(trimmed)
    if (!isNaN(num)) {
      return num > 10 ? num : fontSize * num
    }
  }

  return fontSize * 1.4
}

/**
 * 解析颜色值
 * @param color 颜色值
 * @param defaultColor 默认颜色
 */
export const parseColor = (color: string | undefined, defaultColor: string = '#000000'): string => {
  if (!color) return defaultColor

  // 透明色
  if (color === 'transparent' || color === 'none') {
    return 'transparent'
  }

  // 6位或8位十六进制（不带#）
  if (/^[0-9A-Fa-f]{6}$/.test(color)) {
    return `#${color}`
  }
  if (/^[0-9A-Fa-f]{8}$/.test(color)) {
    return `#${color}`
  }

  return color
}

// ==================== 间距解析 ====================

/**
 * 解析margin/padding值（支持简写）
 * 格式：
 *   "10rpx" - 所有方向
 *   "10rpx 20rpx" - 上下、左右
 *   "10rpx 20rpx 30rpx" - 上、左右、下
 *   "10rpx 20rpx 30rpx 40rpx" - 上、右、下、左
 */
export const parseSpacing = (
  value: SizeValue | string | undefined,
  parentSize: number = 0,
): { top: number; right: number; bottom: number; left: number } => {
  const result = { top: 0, right: 0, bottom: 0, left: 0 }

  if (value === undefined || value === null) {
    return result
  }

  if (typeof value === 'number') {
    const size = Math.max(0, value)
    return { top: size, right: size, bottom: size, left: size }
  }

  if (typeof value === 'string') {
    const parts = value.trim().split(/\s+/)
    const sizes = parts.map((part) => parseSize(part, parentSize))

    switch (sizes.length) {
      case 1:
        return { top: sizes[0], right: sizes[0], bottom: sizes[0], left: sizes[0] }
      case 2:
        return { top: sizes[0], right: sizes[1], bottom: sizes[0], left: sizes[1] }
      case 3:
        return { top: sizes[0], right: sizes[1], bottom: sizes[2], left: sizes[1] }
      case 4:
        return { top: sizes[0], right: sizes[1], bottom: sizes[2], left: sizes[3] }
    }
  }

  return result
}

// ==================== 边框解析 ====================

/**
 * 解析边框值（简写格式：width style color）
 */
export const parseBorder = (value: string | undefined): BorderResult => {
  const result: BorderResult = { width: 0, style: 'solid', color: '#000000' }

  if (!value) return result

  const parts = value.trim().split(/\s+/)

  for (const part of parts) {
    // 宽度
    if (part.endsWith('px') || part.endsWith('rpx') || /^\d+$/.test(part)) {
      result.width = parseSize(part)
    }
    // 样式
    else if (['solid', 'dashed', 'dotted', 'none'].includes(part)) {
      result.style = part
    }
    // 颜色
    else if (part.startsWith('#') || part.startsWith('rgb') || part.startsWith('hsl')) {
      result.color = part
    }
  }

  return result
}

/**
 * 解析文字描边（简写格式：width color）
 */
export const parseTextStroke = (value: string | undefined): { width: number; color: string } => {
  const result = { width: 0, color: '#000000' }

  if (!value) return result

  const parts = value.trim().split(/\s+/)

  for (const part of parts) {
    if (part.endsWith('px') || part.endsWith('rpx') || /^\d+$/.test(part)) {
      result.width = parseSize(part)
    } else if (part.startsWith('#') || part.startsWith('rgb')) {
      result.color = part
    }
  }

  return result
}

// ==================== 渐变解析 ====================

/**
 * 解析渐变背景
 * 支持：linear-gradient(角度, #color1 0%, #color2 100%)
 *       radial-gradient(#color1 0%, #color2 100%)
 */
export const parseGradient = (value: string | undefined): GradientResult => {
  if (!value) {
    return { type: 'none', colors: [] }
  }

  // 线性渐变
  const linearMatch = value.match(/linear-gradient\s*\(([^)]+)\)/i)
  if (linearMatch) {
    const content = linearMatch[1]
    let angle = 180 // 默认从上到下

    // 解析角度
    const angleMatch = content.match(/(\d+)\s*deg/i)
    if (angleMatch) {
      angle = parseFloat(angleMatch[1])
    }

    // 提取颜色
    const colorRegex = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))\s*(\d*\.?\d+)?%?/gi
    const colors: GradientResult['colors'] = []
    let match

    while ((match = colorRegex.exec(content)) !== null) {
      const color = match[1]
      const position = match[2] ? parseFloat(match[2]) / 100 : colors.length === 0 ? 0 : 1
      colors.push({ color, position })
    }

    if (colors.length >= 2) {
      return { type: 'linear', colors, angle }
    }
  }

  // 径向渐变
  const radialMatch = value.match(/radial-gradient\s*\(([^)]+)\)/i)
  if (radialMatch) {
    const content = radialMatch[1]
    const colorRegex = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))\s*(\d*\.?\d+)?%?/gi
    const colors: GradientResult['colors'] = []
    let match

    while ((match = colorRegex.exec(content)) !== null) {
      const color = match[1]
      const position = match[2] ? parseFloat(match[2]) / 100 : colors.length === 0 ? 0 : 1
      colors.push({ color, position })
    }

    if (colors.length >= 2) {
      return { type: 'radial', colors }
    }
  }

  return { type: 'none', colors: [] }
}

// ==================== 阴影解析 ====================

/**
 * 解析box-shadow
 * 格式：offsetX offsetY blur spread color [inset]
 */
export const parseBoxShadow = (value: string | undefined): ShadowResult | null => {
  if (!value || value === 'none') return null

  const result: ShadowResult = {
    offsetX: 0,
    offsetY: 0,
    blur: 0,
    spread: 0,
    color: 'rgba(0,0,0,0.2)',
    inset: false,
  }

  // 检查 inset
  if (value.includes('inset')) {
    result.inset = true
    value = value.replace('inset', '').trim()
  }

  // 提取颜色
  const colorMatch = value.match(/(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))/i)
  if (colorMatch) {
    result.color = colorMatch[1]
    value = value.replace(colorMatch[1], '').trim()
  }

  // 提取数值
  const numbers = value.match(/(-?\d*\.?\d+)(px|rpx)?/gi)
  if (numbers) {
    const sizes = numbers.map((n) => parseSize(n))
    if (sizes.length >= 2) {
      result.offsetX = sizes[0]
      result.offsetY = sizes[1]
    }
    if (sizes.length >= 3) {
      result.blur = sizes[2]
    }
    if (sizes.length >= 4) {
      result.spread = sizes[3]
    }
  }

  return result
}

// ==================== 背景图片解析 ====================

/**
 * 解析背景图片 url(path)
 */
export const parseBackgroundImage = (value: string | undefined): string | null => {
  if (!value) return null

  // url() 格式
  const urlMatch = value.match(/url\s*\(\s*['"]?([^'")\s]+)['"]?\s*\)/i)
  if (urlMatch) {
    return urlMatch[1]
  }

  // 直接路径
  if (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/') ||
    value.startsWith('data:')
  ) {
    return value
  }

  return null
}

// ==================== 布局计算 ====================

/**
 * 计算元素布局
 */
export const computeLayout = (
  css: ViewCss | undefined,
  parentWidth: number,
  parentHeight: number,
): ComputedLayout => {
  const padding = parseSpacing(css?.padding, parentWidth)
  const margin = parseSpacing(css?.margin, parentWidth)

  // 单独设置的值会覆盖简写
  if (css?.paddingTop !== undefined) padding.top = parseSize(css.paddingTop, parentWidth)
  if (css?.paddingRight !== undefined) padding.right = parseSize(css.paddingRight, parentWidth)
  if (css?.paddingBottom !== undefined) padding.bottom = parseSize(css.paddingBottom, parentWidth)
  if (css?.paddingLeft !== undefined) padding.left = parseSize(css.paddingLeft, parentWidth)

  if (css?.marginTop !== undefined) margin.top = parseSize(css.marginTop, parentWidth)
  if (css?.marginRight !== undefined) margin.right = parseSize(css.marginRight, parentWidth)
  if (css?.marginBottom !== undefined) margin.bottom = parseSize(css.marginBottom, parentWidth)
  if (css?.marginLeft !== undefined) margin.left = parseSize(css.marginLeft, parentWidth)

  // 计算位置
  let x = parseSize(css?.left, parentWidth, 0)
  const y = parseSize(css?.top, parentHeight, 0)

  // 计算尺寸
  const width = parseSize(css?.width, parentWidth, parentWidth)
  const height = parseSize(css?.height, parentHeight, 0)

  // cons 处理 margin: auto 水平居中
  let isHorizontalCentered = false
  if (css?.margin === 'auto' || (typeof css?.margin === 'string' && css.margin.includes('auto'))) {
    const parts = css.margin.split(/\s+/)
    if (parts.length === 1 && parts[0] === 'auto') {
      isHorizontalCentered = true
    } else if (parts.length >= 2 && (parts[1] === 'auto' || parts[1] === '0 auto')) {
      isHorizontalCentered = true
    }
  }
  if (css?.marginLeft === 'auto' && css?.marginRight === 'auto') {
    isHorizontalCentered = true
  }

  if (isHorizontalCentered) {
    x = (parentWidth - width) / 2
    // auto margin 时 reset left/right margin to 0 for calculation to avoid double adding
    margin.left = 0
    margin.right = 0
  }

  return {
    x: x + margin.left,
    y: y + margin.top,
    width,
    height,
    paddingTop: padding.top,
    paddingRight: padding.right,
    paddingBottom: padding.bottom,
    paddingLeft: padding.left,
    marginTop: margin.top,
    marginRight: margin.right,
    marginBottom: margin.bottom,
    marginLeft: margin.left,
  }
}

// ==================== 配置验证 ====================

/**
 * 验证海报配置
 */
export const validateConfig = (config: PainterConfig | undefined): ValidationResult => {
  const errors: PainterError[] = []

  if (!config) {
    errors.push({
      code: 'NO_CONFIG',
      message: '未提供海报配置',
    })
    return { valid: false, errors }
  }

  if (!config.width || config.width <= 0) {
    errors.push({
      code: 'INVALID_WIDTH',
      message: '海报宽度必须大于0',
      details: { width: config.width },
    })
  }

  if (!config.height || config.height <= 0) {
    errors.push({
      code: 'INVALID_HEIGHT',
      message: '海报高度必须大于0',
      details: { height: config.height },
    })
  }

  if (!Array.isArray(config.views)) {
    errors.push({
      code: 'INVALID_VIEWS',
      message: 'views必须是数组类型',
    })
  } else {
    config.views.forEach((element, index) => {
      const elementErrors = validateElement(element, index)
      errors.push(...elementErrors)
    })
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * 验证单个元素
 */
export const validateElement = (element: PainterElement, index: number): PainterError[] => {
  const errors: PainterError[] = []

  if (!element.type) {
    errors.push({
      code: 'MISSING_TYPE',
      message: `元素[${index}]缺少type属性`,
    })
  }

  // 文本元素验证
  if (element.type === 'text' && !('text' in element && element.text)) {
    errors.push({
      code: 'MISSING_TEXT',
      message: `文本元素[${index}]缺少text属性`,
    })
  }

  // 图片元素验证
  if (element.type === 'image' && !('src' in element && element.src)) {
    errors.push({
      code: 'MISSING_SRC',
      message: `图片元素[${index}]缺少src属性`,
    })
  }

  // 二维码元素验证
  if (element.type === 'qrcode' && !('content' in element && element.content)) {
    errors.push({
      code: 'MISSING_CONTENT',
      message: `二维码元素[${index}]缺少content属性`,
    })
  }

  return errors
}

// ==================== 图片加载 ====================

/**
 * 加载图片（返回本地路径）
 */
export const loadImage = (src: string): Promise<UniApp.GetImageInfoSuccessData> => {
  return new Promise((resolve, reject) => {
    uni.getImageInfo({
      src,
      success: resolve,
      fail: (err) => reject(new Error(`图片加载失败: ${src}, ${JSON.stringify(err)}`)),
    })
  })
}

/**
 * 预加载多张图片
 */
export const preloadImages = async (
  sources: string[],
): Promise<Map<string, UniApp.GetImageInfoSuccessData | null>> => {
  const results = new Map<string, UniApp.GetImageInfoSuccessData | null>()

  await Promise.all(
    sources.map(async (src) => {
      try {
        const info = await loadImage(src)
        results.set(src, info)
      } catch {
        results.set(src, null)
      }
    }),
  )

  return results
}

/**
 * 下载网络图片到本地
 */
export const downloadImage = (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    // 本地图片直接返回
    if (url.startsWith('/') || url.startsWith('data:')) {
      resolve(url)
      return
    }

    // 网络图片下载
    uni.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode === 200 && res.tempFilePath) {
          resolve(res.tempFilePath)
        } else {
          reject(new Error(`图片下载失败: ${url}`))
        }
      },
      fail: (err) => reject(new Error(`图片下载失败: ${url}, ${JSON.stringify(err)}`)),
    })
  })
}

// ==================== 工具函数 ====================

/**
 * 生成唯一ID
 */
export const generateId = (prefix: string = 'juke'): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

/**
 * 延迟执行
 */
export const delay = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 获取设备像素比
 */
export const getPixelRatio = (): number => {
  return getDeviceInfo().pixelRatio
}

/**
 * 收集配置中的所有图片路径
 */
export const collectImagePaths = (config: PainterConfig): string[] => {
  const paths: string[] = []

  // 背景图片
  if (config.backgroundImage) {
    paths.push(config.backgroundImage)
  }

  // 递归收集元素中的图片
  const collectFromElements = (elements: PainterElement[]) => {
    for (const element of elements) {
      if (element.type === 'image' && 'src' in element && element.src) {
        paths.push(element.src)
      }
      if ('views' in element && element.views) {
        collectFromElements(element.views)
      }
    }
  }

  if (config.views) {
    collectFromElements(config.views)
  }

  // return [...new Set(paths)] // 去重
  return Array.from(new Set(paths)) // 兼容老版本js引擎
}
