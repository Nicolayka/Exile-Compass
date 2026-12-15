<script setup lang="ts">
import {unidentifiedTiers} from '../core/features/filter-unidentified-tier';
defineProps<{modelValue:number|null|undefined;t:(key:string)=>string}>();
const emit=defineEmits<{'update:modelValue':[value:number|null]}>();
</script>
<template><label class="filter-tier-picker">{{t('filter.unidentifiedTier')}}<select :value="modelValue??''" @change="emit('update:modelValue',($event.target as HTMLSelectElement).value===''?null:Number(($event.target as HTMLSelectElement).value))"><option value="">{{t('filter.any')}}</option><option v-for="tier in unidentifiedTiers" :key="tier" :value="tier">{{tier}}</option></select><small class="muted">{{t('filter.unidentifiedTierHelp')}}</small></label></template>
<style scoped>.filter-tier-picker{display:grid;gap:3px;min-width:0}.filter-tier-picker small{font-size:11px;line-height:1.3}.filter-tier-picker select{min-width:0;width:100%}</style>
