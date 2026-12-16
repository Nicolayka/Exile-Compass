export const tradeLanguages = ['en','ru','de','fr','es','pt','ko','ja','th','zh-TW','zh-CN'] as const;
export type TradeLanguage = typeof tradeLanguages[number];
export const incomingWhisperPrefixes = 'От кого|From|Von|De|수신|來自|来自|จาก|受信';
export const outgoingWhisperPrefixes = 'Кому|To|An|À|A|Para|발신|傳送給|传送给|發送至|发送至|ถึง|送信先|送信';
type Pattern={language:TradeLanguage;head:RegExp;location:RegExp};
// Protocol templates are matched independently of item-name and client UI languages.
const amount='(?<amount>\\d+(?:[.,]\\d+)?)',currency='(?<currency>.+?)',item='(?<item>.+?)',league='(?<league>.+?)';
const tail='(?:\\s*\\((?<location>[^\\r\\n]*)\\))?$';
const make=(language:TradeLanguage,head:string,location:RegExp):Pattern=>({language,head:new RegExp(head+tail,'iu'),location});
const patterns:Pattern[]=[
 make('en',`^(?:Hi|Hello),?\\s+I would like to buy your\\s+${item}\\s+listed for\\s+${amount}\\s+${currency}\\s+in\\s+${league}`,/^stash tab\s+["“”](?<section>.+?)["“”]\s*;\s*position:\s*left\s+(?<column>\d+),\s*top\s+(?<row>\d+)$/iu),
 make('ru',`^.*?купить у вас\\s+${item}\\s+за\\s+${amount}\\s+${currency}\\s+в лиге\\s+${league}`,/^секция\s+["“”«»](?<section>.+?)["“”«»]\s*;\s*позиция:\s*(?<column>\d+)\s+столбец,\s*(?<row>\d+)\s+ряд$/iu),
 make('de',`^Hi,?\\s+ich möchte\\s+['’]?\\s*${item}['’]?\\s+zum angebotenen Preis von\\s+${amount}\\s+${currency}\\s+in der\\s+${league}-Liga kaufen`,/^Truhenfach\s+["“”](?<section>.+?)["“”]\s*;\s*Position:\s*(?<column>\d+)\s+von links,\s*(?<row>\d+)\s+von oben$/iu),
 make('fr',`^Bonjour,?\\s+je souhaiterais t['’]acheter\\s+${item}\\s+pour\\s+${amount}\\s+${currency}\\s+dans la ligue\\s+${league}`,/^onglet de réserve\s+["“”](?<section>.+?)["“”]\s*;\s*(?<column>\d+)(?:e|er)?\s+en partant de la gauche,\s*(?<row>\d+)(?:e|er)?\s+en partant du haut$/iu),
 make('es',`^Hola,?\\s+quisiera comprar tu\\s+${item}\\s+listado por\\s+${amount}\\s+${currency}\\s+en\\s+${league}`,/^pestaña de alijo\s+["“”](?<section>.+?)["“”]\s*;\s*posición:\s*izquierda\s+(?<column>\d+),\s*arriba\s+(?<row>\d+)$/iu),
 make('pt',`^Olá,?\\s+eu gostaria de comprar seu\\s+${item}\\s+listado por\\s+${amount}\\s+${currency}\\s+na\\s+${league}`,/^aba do baú:\s*["“”](?<section>.+?)["“”]\s*;\s*posição:\s*esquerda\s+(?<column>\d+),\s*topo\s+(?<row>\d+)$/iu),
 make('ja',`^こんにちは[、,]\\s*${league}\\s+リーグで\\s+${amount}\\s+${currency}\\s+で売っている[、,]あなたの\\s+${item}\\s+を購入したいです`,/^スタッシュタブ\s+["“”](?<section>.+?)["“”]\s*;\s*位置:\s*左から\s*(?<column>\d+),\s*上から\s*(?<row>\d+)$/u),
 make('ko',`^안녕하세요,?\\s+${amount}\\s+${currency}\\(으\\)로 올려놓은\\s+${league}\\s+리그의\\s+${item}\\(을\\)를 구매하고 싶습니다`,/^보관함 탭\s+["“”](?<section>.+?)["“”]\s*[,;]\s*위치:\s*왼쪽\s*(?<column>\d+),\s*상단\s*(?<row>\d+)$/u),
 make('th',`^สวัสดี\\s+เราต้องการซื้อ\\s+${item}\\s+ที่คุณตั้งขายไว้ในราคา\\s+${amount}\\s+${currency}\\s+ในลีก\\s+${league}`,/^แท็บ\s+["“”](?<section>.+?)["“”]\s*[;]?\s*ตำแหน่ง:\s*ซ้าย\s*(?<column>\d+),\s*บน\s*(?<row>\d+)$/u),
 make('zh-TW',`^你好[，,]我想購買\\s+${item}\\s+標價\\s+${amount}\\s+${currency}\\s+在\\s+${league}`,/^倉庫頁\s+["“”](?<section>.+?)["“”]\s*;\s*位置:\s*左\s*(?<column>\d+),\s*上\s*(?<row>\d+)$/u),
 make('zh-CN',`^你好[，,]我想购买\\s+${item}\\s+标价\\s+${amount}\\s+${currency}\\s+在\\s+${league}`,/^仓库页\s+["“”](?<section>.+?)["“”]\s*;\s*位置:\s*左\s*(?<column>\d+),\s*上\s*(?<row>\d+)$/u),
];
patterns.unshift({language:'ko',head:new RegExp(`^안녕하세요,?\\s+${league}\\s*\\((?<location>보관함 탭.+?)\\)에\\s*${amount}\\s+${currency}\\(으\\)로 올려놓은\\s+${item}\\(을\\)를 구매하고 싶습니다$`,'u'),location:/^보관함 탭\s+"(?<section>.+?)"\s*[,;]\s*위치:\s*왼쪽\s*(?<column>\d+),\s*상단\s*(?<row>\d+)$/u});
// Official whispers also omit the price when the item has no listing price.
// Keep the full location mandatory later, so ordinary chat is not promoted to trade.
patterns.push(
 make('ru',`^(?:Здравствуйте|Привет)[,!]?\\s*хочу купить у вас\\s+${item}\\s+в лиге\\s+${league}`,patterns.find(p=>p.language==='ru')!.location),
 make('en',`^(?:Hi|Hello),?\\s+I would like to buy your\\s+${item}\\s+in\\s+${league}`,patterns.find(p=>p.language==='en')!.location),
);
export function localizedTrade(text:string) {
 for(const pattern of patterns){
  const match=pattern.head.exec(text),g=match?.groups;if(!g)continue;
  const location=g.location?pattern.location.exec(g.location)?.groups:undefined;
  return {item:g.item!.trim().replace(/^['’]\s*|['’]$/gu,''),amount:g.amount??'',currency:g.currency?.trim()??'',league:g.league!.trim(),language:pattern.language,location};
 }
 return null;
}

export function normalizeTradeLanguage(raw:unknown):TradeLanguage|undefined {
 if(typeof raw!=='string')return undefined;
 const value=raw.toLowerCase().replace(/_/g,'-');
 if(value==='zh'||value==='zh-cn'||value==='zh-hans')return 'zh-CN';
 if(value==='zh-tw'||value==='zh-hant')return 'zh-TW';
 return tradeLanguages.find(language=>!language.startsWith('zh')&&(value===language||value.startsWith(language+'-')));
}
