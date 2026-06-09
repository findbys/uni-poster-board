<template>
  <div class="demo-container">
    <h1>Juke-Painter 海报生成组件演示</h1>
    
    <!-- 配置面板 -->
    <div class="config-panel">
      <h2>海报配置</h2>
      <div class="config-item">
        <label>宽度:</label>
        <input v-model.number="config.width" type="number" min="100" max="1000" />
      </div>
      <div class="config-item">
        <label>高度:</label>
        <input v-model.number="config.height" type="number" min="100" max="2000" />
      </div>
      <div class="config-item">
        <label>背景色:</label>
        <input v-model="config.background" type="color" />
      </div>
    </div>

    <!-- 海报预览 -->
    <div class="preview-panel">
      <h2>海报预览</h2>
      <div class="preview-wrapper">
        <JukePainter
          ref="painterRef"
          :config="config"
          :is-canvas-to-temp-file-path="false"
          :show-full-loading="false"
          :show-canvas-loading="true"
        />
      </div>
    </div>

    <!-- 生成控制 -->
    <div class="generate-panel">
      <h2>生成控制</h2>
      <div class="button-group">
        <button @click="generatePoster" :disabled="isGenerating" class="btn-primary">
          {{ isGenerating ? '生成中...' : '生成海报' }}
        </button>
        <button @click="saveToAlbum" :disabled="!generatedImagePath" class="btn-secondary">
          保存到相册
        </button>
      </div>
    </div>

    <!-- 生成结果 -->
    <div v-if="generatedImagePath" class="result-panel">
      <h2>生成结果</h2>
      <img :src="generatedImagePath" alt="生成的海报" class="result-image" />
      <div class="result-info">
        <p>文件路径: {{ generatedImagePath }}</p>
      </div>
    </div>

    <!-- 进度显示 -->
    <div v-if="showProgress" class="progress-panel">
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>
      <p class="progress-text">{{ progressText }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { JukePainter } from '../src'

// 海报配置
const config = reactive({
  width: 375,
  height: 667,
  background: '#ffffff',
  views: [
    // 背景渐变
    {
      type: 'view',
      css: {
        width: '100%',
        height: '100%',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }
    },
    // 标题
    {
      type: 'text',
      text: '欢迎使用 Juke-Painter',
      css: {
        width: '100%',
        paddingTop: 40,
        paddingLeft: 20,
        paddingRight: 20,
        fontSize: '32px',
        color: '#ffffff',
        fontWeight: 'bold',
        textAlign: 'center',
      }
    },
    // 内容卡片
    {
      type: 'view',
      css: {
        width: '90%',
        marginTop: 40,
        marginLeft: 'auto',
        marginRight: 'auto',
        padding: '30rpx',
        backgroundColor: '#ffffff',
        borderRadius: '20rpx',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      },
      views: [
        {
          type: 'text',
          text: '这是一个示例海报',
          css: {
            fontSize: '24px',
            color: '#333333',
            marginBottom: 15,
          }
        },
        {
          type: 'text',
          text: '基于Vue 3 + TypeScript + uni-app开发',
          css: {
            fontSize: '18px',
            color: '#666666',
            lineHeight: 1.5,
          }
        }
      ]
    },
    // 二维码
    {
      type: 'qrcode',
      content: 'https://github.com/uniapp/juke-painter',
      css: {
        width: 120,
        height: 120,
        marginTop: 30,
        marginLeft: 'auto',
        marginRight: 'auto',
      }
    },
    // 底部版权
    {
      type: 'text',
      text: '© 2024 Juke-Painter',
      css: {
        width: '100%',
        marginTop: 30,
        fontSize: '16px',
        color: '#ffffff',
        textAlign: 'center',
      }
    }
  ]
})

// 响应式数据
const painterRef = ref<InstanceType<typeof JukePainter>>()
const generatedImagePath = ref('')
const isGenerating = ref(false)
const showProgress = ref(false)
const progressPercent = ref(0)
const progressText = ref('')

// 生成海报
const generatePoster = async () => {
  if (!painterRef.value) return

  try {
    isGenerating.value = true
    showProgress.value = true
    progressPercent.value = 0
    progressText.value = '准备生成...'

    // 监听进度事件
    const handleProgress = (percent: number) => {
      progressPercent.value = percent
      progressText.value = `生成进度: ${percent}%`
    }

    // 生成海报
    const path = await painterRef.value.render()
    generatedImagePath.value = path
    progressText.value = '生成完成!'
    
    // 3秒后隐藏进度
    setTimeout(() => {
      showProgress.value = false
    }, 3000)
  } catch (error) {
    console.error('生成海报失败:', error)
    progressText.value = '生成失败'
  } finally {
    isGenerating.value = false
  }
}

// 保存到相册
const saveToAlbum = async () => {
  if (!painterRef.value || !generatedImagePath.value) {
    alert('请先生成海报')
    return
  }

  try {
    await painterRef.value.saveToAlbum()
  } catch (error) {
    console.error('保存失败:', error)
    alert('保存失败')
  }
}
</script>

<style scoped>
.demo-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

h1 {
  text-align: center;
  color: #333;
  margin-bottom: 30px;
}

h2 {
  color: #555;
  border-left: 4px solid #007aff;
  padding-left: 10px;
  margin: 20px 0 15px 0;
}

.config-panel,
.preview-panel,
.generate-panel,
.result-panel,
.progress-panel {
  margin-bottom: 30px;
  padding: 20px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #fff;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.config-item {
  margin-bottom: 15px;
  display: flex;
  align-items: center;
}

.config-item label {
  display: inline-block;
  width: 80px;
  font-weight: 500;
  color: #555;
}

.config-item input {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
}

.preview-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
  background-color: #f8f9fa;
  border-radius: 8px;
  overflow: hidden;
}

.generate-panel .button-group {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
}

.btn-primary,
.btn-secondary {
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background-color: #007aff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #0056cc;
}

.btn-primary:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #545b62;
}

.btn-secondary:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.result-image {
  max-width: 100%;
  height: auto;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 4px 8px rgba(0,0,0,0.1);
}

.result-info {
  margin-top: 15px;
  padding: 10px;
  background-color: #f8f9fa;
  border-radius: 4px;
}

.progress-bar {
  width: 100%;
  height: 20px;
  background-color: #f0f0f0;
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 10px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #007aff, #00c3ff);
  border-radius: 10px;
  transition: width 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 12px;
  font-weight: bold;
}

.progress-text {
  margin: 0;
  text-align: center;
  color: #666;
  font-size: 14px;
}

@media (max-width: 768px) {
  .demo-container {
    padding: 10px;
  }
  
  .config-item {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .config-item label {
    margin-bottom: 5px;
  }
  
  .generate-panel .button-group {
    flex-direction: column;
  }
}
</style>