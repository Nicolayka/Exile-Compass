export const unidentifiedTiers=[1,2,3,4,5] as const;
export const validUnidentifiedTier=(value:unknown)=>value===undefined||value===null||typeof value==='number'&&Number.isInteger(value)&&unidentifiedTiers.some(tier=>tier===value);
export function copiedUnidentifiedTier(text:string):number|null{
 const match=/^(?:Неопознано\s*\(\s*(\d+)\s*уров(?:ень|ня)\s*\)|Unidentified\s*\(\s*Tier\s+(\d+)\s*\))\s*$/imu.exec(text);
 const value=match?Number(match[1]??match[2]):null;return value!==null&&validUnidentifiedTier(value)?value:null;
}
export function unidentifiedTierConditions(tier:number|null|undefined):string[]{
 if(!validUnidentifiedTier(tier))throw Error('Invalid unidentified tier');
 return tier==null?[]:['Identified False','UnidentifiedItemTier == '+tier];
}
