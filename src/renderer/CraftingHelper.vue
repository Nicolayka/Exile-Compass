<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { computed, ref,watch } from 'vue';
import {useItemCapture} from './use-item-capture';
import ItemToolActions from './ItemToolActions.vue';
import { inspectCraft } from '../core/features/crafting';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
const props = defineProps<{ t: (key: string) => string; initialText?:string }>();
const emit = defineEmits<{ capture: [] }>();
const raw = ref('');
const {busy,remaining,notice,read,cancel}=useItemCapture();
watch(()=>props.initialText,value=>{if(value)raw.value=value;},{immediate:true});
const goal = ref('');
const goals = ref<string[]>([]);
const craft = computed(() => inspectCraft(raw.value));
async function capture() {
  if(busy.value)return;emit('capture');const result=await read();if(result){if(inspectCraft(result.text))raw.value=result.text;else notice.value='tools.invalidItem';}
}
</script>
<template>
  <div class="craft-tool">
    <p class="tool-description">{{t('craft.help')}} <MechanicHelp topic="capture" :t="t"/></p>
    <div class="capture-actions"><slot name="actions" /><button :disabled="busy" @click="capture">{{ t('tools.capture') }}</button><button v-if="busy" @click="cancel">{{t('capture.cancel')}}</button><span class="capture-help" :title="t('tools.captureWait')" tabindex="0">i</span></div>
    <p v-if="notice" role="status">{{ busy && notice === 'tools.captureWait' ? remaining ? t('tools.captureCountdown').replace('{seconds}', String(remaining)) : t('tools.capturing') : t(notice) }}</p>
    <details class="craft-paste"><summary>{{ t('tools.paste') }}</summary><div class="craft-paste-body"><textarea v-model="raw" maxlength="24000" rows="4" :aria-label="t('tools.paste')" /></div></details>
    <template v-if="craft"><ItemToolActions :text="raw" :t="t" />
      <div class="craft-item" :class="'rarity-' + craft.rarity">
        <div class="item-name-frame craft-name"><ItemFrameOrnament :variant="craft.rarity" /><div><div v-if="craft.item.name">{{ craft.item.name }}</div><div>{{ craft.item.baseType }}</div></div><ItemFrameOrnament :variant="craft.rarity" class="item-frame-ornament-right" /></div>
        <div class="craft-item-meta">{{ craft.item.itemClass }} · {{ t('craft.ilvl') }} {{ craft.item.ilvl ?? '—' }}</div>
        <div v-for="kind in (['prefix', 'suffix'] as const)" :key="kind" class="craft-affixes" :class="'craft-' + kind">
          <div class="craft-group-heading"><strong>{{ t('price.affix.' + kind) }}</strong><span v-if="craft.known && craft.limit">{{ t('craft.free') }} {{ Math.max(0, craft.limit - (kind === 'prefix' ? craft.prefixes : craft.suffixes).length) }}</span></div>
          <div v-for="group in (kind === 'prefix' ? craft.prefixes : craft.suffixes)" :key="group.header" class="craft-affix">
            <div class="craft-affix-heading"><span>{{ group.affix }}</span><span v-if="group.tier !== null" class="craft-tier">T{{ group.tier }}</span></div>
            <p v-for="mod in craft.item.mods.filter(mod => mod.group?.header === group.header)" :key="mod.text">{{ mod.text }}</p>
          </div>
        </div>
      </div>
      <p v-if="!craft.known" class="muted">{{ t('craft.unknownSlots') }}</p>
      <p class="craft-action">{{ t(craft.action) }}</p>
      <form class="craft-goal-form" @submit.prevent="goal.trim() && (goals.push(goal.trim()), goal = '')"><label for="craft-goal">{{ t('craft.goal') }}</label><div class="craft-goal-input"><input id="craft-goal" v-model="goal" maxlength="200" autocomplete="off" /><button type="submit" :disabled="!goal.trim()" :title="t('craft.addGoal')" :aria-label="t('craft.addGoal')">+</button></div></form>
      <div v-for="(entry,index) in goals" :key="index" class="craft-goal-row"><label class="check"><input type="checkbox" /><span>{{ entry }}</span></label><button @click="goals.splice(index,1)">×</button></div>
    </template>
    <p v-else-if="raw" class="muted">{{ t('tools.invalidItem') }}</p>
  </div>
</template>
<style scoped>
.craft-tool { display: grid; gap: 5px; min-width: 0; font-size: 11px; line-height: 1.3; color: var(--text); } textarea { width: 100%; box-sizing: border-box; }
.capture-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.craft-tool .capture-actions > button, .craft-tool .capture-actions :slotted(button) { min-height: 26px; padding: 3px 7px; font-size: 12px; }
.craft-paste { border: 1px solid #544d3d; border-radius: 4px; }
.craft-tool .craft-paste > summary { cursor: pointer; margin: 0; padding: 7px 9px; font-size: 12px; font-weight: 400; color: #dbd3bc; background: #8c795411; }
.craft-paste[open] > summary { border-bottom: 1px solid #544d3d; }
.craft-paste-body { padding: 8px; }
.capture-help { border: 1px solid #687077; border-radius: 50%; width: 14px; text-align: center; color: #aab8c5; cursor: help; }
.craft-tool button { min-height: 22px; padding: 2px 6px; font-size: 11px; }
.craft-tool input:not([type=checkbox]), .craft-tool textarea { width: 100%; min-width: 0; min-height: 24px; padding: 3px 6px; border: 1px solid #46515d; border-radius: 3px; color: var(--text); background: #10151b; font: inherit; }
.craft-tool input:focus, .craft-tool textarea:focus { outline: 1px solid #b39a65; outline-offset: -1px; }
.craft-tool label { gap: 2px; } .craft-tool summary { font-size: 11px; }
.craft-item { min-width: 0; background: rgb(7 10 13 / var(--window-opacity, .9)); border: 1px solid #5b5543; border-radius: 3px; overflow: hidden; }
.craft-name { color: var(--craft-rarity, #c8c8c8); font-size: 14px; min-height: 28px; padding: 4px calc(var(--ornament-width) + 3px); border-bottom: 1px solid currentColor; }
.rarity-magic { --craft-rarity: #9999ff; } .rarity-rare { --craft-rarity: #ffff77; } .rarity-unique { --craft-rarity: #af6025; } .rarity-gem { --craft-rarity: #1ba29b; }
.craft-item-meta { padding: 3px 5px; text-align: center; font-size: 10px; color: #b7bec8; }
.craft-affixes { border-top: 1px solid color-mix(in srgb, currentColor 40%, transparent); padding: 4px 6px; }
.craft-prefix { color: var(--affix-prefix); } .craft-suffix { color: var(--affix-suffix); }
.craft-group-heading, .craft-affix-heading { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.craft-group-heading { font-size: 10px; } .craft-group-heading > span { opacity: .8; }
.craft-affix + .craft-affix { margin-top: 4px; }
.craft-affix-heading { margin-top: 2px; font-size: 10px; opacity: .75; } .craft-tier { flex-shrink: 0; font-family: Georgia, serif; }
.craft-affix p { margin: 1px 0; overflow-wrap: anywhere; }
.craft-action { color: #c3cbd6; padding: 2px 0; }
.craft-goal-form { display: grid; gap: 3px; border-top: 1px solid #5b5543; padding-top: 5px; }
.craft-goal-form > label { color: #b5bdc9; font-size: 10px; }
.craft-goal-input { display: flex; gap: 4px; } .craft-goal-input input { flex: 1; } .craft-goal-input button { flex-shrink: 0; width: 25px; }
.craft-goal-row { display: flex; align-items: center; gap: 4px; } .craft-goal-row label { display: flex; flex-direction: row; align-items: center; flex: 1; min-width: 0; gap: 5px; } .craft-goal-row span { overflow-wrap: anywhere; }
p { margin: 0; }
</style>
