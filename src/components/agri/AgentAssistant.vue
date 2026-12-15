<template>
  <button v-if="collapsed" class="aa-rail" title="展开 Agent助手" @click="collapsed = false">
    <span class="aa-rail-ico">💬</span>
    <span class="aa-rail-text">Agent助手</span>
  </button>

  <aside v-else class="aa-panel">
    <div class="aa-head">
      <span class="aa-dot"></span>
      <span class="aa-title">Agent助手</span>
      <span v-if="props.context" class="aa-context">{{ props.context }}</span>
      <span class="aa-spacer"></span>
      <button class="aa-act" title="新建对话" @click="newConversation">＋</button>
      <button class="aa-act" title="收起" @click="collapsed = true">»</button>
    </div>

    <div ref="listEl" class="aa-list">
      <div v-if="!messages.length" class="aa-welcome">
        <div class="aa-welcome-ico">🌾</div>
        <p>我是 Agent助手，可以查询无人机正射影像的拍摄日期与小区覆盖情况。</p>
      </div>
      <div v-for="m in messages" :key="m.id" class="aa-msg" :class="m.role">
        <div class="aa-bubble" v-html="render(m.content || '')"></div>
      </div>
      <div v-if="isStreaming" class="aa-msg assistant">
        <div class="aa-bubble" v-html="render(streamContent || '…')"></div>
      </div>
    </div>

    <Composer
      placeholder="询问影像日期、覆盖小区… (Enter 发送)"
      :show-thinking="false"
      :show-services="false"
      :fixed-services="props.services || null"
    />
  </aside>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import Composer from '../Composer.vue'
import { useChat, type ChatContext } from '../../composables/useChat'

const props = defineProps<{
  /** 当前试验名，展示在标题旁作为上下文 */
  context?: string
  /** 结构化上下文，随对话提交给后端（试验、作物、地点、日期等） */
  chatContext?: ChatContext
  /** 后端只读影像工具名，待接口就绪后传入 */
  services?: string[]
}>()

const { messages, isStreaming, streamContent, newConversation, setChatContext } = useChat()

const collapsed = ref(true)
const listEl = ref<HTMLElement | null>(null)

function render(md: string) {
  return DOMPurify.sanitize(marked.parse(md) as string)
}

async function scrollToBottom() {
  await nextTick()
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight
}

watch(() => messages.value.length, scrollToBottom)
watch(streamContent, scrollToBottom)

// 展开时给页面留出右侧空间，避免遮住内容
watch(collapsed, (v) => {
  document.documentElement.classList.toggle('ag-agent-open', !v)
}, { immediate: true })

// 路由切换时上下文随 props 变化，离开页面后清空，避免串到其它页面的对话
watch(() => props.chatContext, (v) => setChatContext(v ?? null), { immediate: true, deep: true })

onUnmounted(() => {
  document.documentElement.classList.remove('ag-agent-open')
  setChatContext(null)
})
</script>

<style scoped>
.aa-rail {
  position: fixed;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  z-index: 60;
  width: 44px;
  padding: 14px 0;
  border: 1px solid var(--border);
  border-right: none;
  border-radius: 10px 0 0 10px;
  background: rgba(252, 249, 244, .97);
  color: var(--ink-muted);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-shadow: -4px 0 14px rgba(60, 70, 40, .08);
}
.aa-rail:hover { color: var(--celadon); }
.aa-rail-ico { font-size: 15px; }
.aa-rail-text { writing-mode: vertical-rl; font-size: 11.5px; letter-spacing: 1px; }

.aa-panel {
  position: fixed;
  right: 0;
  top: 50px;
  bottom: 0;
  z-index: 60;
  width: 360px;
  display: flex;
  flex-direction: column;
  background: #fdfcf8;
  border-left: 1px solid var(--border);
  box-shadow: -10px 0 30px rgba(60, 70, 40, .1);
}
.aa-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-light);
}
.aa-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--celadon); }
.aa-title { font-family: var(--display); font-size: 13px; font-weight: 700; }
.aa-context {
  font-size: 10.5px;
  color: var(--ink-muted);
  background: var(--rice);
  border: 1px solid var(--border-light);
  border-radius: 999px;
  padding: 2px 8px;
  max-width: 150px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aa-spacer { flex: 1; }
.aa-act {
  border: none;
  background: transparent;
  color: var(--faint);
  font-size: 13px;
  cursor: pointer;
  padding: 2px 5px;
}
.aa-act:hover { color: var(--celadon); }

.aa-list {
  flex: 1;
  overflow-y: auto;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.aa-welcome {
  color: var(--ink-muted);
  font-size: 12px;
  line-height: 1.8;
  padding: 8px 4px;
}
.aa-welcome-ico { font-size: 20px; margin-bottom: 6px; }
.aa-msg { display: flex; }
.aa-msg.user { justify-content: flex-end; }
.aa-bubble {
  max-width: 88%;
  border-radius: 10px;
  padding: 8px 11px;
  font-size: 12px;
  line-height: 1.75;
  word-break: break-word;
}
.aa-msg.assistant .aa-bubble {
  background: var(--rice);
  border: 1px solid var(--border-light);
  color: var(--ink-light);
  border-top-left-radius: 3px;
}
.aa-msg.user .aa-bubble {
  background: var(--celadon-pale);
  border: 1px solid var(--celadon-dim);
  color: var(--ink-light);
  border-top-right-radius: 3px;
}
.aa-bubble :deep(p) { margin: 0 0 .5em; }
.aa-bubble :deep(p:last-child) { margin-bottom: 0; }
.aa-bubble :deep(ul), .aa-bubble :deep(ol) { padding-left: 1.3em; margin: .3em 0; }
.aa-bubble :deep(code) {
  font-family: var(--mono);
  font-size: 11px;
  background: rgba(60, 70, 40, .07);
  padding: 1px 4px;
  border-radius: 3px;
}
.aa-bubble :deep(table) { border-collapse: collapse; font-size: 11px; }
.aa-bubble :deep(th), .aa-bubble :deep(td) { border: 1px solid var(--border-light); padding: 3px 6px; }
</style>
