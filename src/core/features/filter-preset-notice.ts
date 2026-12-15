import {licensedNeverSinkFilter} from './neversink-notice';
import license from '../../../assets/licenses/Path-of-Filter-LICENSE.txt?raw';
import type {FilterPreset} from './filter-presets';
export const pathOfFilterRepository='https://github.com/KenSnyderCode/Path-of-Filter';
export const pathOfFilterLicense=license.trim();
const notice=['Path of Filter — third-party filter base',pathOfFilterRepository,'',pathOfFilterLicense].join('\n').split(/\r?\n/u).map(line=>'# '+line).join('\n');
export function licensedFilterPreset(preset:FilterPreset):string{if(preset.id!=='community-market')return licensedNeverSinkFilter(preset.text);return preset.text.startsWith(notice)?preset.text:notice+'\n\n'+preset.text;}
