<script setup lang="ts">
import type { TradeMessage } from '../core/features/offers/book';
import type { Lang } from '../shared/types';
const props = defineProps<{ messages?: TradeMessage[]; player: string; language: Lang; t: (key: string, vars?: Record<string, string | number>) => string }>();
function time(at: number): string {
  const date = new Date(at), now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(props.language, sameDay ? { timeStyle: 'short' } : { dateStyle: 'short', timeStyle: 'short' }).format(date);
}
</script>
<template>
  <details v-if="messages?.length" class="trade-conversation" @click.stop @pointerdown.stop>
    <summary :title="t('offers.conversationHint')">{{ t('offers.conversation') }} <span class="muted">· {{ messages.length }}</span></summary>
    <ol :aria-label="t('offers.conversation')">
      <li v-for="message in messages" :key="message.id" :class="message.direction">
        <div class="trade-message-heading"><span>{{ message.direction === 'sent' ? t('offers.conversationYou') : player }}</span><time :datetime="new Date(message.at).toISOString()">{{ time(message.at) }}</time></div>
        <p>{{ message.text }}</p>
      </li>
    </ol>
  </details>
</template>
<style scoped>
.trade-conversation{margin-top:4px;border-top:1px solid var(--control-border);font-size:11px;min-width:0}
.trade-conversation summary{cursor:pointer;padding:4px 2px;color:var(--muted);font:inherit}
.trade-conversation summary:focus-visible{outline:1px solid var(--control-gold);outline-offset:-1px}
.trade-conversation ol{list-style:none;padding:0;margin:0;display:grid;gap:4px;max-height:180px;overflow:auto;overscroll-behavior:contain}
.trade-conversation li{min-width:0;padding:4px 6px;border-left:2px solid var(--control-border);background:var(--control-surface);border-radius:2px}
.trade-conversation li.sent{border-left-color:var(--control-gold);margin-left:10px}
.trade-message-heading{display:flex;justify-content:space-between;align-items:baseline;gap:6px;color:var(--muted);font-size:10px}
.trade-message-heading>span{min-width:0;overflow-wrap:anywhere}
.trade-message-heading time{flex-shrink:0}
.trade-conversation p{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text);font:inherit;line-height:1.35}
</style>
