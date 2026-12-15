export const minimapColors=['Red','Green','Blue','Brown','White','Yellow','Cyan','Grey','Orange','Pink','Purple'] as const;
export const minimapShapes=['Circle','Diamond','Hexagon','Square','Star','Triangle','Cross','Moon','Raindrop','Kite','Pentagon','UpsideDownHouse'] as const;
export type MinimapIcon={size:0|1|2;color:typeof minimapColors[number];shape:typeof minimapShapes[number]};
export type MinimapSetting=MinimapIcon|false|null;
export const defaultMinimapIcon=():MinimapIcon=>({size:1,color:'Yellow',shape:'Star'});
export function validMinimapIcon(value:unknown):boolean{
 if(value===undefined||value===null||value===false)return true;
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const icon=value as MinimapIcon;
 return Object.keys(icon).every(key=>['size','color','shape'].includes(key))&&[0,1,2].includes(icon.size)&&minimapColors.includes(icon.color)&&minimapShapes.includes(icon.shape);
}
export function minimapIconCommand(value:MinimapSetting|undefined):string{
 if(!validMinimapIcon(value))throw Error('Invalid minimap icon');
 return value===false?'MinimapIcon -1':value?'MinimapIcon '+value.size+' '+value.color+' '+value.shape:'';
}
export function parseMinimapIcon(command:string):MinimapIcon|false|undefined{
 if(/^MinimapIcon\s+-1(?:\s+\w+\s+\w+)?$/u.test(command))return false;
 const match=/^MinimapIcon\s+([012])\s+(\w+)\s+(\w+)$/u.exec(command);
 if(!match)return undefined;
 const icon={size:Number(match[1]),color:match[2],shape:match[3]} as MinimapIcon;return validMinimapIcon(icon)?icon:undefined;
}
// Schematic geometry for the editor preview, not extracted game artwork.
export const minimapShapePaths:Record<MinimapIcon['shape'],string>={
 Circle:'M16 3a13 13 0 1 0 0 26a13 13 0 1 0 0-26',Diamond:'M16 2L30 16L16 30L2 16Z',Hexagon:'M9 3H23L30 16L23 29H9L2 16Z',Square:'M4 4H28V28H4Z',Star:'M16 2L20 11L30 12L23 19L25 30L16 25L7 30L9 19L2 12L12 11Z',Triangle:'M16 3L30 28H2Z',Cross:'M11 3H21V11H29V21H21V29H11V21H3V11H11Z',Moon:'M24 3A14 14 0 1 0 24 29A16 16 0 0 1 24 3Z',Raindrop:'M16 2C14 9 4 15 4 21A12 10 0 0 0 28 21C28 15 18 9 16 2Z',Kite:'M16 2L28 12L16 30L4 12Z',Pentagon:'M16 2L30 12L25 29H7L2 12Z',UpsideDownHouse:'M4 3H28V18L16 30L4 18Z'
};
