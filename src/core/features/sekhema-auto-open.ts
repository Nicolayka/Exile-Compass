export function isSekhemaArea(id: string | undefined): boolean {
  return !!id && /^(?:g2_13(?:_|$)|sanctum)/i.test(id);
}
const titles=new Set(['испытаниесилы','испытаниеволи','испытаниехитрости','испытаниевремени','testofstrength','testofwill','testofcunning','testoftime']);
export function isSekhemaMapText(lines: readonly string[]): boolean {
  return lines.some(line=>titles.has(line.toLowerCase().replace(/[^\p{L}]/gu,'')));
}
/** Fail closed; two positive readings avoid drawing over an unrelated screen. */
export class SekhemaMapVisibility {
  private positiveAt: number | undefined;
  visible = false;
  sample(value: boolean | null, now: number): boolean {
    if (value !== true) { this.positiveAt = undefined; this.visible = false; }
    else if (this.positiveAt !== undefined && now - this.positiveAt >= 500 && now - this.positiveAt <= 6000) this.visible = true;
    else if (!this.visible) this.positiveAt = now;
    return this.visible;
  }
}
/** One notification per continuous Sekhema visit, not per map reopening. */
export class SekhemaAutoOpen {
  private pid: number | undefined;
  private opened=false;
  private firstPositive: number | undefined;
  private area: string | undefined;
  epoch=0;
  update(enabled:boolean,area:string|undefined,pid:number|undefined):boolean {
    const active=enabled&&isSekhemaArea(area)?pid:undefined;
    if(active!==this.pid){this.pid=active;this.opened=false;this.firstPositive=undefined;this.epoch++;}
    const nextArea=active!==undefined?area?.toLowerCase():undefined;
    if(nextArea!==this.area){
      if(nextArea==='g2_13'&&this.area!==undefined)this.opened=false;
      this.area=nextArea;this.firstPositive=undefined;this.epoch++;
    }
    return active!==undefined&&!this.opened;
  }
  sample(visible:boolean|null,now:number):boolean {
    if(this.pid===undefined||this.opened)return false;
    if(visible!==true){this.firstPositive=undefined;return false;}
    if(this.firstPositive!==undefined&&now-this.firstPositive>=500&&now-this.firstPositive<=6000){this.opened=true;this.firstPositive=undefined;return true;}
    this.firstPositive=now;return false;
  }
}
