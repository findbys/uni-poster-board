/**
 * juke-painter 模板解析器
 * 支持类HTML模板语法解析
 */

import type { PainterElement, ViewCss, TemplateConfig } from './types'

/**
 * 模板解析器类
 */
export class TemplateParser {
  private template: string
  private data: Record<string, any>

  constructor(config: TemplateConfig) {
    this.template = config.template
    this.data = config.data || {}
  }

  /**
   * 解析模板为元素树
   */
  parse(): PainterElement[] {
    const elements: PainterElement[] = []

    try {
      // 插值替换
      const interpolated = this.interpolate(this.template)

      // 解析XML/HTML结构
      const parsed = this.parseElements(interpolated)
      elements.push(...parsed)
    } catch (error) {
      console.error('[TemplateParser] 模板解析失败:', error)
    }

    return elements
  }

  /**
   * 插值替换 {{variable}}
   */
  private interpolate(str: string): string {
    return str.replace(/\{\{(.+?)\}\}/g, (match, key) => {
      const trimmedKey = key.trim()
      const value = this.getValueByPath(this.data, trimmedKey)
      return value !== undefined ? String(value) : match
    })
  }

  /**
   * 根据路径获取数据
   */
  private getValueByPath(obj: any, path: string): any {
    const keys = path.split('.')
    let value = obj

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key]
      } else {
        return undefined
      }
    }

    return value
  }

  /**
   * 解析元素
   */
  private parseElements(html: string): PainterElement[] {
    const elements: PainterElement[] = []

    // 移除注释
    html = html.replace(/<!--[\s\S]*?-->/g, '')

    // 匹配所有顶层元素
    const tagRegex = /<(\w+)([^>]*)(?:\/>|>([\s\S]*?)<\/\1>)/g
    let match

    while ((match = tagRegex.exec(html)) !== null) {
      const tagName = match[1]
      const attributes = match[2]
      const innerHTML = match[3] || ''

      const element = this.parseElement(tagName, attributes, innerHTML)
      if (element) {
        elements.push(element)
      }
    }

    return elements
  }

  /**
   * 解析单个元素
   */
  private parseElement(
    tagName: string,
    attributes: string,
    innerHTML: string,
  ): PainterElement | null {
    const attrs = this.parseAttributes(attributes)
    const css = this.parseCss(attrs.css)

    let element: PainterElement | null = null

    switch (tagName.toLowerCase()) {
      case 'view':
        element = {
          type: 'view',
          css,
          views: innerHTML ? this.parseElements(innerHTML) : undefined,
        }
        break

      case 'text':
        element = {
          type: 'text',
          text: innerHTML.trim(),
          css,
        }
        break

      case 'image':
        element = {
          type: 'image',
          src: attrs.src || '',
          css,
        }
        break

      case 'qrcode':
        element = {
          type: 'qrcode',
          content: attrs.content || innerHTML.trim(),
          size: attrs.size ? parseInt(attrs.size) : undefined,
          background: attrs.background,
          foreground: attrs.foreground,
          margin: attrs.margin ? parseInt(attrs.margin) : undefined,
          correctLevel: attrs.correctLevel ? parseInt(attrs.correctLevel) : undefined,
          css,
        }
        break

      case 'rect':
        element = {
          type: 'rect',
          css,
        }
        break

      case 'circle':
        element = {
          type: 'circle',
          css,
        }
        break

      case 'line':
        element = {
          type: 'line',
          css,
        }
        break
    }

    return element
  }

  /**
   * 解析属性
   */
  private parseAttributes(attrStr: string): Record<string, string> {
    const attrs: Record<string, string> = {}

    // 匹配属性
    const attrRegex = /(\w+(?:-\w+)*)=["']([^"']*)["']|(\w+(?:-\w+)*)=([^\s>]+)/g
    let match

    while ((match = attrRegex.exec(attrStr)) !== null) {
      const name = match[1] || match[3]
      const value = match[2] || match[4]
      attrs[name] = value
    }

    return attrs
  }

  /**
   * 解析CSS对象（支持字符串或对象格式）
   */
  private parseCss(cssStr: string | undefined): ViewCss | undefined {
    if (!cssStr) return undefined

    try {
      // 尝试解析为JSON对象
      if (cssStr.trim().startsWith('{')) {
        return JSON.parse(cssStr)
      }

      // 解析CSS声明式语法
      const css: ViewCss = {}
      const declarations = cssStr.split(';').filter((s) => s.trim())

      for (const declaration of declarations) {
        const [property, value] = declaration.split(':').map((s) => s.trim())
        if (property && value) {
          const camelProperty = this.toCamelCase(property)
          ;(css as any)[camelProperty] = this.parseValue(value)
        }
      }

      return css
    } catch (error) {
      console.warn('[TemplateParser] CSS解析失败:', cssStr, error)
      return undefined
    }
  }

  /**
   * 转换为驼峰命名
   */
  private toCamelCase(str: string): string {
    return str.replace(/-([a-z])/g, (match, letter) => letter.toUpperCase())
  }

  /**
   * 解析值（尝试转换为合适的类型）
   */
  private parseValue(value: string): any {
    // 数字
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return parseFloat(value)
    }

    // 布尔值
    if (value === 'true') return true
    if (value === 'false') return false

    // 字符串
    return value
  }
}
