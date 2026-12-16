<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { sekhemaCatalog, sekhemaEntry, sekhemaText, sekhemaRoomText, type SekhemaCategory } from '../core/features/sekhema-catalog';
import type { Lang } from '../shared/types';
const props = defineProps<{ language: Lang; t: (key: string) => string }>();
const effects = defineModel<string[]>({ default: () => [] });
const category = ref<SekhemaCategory>('reward'), query = ref('');
watch(category,()=>{query.value='';});
const categories = ['reward','affliction','boon','pledge'] as const;
const selected = computed(() => effects.value.map(id => ({ id, entry: sekhemaEntry(id) })));
const matches = computed(() => {
  const search = query.value.toLocaleLowerCase().replace(/ё/g,'е').trim();
  return sekhemaCatalog.filter(entry => entry.category === category.value &&
    (!search || Object.values(entry[props.language]).join(' ').toLocaleLowerCase().replace(/ё/g,'е').includes(search)))
    .sort((a,b) => a[props.language].name.localeCompare(b[props.language].name, props.language));
});
function add(id: string) { if (!effects.value.includes(id) && effects.value.length < 24) effects.value = [...effects.value, id]; }
</script>
<template>
  <div class="trial-effects">
    <div v-for="item in selected" :key="item.id" class="trial-effect" :class="'effect-'+item.entry?.category">
      <div v-if="item.entry"><strong>{{sekhemaRoomText(item.entry,language).name}}</strong><span>{{sekhemaRoomText(item.entry,language).description}}</span></div>
      <span v-else>{{t('sekhema.catalog.unavailable')}}</span>
      <button type="button" :aria-label="t('sekhema.catalog.remove')" @click="effects=effects.filter(id=>id!==item.id)">×</button>
    </div>
    <details class="settings-group">
      <summary>{{t('sekhema.catalog.choose')}}</summary>
      <div class="trial-catalog-body">
        <div class="trial-catalog-tabs"><button v-for="tab in categories" :key="tab" type="button" :aria-pressed="category===tab" @click="category=tab">{{t('sekhema.catalog.'+tab)}}</button></div>
        <input v-model="query" type="search" :placeholder="t('sekhema.catalog.search')" :aria-label="t('sekhema.catalog.search')" />
        <div class="trial-catalog-list">
          <button v-for="entry in matches" :key="entry.id" type="button" :class="'effect-'+entry.category" :disabled="effects.includes(entry.id)||effects.length>=24" @click="add(entry.id)">
            <strong>{{sekhemaText(entry,language).name}}<small v-if="entry.category==='boon'||entry.category==='affliction'"> · {{t(entry.major?'sekhema.catalog.major':'sekhema.catalog.minor')}}</small></strong>
            <span>{{sekhemaText(entry,language).description}}</span>
          </button>
          <span v-if="!matches.length" class="muted">{{t('sekhema.catalog.empty')}}</span>
        </div>
      </div>
    </details>
  </div>
</template>
<style scoped>
.trial-effects {flex:1 1 100%;min-width:0;display:grid;gap:4px;}
.trial-effect {display:flex;align-items:start;gap:6px;border-left:2px solid currentColor;padding:3px 6px;font-size:12px;}
.trial-effect>div {flex:1;min-width:0;}
.trial-effect span,.trial-catalog-list span {display:block;white-space:pre-line;font-size:11px;}
.trial-effect button {margin-left:auto;}
.effect-affliction {color:var(--item-magic,#aaaaff);}
.effect-boon {color:var(--control-gold);}
.effect-reward {color:var(--item-magic,#aaaaff);}
.effect-pledge {color:var(--control-text);}
.trial-catalog-body {padding:8px;display:grid;gap:6px;}
.trial-catalog-tabs {display:flex;gap:4px;flex-wrap:wrap;}
.trial-catalog-list {max-height:230px;overflow:auto;display:grid;gap:4px;}
.trial-catalog-list button {text-align:left;white-space:normal;padding:5px 7px;}
.trial-catalog-list strong {font-weight:500;}
.trial-catalog-list small {font-size:10px;font-weight:400;color:var(--control-text);}
</style>
