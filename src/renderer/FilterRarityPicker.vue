<script setup lang="ts">
import { filterRarities, type FilterRarity } from '../core/features/filter-rarity';
const props=defineProps<{modelValue:FilterRarity[];t:(key:string)=>string}>();
const emit=defineEmits<{'update:modelValue':[value:FilterRarity[]]}>();
function toggle(rarity:FilterRarity){emit('update:modelValue',props.modelValue.includes(rarity)?props.modelValue.filter(r=>r!==rarity):filterRarities.filter(r=>r===rarity||props.modelValue.includes(r)));}
</script>
<template><div class="filter-rarity-picker" role="group" :aria-label="t('filter.rarity')"><button type="button" :aria-pressed="!modelValue.length" :class="{active:!modelValue.length}" @click="emit('update:modelValue',[])">{{t('filter.any')}}</button><button v-for="rarity in filterRarities" :key="rarity" type="button" :data-rarity="rarity" :aria-pressed="modelValue.includes(rarity)" :class="{active:modelValue.includes(rarity)}" @click="toggle(rarity)">{{t('filter.rarity.'+rarity)}}</button></div></template>
<style scoped>.filter-rarity-picker{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}.filter-rarity-picker button{font-size:12px;padding:3px 7px;min-height:24px}</style>
