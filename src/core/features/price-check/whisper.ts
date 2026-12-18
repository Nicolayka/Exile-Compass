export type WhisperResult = { ok: boolean; code: 'sent' | 'invalid' | 'focus-lost' | 'busy' | 'error' };
const playerCommands = {
  locate: { en: '/whois', ru: '/инфо' },
  visit: { en: '/hideout', ru: '/убежище' },
  trade: { en: '/tradewith', ru: '/торговать' },
  invite: { en: '/invite', ru: '/пригласить' },
  ignore: { en: '/ignore', ru: '/игнор' },
} as const;
export type TradePlayerAction = keyof typeof playerCommands;
export type TradeChatAction = TradePlayerAction | 'repeat' | 'thanks' | 'wait' | 'no' | 'leave';
export type WhisperPort = {
  target: () => string | null;
  released: () => boolean;
  wait: (ms: number) => Promise<void>;
  stageClipboard: (text: string) => Promise<() => Promise<void>>;
  tap: (key: 'enter' | 'select-all' | 'paste') => void;
};
/** Only a single trade whisper is accepted, never commands or multiple chat lines. */
export function validTradeWhisper(text: unknown): text is string {
  return typeof text === 'string' && text.length <= 2048 && /^@[^\s]+\s+\S/u.test(text) && !/[\r\n\x00-\x1f\x7f]/u.test(text);
}
export class WhisperSender {
  private busy = false;
  constructor(private readonly port: WhisperPort) {}
  async send(text: string): Promise<WhisperResult> {
    if (!validTradeWhisper(text)) return { ok: false, code: 'invalid' };
    return this.sendChat(text);
  }
  async sendTradeReply(text:string):Promise<WhisperResult>{
    if(!validTradeWhisper(text)&&!/^\/(?:invite|tradewith|kick) [\p{L}\p{N}_-]{1,120}$/u.test(text))return{ok:false,code:'invalid'};
    return this.sendChat(text);
  }
  async playerAction(action: TradePlayerAction, character: string, language: 'ru' | 'en'): Promise<WhisperResult> {
    if (!Object.hasOwn(playerCommands, action) || !/^[\p{L}\p{N}_-]{1,120}$/u.test(character)) {
      return { ok: false, code: 'invalid' };
    }
    return this.sendChat(`${playerCommands[action][language]} ${character}`);
  }
  async leaveParty(language: 'ru' | 'en'): Promise<WhisperResult> {
    return this.sendChat(language === 'ru' ? '/покинуть' : '/leave');
  }
  private async sendChat(text: string): Promise<WhisperResult> {
    if (this.busy) return { ok: false, code: 'busy' };
    this.busy = true;
    let restore: (() => Promise<void>) | undefined;
    try {
      const target = this.port.target();
      if (!target) return { ok: false, code: 'focus-lost' };
      for (let attempt = 0; attempt < 20 && !this.port.released(); attempt++) await this.port.wait(25);
      if (!this.port.released() || this.port.target() !== target) return { ok: false, code: 'focus-lost' };
      restore = await this.port.stageClipboard(text);
      for (const key of ['enter', 'select-all', 'paste', 'enter'] as const) {
        if (this.port.target() !== target || !this.port.released()) return { ok: false, code: 'focus-lost' };
        this.port.tap(key);
        await this.port.wait(key === 'paste' ? 100 : 50);
      }
      return { ok: true, code: 'sent' };
    } catch { return { ok: false, code: 'error' }; }
    finally { try { await restore?.(); } catch { /* Clipboard restoration must not mask send result. */ } finally { this.busy = false; } }
  }
}
