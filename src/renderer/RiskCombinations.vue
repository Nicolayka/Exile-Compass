<script setup lang="ts">
import {ref} from 'vue';
import type {RiskCombination} from '../core/features/risk-combinations';
defineProps<{t:(key:string)=>string}>();
const model=defineModel<RiskCombination[]>({default:()=>[]});
const name=ref(''),terms=ref('');
function add(){const parts=terms.value.split('\n').map(s=>s.trim()).filter(Boolean);if(!name.value.trim()||parts.length<2||parts.length>6||parts.some(s=>s.length>120)||model.value.length>=30)return;model.value=[...model.value,{name:name.value.trim(),terms:parts}];name.value='';terms.value='';}
</script>
<template><details class="settings-group"><summary>{{t('riskCombo.title')}}</summary><div class="settings-group-body tool-form"><p class="tool-description">{{t('riskCombo.help')}}</p><label>{{t('riskCombo.name')}}<input v-model="name" maxlength="100"/></label><label>{{t('riskCombo.terms')}}<textarea v-model="terms" rows="3" maxlength="725"/></label><button :disabled="!name.trim()||terms.split('\n').filter(s=>s.trim()).length<2||model.length>=30" @click="add">{{t('stashSearch.add')}}</button><div v-for="(rule,index) in model" :key="index" class="combo-rule"><div><strong>{{rule.name}}</strong><small>{{rule.terms.join(' + ')}}</small></div><button :aria-label="t('history.remove')" @click="model=model.filter((_,i)=>i!==index)">×</button></div></div></details></template>
<style scoped>.combo-rule{display:flex;gap:6px;justify-content:space-between;margin-top:6px}small{display:block;color:var(--muted)}textarea{width:100%;box-sizing:border-box}</style>
