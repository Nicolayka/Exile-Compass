import license from '../../../LICENSE?raw';
export const exileCompassRepository='https://github.com/Nicolayka/Exile-Compass';
const notice=['Exile Compass export notice v1',exileCompassRepository,'License for Exile Compass generated additions; third-party filters retain their own licenses.','',license.trim(),'Exile Compass export notice end'].join('\n').split(/\r?\n/u).map(line=>'# '+line).join('\n')+'\n\n';
export function stripFilterExportNotice(text:string):string{const bom=text.startsWith('\uFEFF')?'\uFEFF':'';const body=text.slice(bom.length);const prefix=body.startsWith(notice)?notice:body.startsWith(notice.replace(/\n/gu,'\r\n'))?notice.replace(/\n/gu,'\r\n'):null;return bom+(prefix?body.slice(prefix.length):body);}
export function licensedFilterExport(text:string):string{const clean=stripFilterExportNotice(text),bom=clean.startsWith('\uFEFF')?'\uFEFF':'';return bom+notice+clean.slice(bom.length);}
