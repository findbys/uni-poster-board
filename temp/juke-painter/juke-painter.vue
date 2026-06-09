<template>
  <view class="juke-painter">
    <!-- 二维码专用canvas（微信小程序需要真实DOM元素） -->
    <canvas
      v-for="qr in qrcodeCanvases"
      :key="qr.id"
      :canvas-id="qr.id"
      :id="qr.id"
      style="position: fixed; top: -9999px; left: -9999px; width: 200px; height: 200px"
    />

    <!-- 主绘制canvas :type="type" -->
    <canvas
      v-if="!isHidden"
      :canvas-id="canvasId"
      :id="canvasId"
      :style="canvasStyle"
      :class="{ 'painter-canvas': true, 'painter-hidden': isHidden }"
    />

    <!-- 图片预览区域（占位容器） -->
    <view class="painter-preview-container" :style="previewImageStyle">
      <!-- 图片预览 -->
      <image
        v-if="showPreview && generatedImage"
        :src="generatedImage"
        mode="widthFix"
        class="painter-preview-image"
        @click="previewImage"
      />

      <!-- 画布加载状态 -->
      <view v-if="isLoading && showCanvasLoading" class="painter-canvas-loading">
        <view class="painter-loading-spinner" />
        <text class="painter-loading-text">{{ loadingText }}</text>
        <view v-if="progressValue > 0" class="painter-loading-progress">
          <view class="painter-progress-bar" :style="{ width: progressValue + '%' }" />
        </view>
      </view>

      <!-- 未生成图片且未在加载时的占位提示 -->
      <view v-if="!showPreview && !isLoading" class="painter-placeholder">
        <!-- <text class="painter-placeholder-icon">🖼️</text> -->
        <text class="painter-placeholder-text">等待生成海报</text>
      </view>
    </view>

    <!-- 预览弹窗 -->
    <!-- <view v-if="showPreview" class="painter-preview-modal" @click="closePreview">
      <view class="painter-preview-content" @click.stop>
        <view class="painter-preview-header">
          <text class="painter-preview-title">海报预览</text>
          <text class="painter-preview-close" @click="closePreview">×</text>
        </view>

        <scroll-view class="painter-preview-scroll" scroll-y>
          <image
            :src="generatedImage"
            mode="widthFix"
            class="painter-preview-image"
            @click="previewImage"
          />
        </scroll-view>

        <view class="painter-preview-actions">
          <button class="painter-btn-primary" @click="saveToAlbum">保存到相册</button>
          <button class="painter-btn-secondary" @click="closePreview">关闭</button>
        </view>
      </view>
    </view> -->

    <!-- 加载状态 -->
    <view v-if="isLoading && showFullLoading" class="painter-loading-overlay">
      <view class="painter-loading-spinner" />
      <text class="painter-loading-text">{{ loadingText }}</text>
      <view v-if="progressValue > 0" class="painter-loading-progress">
        <view class="painter-progress-bar" :style="{ width: progressValue + '%' }" />
      </view>
    </view>

    <!-- 错误提示 -->
    <view v-if="errorMessage" class="painter-error-toast" @click="clearError">
      <text class="painter-error-icon">⚠️</text>
      <text class="painter-error-text">{{ errorMessage }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick, getCurrentInstance } from 'vue'
import { CanvasRenderer } from './renderer'
import { TemplateParser } from './template-parser'
import {
  validateConfig,
  collectImagePaths,
  preloadImages,
  delay,
  getPixelRatio,
  generateId,
} from './utils'
import type {
  PainterConfig,
  PainterElement,
  PainterExposed,
  PainterError,
  CanvasToTempFilePathOptions,
  TemplateConfig,
  ViewCss,
} from './types'

// ==================== Props ====================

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

const props = withDefaults(defineProps<PainterProps>(), {
  config: undefined,
  css: undefined,
  customStyle: '',
  hidden: false,
  isCanvasToTempFilePath: false,
  afterDelay: 100,
  type: '2d' as '2d' | 'webgl',
  fileType: 'png',
  pathType: 'url',
  pixelRatio: undefined,
  autoRender: true,
  showFullLoading: false,
  showCanvasLoading: true,
})

// ==================== Emits ====================

const emit = defineEmits<{
  success: [path: string]
  fail: [error: PainterError]
  done: []
  progress: [percent: number]
}>()

// ==================== State ====================

const instance = getCurrentInstance()
const canvasId = ref(generateId('juke-painter'))
const canvasRef = ref<UniApp.CanvasContext | null>(null)
const generatedImage = ref('')
const isLoading = ref(false)
const loadingText = ref('')
const progressValue = ref(0)
const errorMessage = ref('')
const showPreview = ref(false)
const qrcodeCanvases = ref<Array<{ id: string }>>([])
const qrcodeMap = ref<Map<PainterElement, string>>(new Map())

// ==================== Computed ====================

const canvasStyle = computed(() => {
  const width = props.config?.width || 375
  const height = props.config?.height || 667
  // 如果想设置canvas宽度为屏幕的宽度
  // const width = props.config?.width || uni.getSystemInfoSync().windowWidth
  return `${props.customStyle}; width: ${width}px; height: ${height}px;position: absolute;left: -9999px;top: -9999px;`
})

const previewImageStyle = computed(() => {
  const imagePreviewWidth = props.config?.imagePreviewWidth || 100
  let imagePreviewHeight = props.config?.imagePreviewHeight

  // 如果没有设置预览高度，则根据画布比例自动计算
  if (!imagePreviewHeight && props.config?.width && props.config?.height) {
    imagePreviewHeight = Math.floor((props.config.height * imagePreviewWidth) / props.config.width)
  }

  const heightStr = imagePreviewHeight ? `${imagePreviewHeight}rpx` : 'auto'
  // 基础字体大小设为宽度的 8%
  const fontSize = Math.max(imagePreviewWidth * 0.08, 12)
  return `width: ${imagePreviewWidth}rpx; height: ${heightStr}; --loading-font-size: ${fontSize}rpx;`
})

const dpr = computed(() => {
  return props.pixelRatio || getPixelRatio()
})

const isHidden = computed(() => props.hidden)

onMounted(async () => {
  await initCanvas()

  // 自动渲染
  if (props.autoRender && props.config && props.isCanvasToTempFilePath) {
    await render()
  }
})

// 监听配置变化
watch(
  () => props.config,
  async (newConfig) => {
    if (newConfig && props.isCanvasToTempFilePath && props.autoRender) {
      await render()
    }
  },
  { deep: true },
)

// ==================== Methods ====================

/**
 * 初始化canvas
 */
const initCanvas = async (): Promise<void> => {
  await nextTick()

  try {
    await delay(100)

    // 创建canvas上下文
    // #ifdef MP-WEIXIN
    const ctx = uni.createCanvasContext(canvasId.value, instance?.proxy)
    canvasRef.value = ctx

    // 初始化绘制一个像素，确保canvas非空
    ctx.setFillStyle('#ffffff')
    ctx.fillRect(0, 0, 1, 1)
    ctx.draw(false)
    // #endif

    // #ifndef MP-WEIXIN
    // 其他平台实现
    // #endif
  } catch (error) {
    handleError({
      code: 'CANVAS_INIT_FAILED',
      message: 'Canvas初始化失败',
      details: error,
    })
  }
}

/**
 * 渲染海报
 */
const render = async (config?: PainterConfig): Promise<string> => {
  const renderConfig = config || props.config

  if (!renderConfig) {
    handleError({
      code: 'NO_CONFIG',
      message: '未提供海报配置',
    })
    return ''
  }

  // 验证配置
  const validation = validateConfig(renderConfig)
  if (!validation.valid) {
    handleError({
      code: 'VALIDATION_FAILED',
      message: '配置验证失败',
      details: validation.errors,
    })
    return ''
  }

  try {
    isLoading.value = true
    await nextTick()
    await delay(100) // 增加延时以确保加载动画在重度计算前渲染成功
    loadingText.value = '准备渲染...'
    progressValue.value = 0
    emit('progress', 0)

    // 准备二维码canvas
    await prepareQrcodeCanvases(renderConfig.views)

    // 预加载图片
    loadingText.value = '加载图片资源...'
    progressValue.value = 10
    emit('progress', 10)

    const imagePaths = collectImagePaths(renderConfig)
    if (imagePaths.length > 0) {
      await preloadImages(imagePaths)
    }

    // 初始化渲染器
    loadingText.value = '初始化画布...'
    progressValue.value = 20
    emit('progress', 20)

    if (!canvasRef.value) {
      throw new Error('Canvas未初始化')
    }

    const renderer = new CanvasRenderer({
      ctx: canvasRef.value,
      canvasId: canvasId.value,
      width: renderConfig.width,
      height: renderConfig.height,
      dpr: dpr.value,
      proxy: instance?.proxy,
      qrcodeMap: qrcodeMap.value,
    })

    // 清空画布
    renderer.clear()

    // 绘制背景
    loadingText.value = '绘制背景...'
    progressValue.value = 30
    emit('progress', 30)

    await renderer.drawBackground(renderConfig.background, renderConfig.backgroundImage)

    // 渲染元素
    loadingText.value = '渲染元素...'
    progressValue.value = 50
    emit('progress', 50)

    for (const element of renderConfig.views) {
      await renderer.renderElement(element, 0, 0, renderConfig.width, renderConfig.height)
    }

    // 执行draw操作
    await new Promise<void>((resolve) => {
      canvasRef.value!.draw(false, () => {
        resolve()
      })
      // 兼容某些平台不触发回调的情况
      setTimeout(resolve, 300)
    })

    // 等待延迟
    if (props.afterDelay > 0) {
      await delay(props.afterDelay)
    }

    emit('done')

    // 生成图片
    if (props.isCanvasToTempFilePath) {
      loadingText.value = '生成图片...'
      progressValue.value = 90
      emit('progress', 90)

      const imagePath = await generateImage()
      generatedImage.value = imagePath

      progressValue.value = 100
      emit('progress', 100)
      emit('success', imagePath)

      // 显示预览
      showPreview.value = true

      return imagePath
    }

    progressValue.value = 100
    emit('progress', 100)

    return ''
  } catch (error: any) {
    handleError({
      code: 'RENDER_FAILED',
      message: '海报渲染失败',
      details: error,
    })
    return ''
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}

/**
 * 准备二维码canvas
 */
const prepareQrcodeCanvases = async (elements: PainterElement[]): Promise<void> => {
  const qrcodes: Array<{ id: string }> = []
  const map = new Map<PainterElement, string>()

  const collectQrcodes = (els: PainterElement[]) => {
    if (!Array.isArray(els)) return
    els.forEach((el) => {
      console.log('Checking element:', el.type)
      if (el.type === 'qrcode') {
        const id = generateId('qrcode')
        qrcodes.push({ id })
        map.set(el, id)
      }
      if (el.views && Array.isArray(el.views)) {
        collectQrcodes(el.views)
      }
    })
  }

  collectQrcodes(elements)
  console.log('Result qrcodes:', qrcodes)
  qrcodeCanvases.value = qrcodes
  qrcodeMap.value = map

  if (qrcodes.length > 0) {
    await nextTick()
    await delay(100)
  }
}

/**
 * 生成图片
 */
const generateImage = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    const options: any = {
      canvasId: canvasId.value,
      fileType: props.fileType,
      quality: 1,
      success: (res: any) => {
        if (props.pathType === 'base64') {
          // 将文件路径转换为base64
          uni.getFileSystemManager().readFile({
            filePath: res.tempFilePath,
            encoding: 'base64',
            success: (fileRes: any) => {
              const base64 = `data:image/${props.fileType};base64,${fileRes.data}`
              resolve(base64)
            },
            fail: () => resolve(res.tempFilePath),
          })
        } else {
          resolve(res.tempFilePath)
        }
      },
      fail: (error: any) => {
        reject(new Error(`生成图片失败: ${JSON.stringify(error)}`))
      },
    }

    uni.canvasToTempFilePath(options, instance?.proxy)
  })
}

/**
 * canvasToTempFilePath 方法
 */
const canvasToTempFilePath = async (options?: CanvasToTempFilePathOptions): Promise<string> => {
  return new Promise((resolve, reject) => {
    const opts: any = {
      canvasId: options?.canvasId || canvasId.value,
      x: options?.x,
      y: options?.y,
      width: options?.width,
      height: options?.height,
      destWidth: options?.destWidth,
      destHeight: options?.destHeight,
      fileType: options?.fileType || props.fileType,
      quality: options?.quality || 1,
      success: (res: any) => resolve(res.tempFilePath),
      fail: (error: any) => reject(error),
    }

    uni.canvasToTempFilePath(opts, instance?.proxy)
  })
}

/**
 * 保存到相册
 */
const saveToAlbum = async (): Promise<void> => {
  if (!generatedImage.value) {
    uni.showToast({
      title: '请先生成海报',
      icon: 'none',
    })
    return
  }

  try {
    isLoading.value = true
    loadingText.value = '保存中...'

    // 检查权限
    const settings = await uni.getSetting()
    if (!settings.authSetting['scope.writePhotosAlbum']) {
      await uni.authorize({ scope: 'scope.writePhotosAlbum' })
    }

    // 保存图片
    await uni.saveImageToPhotosAlbum({
      filePath: generatedImage.value,
    })

    uni.showToast({
      title: '保存成功',
      icon: 'success',
    })
  } catch (error: any) {
    if (error.errMsg && error.errMsg.includes('auth deny')) {
      // 权限拒绝，引导用户设置
      uni.showModal({
        title: '提示',
        content: '需要相册权限才能保存图片，是否前往设置？',
        success: (res) => {
          if (res.confirm) {
            uni.openSetting()
          }
        },
      })
    } else {
      uni.showToast({
        title: '保存失败',
        icon: 'none',
      })
    }
  } finally {
    isLoading.value = false
    loadingText.value = ''
  }
}

/**
 * 预览图片
 */
const previewImage = (): void => {
  if (generatedImage.value) {
    uni.previewImage({
      urls: [generatedImage.value],
      current: generatedImage.value,
    })
  }
}

/**
 * 关闭预览
 */
const closePreview = (): void => {
  showPreview.value = false
}

/**
 * 错误处理
 */
const handleError = (error: PainterError): void => {
  console.error('[juke-painter]', error)
  errorMessage.value = error.message
  emit('fail', error)

  // 3秒后自动清除错误
  setTimeout(() => {
    errorMessage.value = ''
  }, 3000)
}

/**
 * 清除错误
 */
const clearError = (): void => {
  errorMessage.value = ''
}

// ==================== Expose ====================

defineExpose<PainterExposed>({
  render,
  canvasToTempFilePath,
  saveToAlbum,
})
</script>

<style scoped>
.juke-painter {
  position: relative;
}

.painter-canvas {
  display: block;
}

.painter-hidden {
  position: fixed;
  top: -9999px;
  left: -9999px;
}

/* 预览弹窗 */
.painter-preview-modal {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.7);
}

.painter-preview-content {
  width: 90%;
  max-width: 500px;
  max-height: 90%;
  display: flex;
  flex-direction: column;
  background-color: #ffffff;
  border-radius: 12px;
  overflow: hidden;
}

.painter-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 30rpx;
  border-bottom: 1rpx solid #eee;
}

.painter-preview-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
}

.painter-preview-close {
  font-size: 48rpx;
  line-height: 48rpx;
  color: #999;
}

.painter-preview-scroll {
  flex: 1;
  padding: 20rpx;
  overflow-y: auto;
}

.painter-preview-container {
  position: relative;
  background-color: #f7f8fa;
  border-radius: 8rpx;
  overflow: hidden;
}

.painter-preview-image {
  /* width: 100%; */
  /* height: 100%; */
  display: block;
}

.painter-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #f0f2f5;
}

.painter-placeholder-icon {
  font-size: 40rpx;
  margin-bottom: 10rpx;
}

.painter-placeholder-text {
  font-size: 24rpx;
  color: #999;
}

.painter-preview-actions {
  display: flex;
  gap: 20rpx;
  padding: 20rpx 30rpx;
  border-top: 1rpx solid #eee;
}

.painter-btn-primary,
.painter-btn-secondary {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  font-size: 28rpx;
  text-align: center;
  border: none;
  border-radius: 8rpx;
}

.painter-btn-primary {
  color: #ffffff;
  background: linear-gradient(135deg, #007aff, #0056b3);
}

.painter-btn-secondary {
  color: #666;
  background-color: #f0f0f0;
}

/* 画布内加载状态 */
.painter-canvas-loading {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(255, 255, 255, 0.8);
}

.painter-canvas-loading .painter-loading-spinner {
  width: 15%;
  height: auto;
  aspect-ratio: 1;
  border-width: 4rpx;
  border-color: rgba(0, 0, 0, 0.1);
  border-top-color: #007aff;
}

.painter-canvas-loading .painter-loading-text {
  color: #333;
  font-size: var(--loading-font-size, 24rpx);
  margin-top: 5%;
  width: 90%;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 加载状态 */
.painter-loading-overlay {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 9998;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.7);
}

.painter-loading-spinner {
  width: 80rpx;
  height: 80rpx;
  border: 6rpx solid rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.painter-loading-text {
  margin-top: 24rpx;
  font-size: 28rpx;
  color: #ffffff;
}

.painter-loading-progress {
  width: 80%;
  height: calc(var(--loading-font-size, 24rpx) / 3);
  margin-top: 5%;
  background-color: rgba(255, 255, 255, 0.3);
  border-radius: 4rpx;
  overflow: hidden;
}

.painter-progress-bar {
  height: 100%;
  background: linear-gradient(135deg, #007aff, #0056b3);
  border-radius: 4rpx;
  transition: width 0.3s ease;
}

/* 错误提示 */
.painter-error-toast {
  position: fixed;
  top: 100rpx;
  left: 50%;
  z-index: 10000;
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 20rpx 30rpx;
  background-color: #ff4444;
  color: #ffffff;
  border-radius: 8rpx;
  transform: translateX(-50%);
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.15);
}

.painter-error-icon {
  font-size: 32rpx;
}

.painter-error-text {
  font-size: 28rpx;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
</style>
