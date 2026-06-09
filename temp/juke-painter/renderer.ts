/**
 * juke-painter Canvas渲染器
 * 负责将配置转换为实际的Canvas绘制操作
 */

import type {
  PainterElement,
  ViewElement,
  TextElement,
  ImageElement,
  QRCodeElement,
  RectElement,
  CircleElement,
  LineElement,
  ViewCss,
  RenderContext,
} from './types'
import {
  parseSize,
  parseColor,
  parseSpacing,
  parseBorder,
  parseGradient,
  parseBoxShadow,
  parseBackgroundImage,
  parseLineHeight,
  parseTextStroke,
  computeLayout,
  loadImage,
  downloadImage,
} from './utils'
import UQRCode from 'uqrcodejs'

/**
 * Canvas渲染器类
 */
export class CanvasRenderer {
  private ctx: UniApp.CanvasContext
  private canvasId: string
  private proxy: any
  private width: number
  private height: number
  private dpr: number
  private qrcodeMap: Map<PainterElement, string> // QRCode元素和CanvasID的映射
  private qrcodeCache: Map<string, string> = new Map()

  constructor(context: RenderContext) {
    this.ctx = context.ctx
    this.canvasId = context.canvasId
    this.proxy = context.proxy
    this.width = context.width
    this.height = context.height
    this.dpr = context.dpr
    this.qrcodeMap = context.qrcodeMap || new Map()
  }

  /**
   * 清空画布
   */
  clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height)
  }

  /**
   * 绘制背景
   */
  async drawBackground(background?: string, backgroundImage?: string): Promise<void> {
    // 绘制背景色或渐变
    if (background) {
      const gradient = parseGradient(background)
      if (gradient.type === 'linear') {
        this.drawLinearGradient(gradient, 0, 0, this.width, this.height)
        this.ctx.fillRect(0, 0, this.width, this.height)
      } else if (gradient.type === 'radial') {
        this.drawRadialGradient(gradient, 0, 0, this.width, this.height)
        this.ctx.fillRect(0, 0, this.width, this.height)
      } else {
        this.ctx.setFillStyle(parseColor(background, '#ffffff'))
        this.ctx.fillRect(0, 0, this.width, this.height)
      }
    }

    // 绘制背景图片
    if (backgroundImage) {
      try {
        const imgPath = await downloadImage(backgroundImage)
        const imgInfo = await loadImage(imgPath)
        this.ctx.drawImage(imgPath, 0, 0, this.width, this.height)
      } catch (error) {
        console.warn('[CanvasRenderer] 背景图片加载失败:', error)
      }
    }
  }

  /**
   * 渲染元素
   */
  async renderElement(
    element: PainterElement,
    parentX: number = 0,
    parentY: number = 0,
    parentWidth: number = this.width,
    parentHeight: number = this.height,
  ): Promise<void> {
    this.ctx.save()

    try {
      const css = element.css || {}

      // 检查display属性
      if (css.display === 'none') {
        return
      }

      // 计算布局
      const layout = computeLayout(css, parentWidth, parentHeight)

      // 计算绝对位置
      const x = parentX + layout.x
      const y = parentY + layout.y

      // 应用位置变换
      this.ctx.translate(x, y)

      // 应用旋转
      if (css.rotate) {
        this.ctx.rotate((css.rotate * Math.PI) / 180)
      }

      // 应用透明度
      if (css.opacity !== undefined) {
        this.ctx.setGlobalAlpha(css.opacity)
      }

      // 如果是View且宽度为auto，则计算宽度
      if (
        element.type === 'view' &&
        (!css.width || css.width === 'auto') &&
        'views' in element &&
        element.views
      ) {
        const isFlexRow = css.display === 'flex' && (css.flexDirection || 'row') === 'row'
        // 使用 parentWidth/parentHeight 代替 width/height
        const autoWidth = this.calculateAutoWidth(
          element.views,
          parentWidth,
          parentHeight,
          isFlexRow,
        )
        const paddingLeft = parseSize(css.paddingLeft || css.padding, 0, 0)
        const paddingRight = parseSize(css.paddingRight || css.padding, 0, 0)
        layout.width = autoWidth + paddingLeft + paddingRight
      }

      // 如果是View且高度为auto，则计算高度
      if (
        element.type === 'view' &&
        (!css.height || css.height === 'auto') &&
        'views' in element &&
        element.views
      ) {
        const innerWidth = layout.width - layout.paddingLeft - layout.paddingRight
        const autoHeight = this.calculateAutoHeight(element.views, innerWidth, 0)
        layout.height = autoHeight + layout.paddingTop + layout.paddingBottom
      }

      // 根据元素类型渲染
      switch (element.type) {
        case 'view':
          await this.drawView(element as ViewElement, layout.width, layout.height, css)
          break
        case 'text':
          await this.drawText(element as TextElement, layout, css)
          break
        case 'image':
          await this.drawImage(element as ImageElement, layout, css)
          break
        case 'qrcode':
          await this.drawQRCode(element as QRCodeElement, layout, css)
          break
        case 'rect':
          await this.drawRect(element as RectElement, layout.width, layout.height, css)
          break
        case 'circle':
          await this.drawCircle(element as CircleElement, layout.width, layout.height, css)
          break
        case 'line':
          await this.drawLine(element as LineElement, layout.width, layout.height, css)
          break
      }

      // 递归渲染子元素
      if ('views' in element && element.views && element.views.length > 0) {
        const contentWidth = layout.width - layout.paddingLeft - layout.paddingRight
        const contentHeight = layout.height - layout.paddingTop - layout.paddingBottom

        if (css.display === 'flex') {
          // Flex布局
          await this.renderFlexChildren(
            element.views,
            layout.paddingLeft,
            layout.paddingTop,
            contentWidth,
            contentHeight,
            css,
          )
        } else {
          // 普通流式/绝对定位布局
          for (const child of element.views) {
            await this.renderElement(
              child,
              layout.paddingLeft,
              layout.paddingTop,
              contentWidth,
              contentHeight,
            )
          }
        }
      }
    } finally {
      this.ctx.restore()
    }
  }

  /**
   * 绘制View容器
   */
  private async drawView(
    element: ViewElement,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    const padding = parseSpacing(css.padding, width)

    // 绘制阴影
    this.drawElementShadow(0, 0, width, height, css)

    // 绘制背景
    await this.drawElementBackground(0, 0, width, height, css)

    // 绘制边框
    this.drawElementBorder(0, 0, width, height, css)
  }

  /**
   * 绘制文本
   */
  private async drawText(element: TextElement, layout: any, css: ViewCss): Promise<void> {
    const text = element.text || ''
    if (!text) return

    const fontSize = parseSize(css.fontSize, 0, 14)
    const color = parseColor(css.color, '#000000')
    const fontWeight = css.fontWeight === 'bold' ? 'bold' : 'normal'
    const textAlign = css.textAlign || 'left'
    const lineHeight = parseLineHeight(css.lineHeight, fontSize)

    // 设置字体
    this.ctx.setFontSize(fontSize)
    // 设置完整的字体属性（包括 fontWeight 和 fontFamily）
    if (css.fontFamily) {
      this.ctx.font = `${fontWeight} ${fontSize}px ${css.fontFamily}`
    } else if (fontWeight === 'bold') {
      // 如果没有 fontFamily 但有 fontWeight，也要设置
      this.ctx.font = `${fontWeight} ${fontSize}px sans-serif`
    }
    this.ctx.setFillStyle(color)
    this.ctx.setTextAlign(textAlign)
    this.ctx.setTextBaseline('middle') // 改为 middle 以便垂直居中

    // 文字描边
    let strokeWidth = 0
    let strokeColor = '#000000'
    if (css.textStroke) {
      const stroke = parseTextStroke(css.textStroke)
      strokeWidth = stroke.width
      strokeColor = stroke.color
    } else {
      if (css.textStrokeWidth) strokeWidth = parseSize(css.textStrokeWidth)
      if (css.textStrokeColor) strokeColor = css.textStrokeColor
    }

    // 处理行限制
    const maxLines = css.lineClamp || 0
    // 使用 getWrappedLines 自动换行
    const contentWidth = layout.width - layout.paddingLeft - layout.paddingRight
    const rawLines = this.getWrappedLines(
      this.ctx,
      text,
      contentWidth,
      fontSize,
      css.fontFamily,
      fontWeight,
    )

    // 应用行数限制
    const displayLines = maxLines > 0 ? rawLines.slice(0, maxLines) : rawLines

    // 计算文本起始X位置
    let startX = layout.paddingLeft
    if (textAlign === 'center') {
      startX = layout.width / 2
    } else if (textAlign === 'right') {
      startX = layout.width - layout.paddingRight
    }

    // 绘制每一行
    displayLines.forEach((line, index) => {
      // 使用 lineHeight / 2 偏移，配合 baseline='middle' 实现每一行的垂直居中
      const y = layout.paddingTop + index * lineHeight + lineHeight / 2

      // 如果是最后一行且有行限制，添加省略号
      if (maxLines > 0 && index === maxLines - 1 && rawLines.length > maxLines) {
        line = line + '...'
      }

      // 绘制描边
      if (strokeWidth > 0) {
        this.ctx.setStrokeStyle(strokeColor)
        this.ctx.setLineWidth(strokeWidth)
        this.ctx.strokeText(line, startX, y)
      }

      // 绘制文本
      this.ctx.fillText(line, startX, y)

      // 绘制文本修饰
      if (css.textDecoration && css.textDecoration !== 'none') {
        const textWidth = this.ctx.measureText(line).width
        this.ctx.setStrokeStyle(color)
        this.ctx.setLineWidth(1)
        this.ctx.beginPath()

        let decorationY = y
        if (css.textDecoration === 'underline') {
          decorationY = y + fontSize / 2 // 底部
        } else if (css.textDecoration === 'line-through') {
          decorationY = y // 中间
        }

        this.ctx.moveTo(startX, decorationY)
        this.ctx.lineTo(startX + textWidth, decorationY)
        this.ctx.stroke()
      }
    })
  }

  /**
   * 绘制图片
   */
  private async drawImage(element: ImageElement, layout: any, css: ViewCss): Promise<void> {
    const src = element.src
    if (!src) return

    try {
      // 下载并加载图片
      const imgPath = await downloadImage(src)
      const imgInfo = await loadImage(imgPath)

      const contentWidth = layout.width - layout.paddingLeft - layout.paddingRight
      const contentHeight = layout.height - layout.paddingTop - layout.paddingBottom

      // 处理圆角裁剪
      const borderRadius = parseSize(css.borderRadius, contentWidth)
      if (borderRadius > 0) {
        this.ctx.save()
        this.drawRoundedRectPath(
          layout.paddingLeft,
          layout.paddingTop,
          contentWidth,
          contentHeight,
          borderRadius,
        )
        this.ctx.clip()
      }

      // 计算图片绘制区域（根据object-fit）
      const drawArea = this.calculateImageDrawArea(
        imgInfo.width,
        imgInfo.height,
        contentWidth,
        contentHeight,
        css.objectFit || 'fill',
      )

      // 绘制图片
      this.ctx.drawImage(
        imgPath,
        layout.paddingLeft + drawArea.x,
        layout.paddingTop + drawArea.y,
        drawArea.width,
        drawArea.height,
      )

      if (borderRadius > 0) {
        this.ctx.restore()
      }

      // 绘制边框
      this.drawElementBorder(0, 0, layout.width, layout.height, css)
    } catch (error) {
      console.warn('[CanvasRenderer] 图片加载失败:', error)
      // 绘制占位符
      this.drawImagePlaceholder(layout.paddingLeft, layout.paddingTop, layout.width, layout.height)
    }
  }

  /**
   * 绘制二维码
   */
  private async drawQRCode(element: QRCodeElement, layout: any, css: ViewCss): Promise<void> {
    console.log('drawQRCode', element)
    const content = element.content
    if (!content) return

    try {
      // 生成唯一的canvas ID
      let qrcodeCanvasId = `qrcode-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`

      // 优先从map中获取id
      if (this.qrcodeMap.has(element)) {
        qrcodeCanvasId = this.qrcodeMap.get(element)!
      }
      console.log('qrcodeCanvasId', qrcodeCanvasId)

      // 检查缓存
      const cacheKey = `${content}-${element.size || 200}`
      let qrcodePath = this.qrcodeCache.get(cacheKey)
      console.log('qrcodePath', qrcodePath)
      if (!qrcodePath) {
        // 创建二维码
        const size = element.size || 200
        const qr = new UQRCode()
        qr.data = content
        qr.size = size
        qr.margin = element.margin || 0
        qr.backgroundColor = element.background || '#ffffff'
        qr.foregroundColor = element.foreground || '#000000'
        // qr.correctLevel = element.correctLevel || 1

        // 在微信小程序中，确保在页面上有对应的canvas元素后才进行操作
        console.log('Generating QRCode with ID:', qrcodeCanvasId)
        // #ifdef MP-WEIXIN
        await new Promise<void>((resolve) => {
          const qr = new UQRCode()
          qr.data = content
          qr.size = size
          qr.margin = element.margin || 0
          qr.backgroundColor = element.background || '#ffffff'
          qr.foregroundColor = element.foreground || '#000000'
          qr.make()

          const ctx = uni.createCanvasContext(qrcodeCanvasId, this.proxy)
          if (!ctx) {
            console.error('Failed to create canvas context for:', qrcodeCanvasId)
            resolve()
            return
          }
          qr.canvasContext = ctx
          qr.drawCanvas()

          // 绘制二维码中间的文字或图标
          this.drawQRCodeContent(ctx, element)

          ctx.draw(true, () => {
            console.log('Canvas drawn, starting temp file path generation...')
            setTimeout(() => {
              uni.canvasToTempFilePath(
                {
                  canvasId: qrcodeCanvasId,
                  fileType: 'png',
                  width: size,
                  height: size,
                  x: 0,
                  y: 0,
                  destWidth: size,
                  destHeight: size,
                  quality: 1,
                  success: (res) => {
                    console.log('QRCode temp file success:', res.tempFilePath)
                    qrcodePath = res.tempFilePath
                    this.qrcodeCache.set(cacheKey, qrcodePath!)
                    resolve()
                  },
                  fail: (error) => {
                    console.error(`[CanvasRenderer] 临时二维码画布转临时文件失败:`, error)
                    resolve()
                  },
                },
                this.proxy,
              )
            }, 200)
          })
        })
        // #endif
      }

      console.log('Final qrcodePath:', qrcodePath)
      if (qrcodePath) {
        // 绘制二维码图片
        const contentWidth = layout.width - layout.paddingLeft - layout.paddingRight
        const contentHeight = layout.height - layout.paddingTop - layout.paddingBottom

        this.ctx.drawImage(
          qrcodePath,
          layout.paddingLeft,
          layout.paddingTop,
          contentWidth,
          contentHeight,
        )
      }
    } catch (error) {
      console.error('[CanvasRenderer] 二维码绘制失败:', error)
      // 绘制占位符
      this.drawImagePlaceholder(layout.paddingLeft, layout.paddingTop, layout.width, layout.height)
    }
  }

  /**
   * 绘制矩形
   */
  private async drawRect(
    element: RectElement,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    // 绘制阴影
    this.drawElementShadow(0, 0, width, height, css)

    // 绘制背景
    await this.drawElementBackground(0, 0, width, height, css)

    // 绘制边框
    this.drawElementBorder(0, 0, width, height, css)
  }

  /**
   * 绘制圆形
   */
  private async drawCircle(
    element: CircleElement,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    const radius = Math.min(width, height) / 2

    this.ctx.beginPath()
    this.ctx.arc(width / 2, height / 2, radius, 0, 2 * Math.PI)

    // 填充
    if (css.backgroundColor || css.background) {
      const color = parseColor(css.backgroundColor || css.background)
      this.ctx.setFillStyle(color)
      this.ctx.fill()
    }

    // 边框
    if (css.borderWidth) {
      const borderWidth = parseSize(css.borderWidth)
      const borderColor = parseColor(css.borderColor, '#000000')
      this.ctx.setStrokeStyle(borderColor)
      this.ctx.setLineWidth(borderWidth)
      this.ctx.stroke()
    }
  }

  /**
   * 绘制线条
   */
  private async drawLine(
    element: LineElement,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    const borderWidth = parseSize(css.borderWidth, 0, 1)
    const borderColor = parseColor(css.borderColor, '#000000')

    this.ctx.beginPath()
    this.ctx.setStrokeStyle(borderColor)
    this.ctx.setLineWidth(borderWidth)

    if (css.borderStyle === 'dashed') {
      this.ctx.setLineDash([5, 5], 0)
    } else if (css.borderStyle === 'dotted') {
      this.ctx.setLineDash([2, 2], 0)
    }

    this.ctx.moveTo(0, 0)
    this.ctx.lineTo(width, height)
    this.ctx.stroke()
  }

  // ==================== 辅助绘制方法 ====================

  /**
   * 绘制元素背景
   */
  private async drawElementBackground(
    x: number,
    y: number,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    const background = css.background || css.backgroundColor
    const backgroundImage = css.backgroundImage
    const borderRadius = parseSize(css.borderRadius, width)

    // 创建裁剪区域
    if (borderRadius > 0) {
      this.ctx.save()
      this.drawRoundedRectPath(x, y, width, height, borderRadius)
      this.ctx.clip()
    }

    // 绘制背景色或渐变
    if (background) {
      const gradient = parseGradient(background)
      if (gradient.type === 'linear') {
        this.drawLinearGradient(gradient, x, y, width, height)
        this.ctx.fillRect(x, y, width, height)
      } else if (gradient.type === 'radial') {
        this.drawRadialGradient(gradient, x, y, width, height)
        this.ctx.fillRect(x, y, width, height)
      } else {
        this.ctx.setFillStyle(parseColor(background))
        this.ctx.fillRect(x, y, width, height)
      }
    }

    // 绘制背景图片
    if (backgroundImage) {
      const imgSrc = parseBackgroundImage(backgroundImage)
      if (imgSrc) {
        try {
          const imgPath = await downloadImage(imgSrc)
          const repeat = css.backgroundRepeat || 'no-repeat'

          if (repeat === 'no-repeat') {
            this.ctx.drawImage(imgPath, x, y, width, height)
          } else {
            // 处理repeat模式
            const imgInfo = await loadImage(imgPath)
            this.drawRepeatingImage(imgPath, imgInfo, x, y, width, height, repeat)
          }
        } catch (error) {
          console.warn('[CanvasRenderer] 背景图片加载失败:', error)
        }
      }
    }

    if (borderRadius > 0) {
      this.ctx.restore()
    }
  }

  /**
   * 绘制元素边框
   */
  private drawElementBorder(
    x: number,
    y: number,
    width: number,
    height: number,
    css: ViewCss,
  ): void {
    let borderWidth = 0
    let borderStyle = 'solid'
    let borderColor = '#000000'

    if (css.border) {
      const border = parseBorder(css.border)
      borderWidth = border.width
      borderStyle = border.style
      borderColor = border.color
    } else {
      if (css.borderWidth) borderWidth = parseSize(css.borderWidth)
      if (css.borderStyle) borderStyle = css.borderStyle
      if (css.borderColor) borderColor = css.borderColor
    }

    if (borderWidth > 0 && borderStyle !== 'none') {
      this.ctx.setStrokeStyle(parseColor(borderColor))
      this.ctx.setLineWidth(borderWidth)

      if (borderStyle === 'dashed') {
        this.ctx.setLineDash([5, 5], 0)
      } else if (borderStyle === 'dotted') {
        this.ctx.setLineDash([2, 2], 0)
      }

      const borderRadius = parseSize(css.borderRadius, width)
      if (borderRadius > 0) {
        this.drawRoundedRectPath(x, y, width, height, borderRadius)
        this.ctx.stroke()
      } else {
        this.ctx.strokeRect(x, y, width, height)
      }
    }
  }

  /**
   * 绘制元素阴影
   */
  private drawElementShadow(
    x: number,
    y: number,
    width: number,
    height: number,
    css: ViewCss,
  ): void {
    const shadow = parseBoxShadow(css.boxShadow)
    if (shadow && !shadow.inset) {
      this.ctx.save()

      // 设置并应用阴影
      this.ctx.setShadow(shadow.offsetX, shadow.offsetY, shadow.blur, shadow.color)

      // 设置填充颜色以绘制阴影投射主体
      // 使用阴影颜色本身是安全的，因为它会被后续的背景色覆盖
      this.ctx.setFillStyle(shadow.color)

      const borderRadius = parseSize(css.borderRadius, width)
      if (borderRadius > 0) {
        this.drawRoundedRectPath(x, y, width, height, borderRadius)
        this.ctx.fill()
      } else {
        this.ctx.fillRect(x, y, width, height)
      }

      this.ctx.restore()
    }
  }

  /**
   * 绘制圆角矩形路径
   */
  private drawRoundedRectPath(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ): void {
    this.ctx.beginPath()
    this.ctx.moveTo(x + radius, y)
    this.ctx.lineTo(x + width - radius, y)
    this.ctx.arc(x + width - radius, y + radius, radius, -Math.PI / 2, 0)
    this.ctx.lineTo(x + width, y + height - radius)
    this.ctx.arc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2)
    this.ctx.lineTo(x + radius, y + height)
    this.ctx.arc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI)
    this.ctx.lineTo(x, y + radius)
    this.ctx.arc(x + radius, y + radius, radius, Math.PI, (Math.PI * 3) / 2)
    this.ctx.closePath()
  }

  /**
   * 绘制线性渐变
   */
  private drawLinearGradient(
    gradient: any,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const angle = gradient.angle || 180
    const rad = (angle * Math.PI) / 180

    // 计算渐变起止点
    const centerX = x + width / 2
    const centerY = y + height / 2
    const length = Math.sqrt(width * width + height * height) / 2

    const x0 = centerX - Math.sin(rad) * length
    const y0 = centerY + Math.cos(rad) * length
    const x1 = centerX + Math.sin(rad) * length
    const y1 = centerY - Math.cos(rad) * length

    const grd = this.ctx.createLinearGradient(x0, y0, x1, y1)

    gradient.colors.forEach((colorStop: any) => {
      grd.addColorStop(colorStop.position, colorStop.color)
    })

    this.ctx.setFillStyle(grd)
  }

  /**
   * 绘制径向渐变
   */
  private drawRadialGradient(
    gradient: any,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const centerX = x + width / 2
    const centerY = y + height / 2
    const radius = Math.min(width, height) / 2

    const grd = this.ctx.createCircularGradient(centerX, centerY, radius)

    gradient.colors.forEach((colorStop: any) => {
      grd.addColorStop(colorStop.position, colorStop.color)
    })

    this.ctx.setFillStyle(grd)
  }

  /**
   * 计算图片绘制区域
   */
  private calculateImageDrawArea(
    imgWidth: number,
    imgHeight: number,
    containerWidth: number,
    containerHeight: number,
    objectFit: string,
  ): { x: number; y: number; width: number; height: number } {
    const imgRatio = imgWidth / imgHeight
    const containerRatio = containerWidth / containerHeight

    let x = 0
    let y = 0
    let width = containerWidth
    let height = containerHeight

    switch (objectFit) {
      case 'contain':
        if (imgRatio > containerRatio) {
          height = containerWidth / imgRatio
          y = (containerHeight - height) / 2
        } else {
          width = containerHeight * imgRatio
          x = (containerWidth - width) / 2
        }
        break

      case 'cover':
        if (imgRatio > containerRatio) {
          width = containerHeight * imgRatio
          x = (containerWidth - width) / 2
        } else {
          height = containerWidth / imgRatio
          y = (containerHeight - height) / 2
        }
        break

      case 'none':
        width = imgWidth
        height = imgHeight
        x = (containerWidth - width) / 2
        y = (containerHeight - height) / 2
        break

      case 'fill':
      default:
        // 默认填充整个容器
        break
    }

    return { x, y, width, height }
  }

  /**
   * 绘制重复图片
   */
  private async drawRepeatingImage(
    imgPath: string,
    imgInfo: UniApp.GetImageInfoSuccessData,
    x: number,
    y: number,
    width: number,
    height: number,
    repeat: string,
  ): Promise<void> {
    const imgWidth = imgInfo.width
    const imgHeight = imgInfo.height

    if (repeat === 'repeat') {
      for (let yi = y; yi < y + height; yi += imgHeight) {
        for (let xi = x; xi < x + width; xi += imgWidth) {
          this.ctx.drawImage(imgPath, xi, yi, imgWidth, imgHeight)
        }
      }
    } else if (repeat === 'repeat-x') {
      for (let xi = x; xi < x + width; xi += imgWidth) {
        this.ctx.drawImage(imgPath, xi, y, imgWidth, imgHeight)
      }
    } else if (repeat === 'repeat-y') {
      for (let yi = y; yi < y + height; yi += imgHeight) {
        this.ctx.drawImage(imgPath, x, yi, imgWidth, imgHeight)
      }
    }
  }

  /**
   * 绘制图片占位符
   */
  private drawImagePlaceholder(x: number, y: number, width: number, height: number): void {
    // 绘制灰色背景
    this.ctx.setFillStyle('#f0f0f0')
    this.ctx.fillRect(x, y, width, height)

    // 绘制边框
    this.ctx.setStrokeStyle('#cccccc')
    this.ctx.setLineWidth(1)
    this.ctx.strokeRect(x, y, width, height)

    // 绘制X
    this.ctx.setStrokeStyle('#999999')
    this.ctx.setLineWidth(2)
    this.ctx.beginPath()
    this.ctx.moveTo(x + 10, y + 10)
    this.ctx.lineTo(x + width - 10, y + height - 10)
    this.ctx.moveTo(x + width - 10, y + 10)
    this.ctx.lineTo(x + 10, y + height - 10)
    this.ctx.stroke()
  }

  /**
   * 绘制二维码中间文字和图案
   */
  private drawQRCodeContent(ctx: UniApp.CanvasContext, options: any) {
    console.log('drawQRCodeContent', options)
    const size = options.size || 200
    const content = options.text || ''
    const logo = options.logo

    // 判断是否需要绘制二维码中间的图案或文字，如果有logo或text存在则绘制（以logo优先）
    if (logo) {
      // 绘制二维码中间的图案
      // 计算logo绘制的左上角坐标，使其位于二维码中心
      const logoSize = size * 0.25
      const centerX = size / 2
      const centerY = size / 2
      const logoStartX = centerX - logoSize / 2
      const logoStartY = centerY - logoSize / 2

      // 绘制白色背景
      ctx.setFillStyle('#ffffff')
      ctx.fillRect(logoStartX - 2, logoStartY - 2, logoSize + 4, logoSize + 4)

      ctx.drawImage(logo, logoStartX, logoStartY, logoSize, logoSize)
    } else if (content) {
      const fontSize = options.fontSize || size * 0.15
      ctx.setFontSize(fontSize)
      ctx.setTextAlign('center')
      ctx.setTextBaseline('middle') // 设置文字的水平对齐
      ctx.setFillStyle('#059669') // 绿色填充
      ctx.setStrokeStyle('#ffffff') // 白色边框
      ctx.setLineWidth(fontSize * 0.3) // 增加边框宽度使文字更粗

      // ctx.setFillStyle('#000000')
      const centerX = size / 2 // 二维码宽度的一半
      const centerY = size / 2 // 二维码高度的一半
      const maxWidth = size * 0.4 // 最大宽度
      const lineHeight = fontSize * 1.2 // 行高
      this.drawWrappedText(
        ctx,
        content,
        centerX,
        centerY,
        maxWidth,
        lineHeight,
        fontSize,
        options.css?.fontFamily,
      )
    }
  }

  /**
   * 文本换行绘制函数
   */
  private drawWrappedText(
    ctx: UniApp.CanvasContext,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    fontSize = 16,
    fontFamily?: string,
  ) {
    if (!text) return

    ctx.setFontSize(fontSize)
    if (fontFamily) {
      ctx.font = `normal ${fontSize}px ${fontFamily}`
    }

    // 使用 getWrappedLines 简化换行处理
    const allLines = this.getWrappedLines(
      ctx,
      text,
      maxWidth,
      fontSize,
      fontFamily,
      'normal', // drawWrappedText 暂时只支持 normal，或者需要扩展参数
    )

    // 使用字体大小作为基础行高，让行间距更紧凑
    const actualLineHeight = lineHeight // 行高设为字体大小的1.2倍，更紧凑
    // 计算整体文本的垂直起始位置，使多行文本在指定y位置垂直居中
    const totalHeight = allLines.length > 1 ? (allLines.length - 1) * actualLineHeight : 0
    const startY = y - totalHeight / 2

    // 绘制每一行
    for (let i = 0; i < allLines.length; i++) {
      const line = allLines[i]
      let currentY = startY + i * actualLineHeight

      // 对于单行文本，直接使用y坐标；对于多行文本，调整每行位置
      if (allLines.length === 1) {
        currentY = y
      }

      ctx.strokeText(line, x, currentY)
      ctx.fillText(line, x, currentY)
    }
  }

  /**
   * 渲染Flex布局子元素
   */
  private async renderFlexChildren(
    views: PainterElement[],
    x: number,
    y: number,
    width: number,
    height: number,
    css: ViewCss,
  ): Promise<void> {
    const flexDirection = css.flexDirection || 'row'
    const justifyContent = css.justifyContent || 'flex-start'
    const alignItems = css.alignItems || 'stretch'

    // 1. 计算所有子元素的布局尺寸
    const childrenLayouts = views.map((child) => {
      const childCss = (child as any).css || {}
      return {
        element: child,
        layout: computeLayout(childCss, width, height),
        css: childCss,
      }
    })

    // 2. 计算主轴上的总占用空间
    let mainAxisTotalSize = 0
    childrenLayouts.forEach((item) => {
      if (flexDirection === 'row') {
        const itemWidth = item.layout.width + item.layout.marginLeft + item.layout.marginRight
        mainAxisTotalSize += itemWidth
      } else {
        const itemHeight = item.layout.height + item.layout.marginTop + item.layout.marginBottom
        mainAxisTotalSize += itemHeight
      }
    })

    // 3. 计算主轴起始位置和间距
    let startMain = 0
    let gap = 0
    const availableSpace = flexDirection === 'row' ? width : height

    switch (justifyContent) {
      case 'center':
        startMain = (availableSpace - mainAxisTotalSize) / 2
        break
      case 'flex-end':
        startMain = availableSpace - mainAxisTotalSize
        break
      case 'space-between':
        if (childrenLayouts.length > 1) {
          gap = (availableSpace - mainAxisTotalSize) / (childrenLayouts.length - 1)
        }
        break
      case 'space-around':
        if (childrenLayouts.length > 0) {
          gap = (availableSpace - mainAxisTotalSize) / childrenLayouts.length
          startMain = gap / 2
        }
        break
      case 'flex-start':
      default:
        startMain = 0
        break
    }

    // 4. 渲染每个子元素
    let currentMain = startMain
    for (const item of childrenLayouts) {
      let childX = x
      let childY = y

      // 主轴位置
      if (flexDirection === 'row') {
        childX += currentMain + item.layout.marginLeft
        currentMain += item.layout.width + item.layout.marginLeft + item.layout.marginRight + gap
      } else {
        childY += currentMain + item.layout.marginTop
        currentMain += item.layout.height + item.layout.marginTop + item.layout.marginBottom + gap
      }

      // 交叉轴对齐
      if (alignItems !== 'stretch') {
        // stretch is default behavior if strictly following flex, but here we keep original size unless 'stretch' logic implemented (skipped for now)
        if (flexDirection === 'row') {
          // 垂直对齐
          const crossSpace = height
          const itemHeight = item.layout.height + item.layout.marginTop + item.layout.marginBottom

          switch (alignItems) {
            case 'center':
              childY += (crossSpace - itemHeight) / 2
              break
            case 'flex-end':
              childY += crossSpace - itemHeight
              break
          }
        } else {
          // 水平对齐
          const crossSpace = width
          const itemWidth = item.layout.width + item.layout.marginLeft + item.layout.marginRight

          switch (alignItems) {
            case 'center':
              childX += (crossSpace - itemWidth) / 2
              break
            case 'flex-end':
              childX += crossSpace - itemWidth
              break
          }
        }
      }

      // 调用 renderElement 渲染
      // 注意：这里我们需要传递相对父元素的坐标，但 renderElement 会再次应用 css.left/top
      // 在 Flex 布局中，通常忽略 left/top，或者将其视为相对偏移
      // 为了简单起见，我们假设 flex item 的 computeLayout计算出的 x,y 是相对于父容器的
      // 但 renderElement 的参数是 paddingLeft/Top，它是 "父容器内容区的左上角"
      // 我们计算出的 childX/childY 是 "相对于父容器内容区左上角的偏移量" 加上 "父容器内容区左上角"
      // 所以传递给 renderElement 的应该是 childX 和 childY
      // 但是 renderElement 内部有一行: const x = parentX + layout.x;
      // 这意味着 layout.x (即 css.left) 会被加上。
      // 在 Flex 布局中，css.left 应该被忽略，或者我们手动覆盖它？
      // 更好的方式是：我们直接调用 renderElement，但要确保它不会再次应用 layout.x/y 导致位置错误。
      // 或者，我们修改 renderElement 逻辑？

      // 这里的 childX/Y 实际上是绝对位置（相对于父容器内容区的起始点 x, y）
      // 等等，renderElement 的签名是 (element, parentX, parentY, parentWidth, parentHeight)
      // 它内部 x = parentX + layout.x
      // 我们希望 x = childX (我们在上面计算出的绝对位置)
      // 所以我们可以把 layout.x 设为 0 (或者在 renderElement 里临时修改)
      // 或者传递 computedX = childX - layout.x 作为 parentX

      const offsetX = childX - item.layout.x - x // 去除该元素自身的 left 偏移的影响， 以及去除 父容器 x 的影响?
      // 让我们仔细看 renderElement: x = parentX + layout.x
      // 我们想要最终的 x = childX (绝对坐标? 不, childX 是相对于画布的吗?
      // 参数 x, y 是 contentWidth, contentHeight 的起始位置 (父容器 padding box 左上角)
      // 在 ctx.translate(x, y) 之前 x,y 是绝对坐标。

      // 修正: 上面的 childX, childY 计算是基于传入的 x, y (父容器内容区左上角绝对坐标)
      // 所以 childX, childY 就是我们想要的最终绝对坐标。
      // renderElement: x_final = parentX_param + layout.x
      // 所以 parentX_param = childX - layout.x

      await this.renderElement(
        item.element,
        childX - item.layout.x,
        childY - item.layout.y,
        width, // 传递可用空间宽度
        height, // 传递可用空间高度
      )
    }
  }

  /**
   * 获取换行后的文本行数组
   */
  private getWrappedLines(
    ctx: UniApp.CanvasContext,
    text: string,
    maxWidth: number,
    fontSize: number,
    fontFamily?: string,
    fontWeight: string = 'normal',
  ): string[] {
    if (!text) return []

    ctx.setFontSize(fontSize)
    if (fontFamily) {
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`
    } else if (fontWeight === 'bold') {
      ctx.font = `${fontWeight} ${fontSize}px sans-serif`
    }
    const paragraphs = String(text).split('\n')
    const allLines: string[] = []

    for (const paragraph of paragraphs) {
      if (ctx.measureText(paragraph).width <= maxWidth) {
        allLines.push(paragraph)
      } else {
        let line = ''
        for (let i = 0; i < paragraph.length; i++) {
          const testLine = line + paragraph[i]
          const metrics = ctx.measureText(testLine)
          const testWidth = metrics.width

          if (testWidth > maxWidth && i > 0) {
            allLines.push(line)
            line = paragraph[i]
          } else {
            line = testLine
          }
        }
        if (line) {
          allLines.push(line)
        }
      }
    }
    return allLines
  }

  /**
   * 计算自动高度
   */
  private calculateAutoHeight(
    views: PainterElement[],
    parentWidth: number,
    parentHeight: number,
  ): number {
    let maxHeight = 0

    views.forEach((child) => {
      const css = (child as any).css || {}
      const layout = computeLayout(css, parentWidth, parentHeight)

      // 如果是View且高度为auto，则计算高度
      if (
        child.type === 'view' &&
        (!css.height || css.height === 'auto') &&
        'views' in child &&
        child.views
      ) {
        const innerWidth = layout.width - layout.paddingLeft - layout.paddingRight
        const autoHeight = this.calculateAutoHeight(child.views, innerWidth, 0)
        layout.height = autoHeight + layout.paddingTop + layout.paddingBottom
      }

      // 如果是Text且高度为auto，则计算高度
      if (child.type === 'text' && (!css.height || css.height === 'auto')) {
        const fontSize = parseSize(css.fontSize, 0, 14)
        const lineHeight = parseLineHeight(css.lineHeight, fontSize)
        const contentWidth = layout.width - layout.paddingLeft - layout.paddingRight

        const wrappedLines = this.getWrappedLines(
          this.ctx,
          (child as TextElement).text || '',
          contentWidth,
          fontSize,
          css.fontFamily,
          css.fontWeight === 'bold' ? 'bold' : 'normal',
        )

        const maxLines = css.lineClamp || 0
        const lineCount =
          maxLines > 0 ? Math.min(wrappedLines.length, maxLines) : wrappedLines.length

        layout.height = lineCount * lineHeight + layout.paddingTop + layout.paddingBottom
      }

      const childHeight = layout.height

      const bottom = layout.y + childHeight + layout.marginBottom
      if (bottom > maxHeight) {
        maxHeight = bottom
      }
    })

    return maxHeight
  }

  /**
   * 计算自动宽度
   */
  private calculateAutoWidth(
    views: PainterElement[],
    parentWidth: number,
    parentHeight: number,
    isFlexRow: boolean = false,
  ): number {
    let maxWidth = 0
    let totalWidth = 0

    views.forEach((child) => {
      const css = (child as any).css || {}
      // 临时宽宽计算，不传入 parentWidth 限制，看内容本身多宽
      // 但对于 text 来说，如果 parent 有宽度限制，它应该换行，
      // 如果 parent 是 auto width，通常 text 不换行直到 max-width
      // 这里简化处理：text 不换行测量宽度

      let childWidth = 0

      if (child.type === 'text') {
        const fontSize = parseSize(css.fontSize, 0, 14)
        const text = (child as TextElement).text || ''
        const fontWeight = css.fontWeight === 'bold' ? 'bold' : 'normal'
        this.ctx.setFontSize(fontSize)
        if (css.fontFamily) {
          this.ctx.font = `${fontWeight} ${fontSize}px ${css.fontFamily}`
        }
        childWidth = this.ctx.measureText(text).width
      } else if (child.type === 'image' || child.type === 'qrcode') {
        childWidth = parseSize(css.width, 0, 0)
        // 如果没有设置宽度，图片/二维码应该有默认或原始宽度，这里假设必须设置宽度
        // 或者对于 qrcode, element.size
        if (child.type === 'qrcode') {
          childWidth = (child as QRCodeElement).size || 200
        }
      } else if (child.type === 'view') {
        // 递归
        const paddingLeft = parseSize(css.paddingLeft || css.padding, 0, 0)
        const paddingRight = parseSize(css.paddingRight || css.padding, 0, 0)
        // 如果子view也是flex row...
        const isChildFlexRow = css.display === 'flex' && (css.flexDirection || 'row') === 'row'
        childWidth =
          this.calculateAutoWidth(child.views || [], 0, 0, isChildFlexRow) +
          paddingLeft +
          paddingRight

        // 如果有显式宽度
        if (css.width && css.width !== 'auto') {
          childWidth = parseSize(css.width, parentWidth, 0)
        }
      } else {
        childWidth = parseSize(css.width, parentWidth, 0)
      }

      // margin
      const marginLeft = parseSize(css.marginLeft || css.margin, 0, 0)
      const marginRight = parseSize(css.marginRight || css.margin, 0, 0)
      childWidth += marginLeft + marginRight

      if (childWidth > maxWidth) {
        maxWidth = childWidth
      }
      totalWidth += childWidth
    })

    return isFlexRow ? totalWidth : maxWidth
  }
}
