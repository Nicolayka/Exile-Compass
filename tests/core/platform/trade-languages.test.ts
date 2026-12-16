import {expect,it} from 'vitest';
import {parseTradeRequest,parseSentWhisper,parseReceivedWhisper} from '../../../src/core/platform/client-log/trade-line';
import {offerReplyLanguage,sellerReplyLanguage} from '../../../src/core/features/offers/reply-language';
import {tradeReply} from '../../../src/core/features/offers/actions';
import {normalizeTradeLanguage,type TradeLanguage} from '../../../src/core/platform/client-log/trade-languages';
const cases:[TradeLanguage,string][]=[
 ['en','Hi, I would like to buy your Iron Ring listed for 2 divine in Test (stash tab "Sale"; position: left 9, top 5)'],
 ['ru','Здравствуйте, хочу купить у вас Iron Ring за 2 divine в лиге Test (секция "Sale"; позиция: 9 столбец, 5 ряд)'],
 ['de',"Hi, ich möchte ' Iron Ring' zum angebotenen Preis von 2 divine in der Test-Liga kaufen (Truhenfach \"Sale\"; Position: 9 von links, 5 von oben)"],
 ['fr',"Bonjour, je souhaiterais t'acheter Iron Ring pour 2 divine dans la ligue Test (onglet de réserve \"Sale\" ; 9e en partant de la gauche, 5e en partant du haut)"],
 ['es','Hola, quisiera comprar tu Iron Ring listado por 2 divine en Test (pestaña de alijo "Sale"; posición: izquierda 9, arriba 5)'],
 ['pt','Olá, eu gostaria de comprar seu Iron Ring listado por 2 divine na Test (aba do baú: "Sale"; posição: esquerda 9, topo 5)'],
 ['ja','こんにちは、Test リーグで 2 divine で売っている、あなたの Iron Ring を購入したいです (スタッシュタブ "Sale"; 位置: 左から 9, 上から 5)'],
 ['ko','안녕하세요, 2 divine(으)로 올려놓은 Test 리그의 Iron Ring(을)를 구매하고 싶습니다 (보관함 탭 "Sale", 위치: 왼쪽 9, 상단 5)'],
 ['ko','안녕하세요, Test(보관함 탭 "Sale", 위치: 왼쪽 9, 상단 5)에 2 divine(으)로 올려놓은 Iron Ring(을)를 구매하고 싶습니다'],
 ['th','สวัสดี เราต้องการซื้อ Iron Ring ที่คุณตั้งขายไว้ในราคา 2 divine ในลีก Test (แท็บ "Sale" ตำแหน่ง: ซ้าย 9, บน 5)'],
 ['zh-TW','你好，我想購買 Iron Ring 標價 2 divine 在 Test (倉庫頁 "Sale"; 位置: 左 9, 上 5)'],
 ['zh-CN','你好，我想购买 Iron Ring 标价 2 divine 在 Test (仓库页 "Sale"; 位置: 左 9, 上 5)'],
];
it('keeps unpriced Russian market requests with exact item and stash coordinates',()=>{
 const text='Здравствуйте, хочу купить у вас Властный Сапфир взаимодействия в лиге Conquerors of Wraeclast (секция "Самоцветы"; позиция: 24 столбец, 2 ряд)';
 expect(parseTradeRequest('2026/12/17 01:07:38 52671140 3ef23181 [INFO Client 36192] @От кого Buyer: '+text)).toMatchObject({buyer:'Buyer',item:'Властный Сапфир взаимодействия',priceUnspecified:true,league:'Conquerors of Wraeclast',section:'Самоцветы',column:24,row:2,requestLanguage:'ru'});
 expect(parseSentWhisper('@Кому Seller: '+text)).toMatchObject({recipient:'Seller',text,priceUnspecified:true});
 expect(parseTradeRequest('@От кого Buyer: '+text.replace('24 столбец','0 столбец'))).toBeNull();
 expect(parseReceivedWhisper('@От кого Buyer: Здравствуйте, хочу купить у вас Кольцо в лиге Test')).toBeNull();
 expect(parseReceivedWhisper('@От кого Buyer: o 2 c')).toBeNull();
});
it.each([
 ['Цена предмета','5 exalted','Самоцветы'],
 ['Общая договорная цена','2 divine','Договорная цена'],
 ['Общая цена на выкуп','3 chaos','На выкуп'],
 ['Индивидуальная цена поверх цены вкладки','1,5 divine','~price 10 divine'],
])('uses the whispered amount for %s instead of guessing it from the tab',(_mode,price,section)=>{
 const text=`Здравствуйте, хочу купить у вас Кольцо за ${price} в лиге Test (секция "${section}"; позиция: 1 столбец, 2 ряд)`;
 const event=parseTradeRequest('@От кого Buyer: '+text)!;
 expect(event.amount).toBe(Number(price.split(' ')[0]!.replace(',','.')));expect(event.currency).toBe(price.split(' ')[1]);expect(event.priceUnspecified).toBeUndefined();
});
it('keeps unpriced English requests and does not format their price into replies',()=>{
 const text='Hi, I would like to buy your Ring in Test (stash tab "Sale"; position: left 2, top 3)';
 const event=parseTradeRequest('@From Buyer: '+text)!;expect(event).toMatchObject({item:'Ring',priceUnspecified:true,column:2,row:3});
 expect(tradeReply('Buyer',event,'thanks','en',[],'5m')).toContain('Thanks');
 expect(()=>tradeReply('Buyer',event,'thanks','en',[{id:'thanks',accelerator:'',text:{en:'Your price is {price}',ru:'Цена {price}'}}],'5m')).toThrow();
});
it.each(cases)('recognizes %s messages independently of client prefix and item language',(language,text)=>{
 const expected={item:'Iron Ring',amount:2,currency:'divine',league:'Test',section:'Sale',column:9,row:5,requestLanguage:language};
 expect(parseTradeRequest('@От кого <Guild> Buyer: '+text)).toMatchObject(expected);
 const sent=parseSentWhisper('@Кому Seller: '+text)!;expect(sent).toMatchObject({item:'Iron Ring',amount:2,currency:'divine',text,requestLanguage:language});
 expect(parseReceivedWhisper('@From Buyer: '+text)).toMatchObject({sender:'Buyer',requestLanguage:language});
 expect(sellerReplyLanguage(sent)).toBe(language);expect(offerReplyLanguage(expected)).toBe(language);
 const reply=tradeReply('Buyer',expected,'thanks',language,[],'5m');expect(reply).toMatch(/^@Buyer /u);if(language!=='en')expect(reply).not.toContain('Thanks for the trade!');
 expect(parseTradeRequest('@From Buyer: '+text+'\n/exit')).toBeNull();
});
it('recognizes the mixed-language in-game market request and preserves its full outgoing text',()=>{
 const text="Hi, ich möchte ' Неогранённый камень поддержки (уровень 3)' zum angebotenen Preis von 1 exalted in der Conquerors of Wraeclast-Liga kaufen (Truhenfach \"Prem. Verkauf\"; Position: 1 von links, 11 von oben)";
 expect(parseSentWhisper('@Кому Seller: '+text)).toMatchObject({text,item:'Неогранённый камень поддержки (уровень 3)',amount:1,currency:'exalted',requestLanguage:'de'});
 expect(parseTradeRequest('@From Buyer: '+text)).toMatchObject({column:1,row:11,section:'Prem. Verkauf'});
 expect(tradeReply('Buyer',{item:'Ring',amount:1,currency:'divine'},'thanks','de',[],'5m')).toBe('@Buyer Danke für den Handel!');
});
it('rejects ordinary messages and invalid prices or coordinates',()=>{
 expect(parseSentWhisper('@Кому Seller: Hi, ich bin im Kampf')).toBeNull();
 for(const [,text] of cases){expect(parseTradeRequest('@From Buyer: '+text.replace('2 divine','0 divine'))).toBeNull();}
 expect(parseTradeRequest('@From Buyer: '+cases[0]![1].replace('left 9','left 0'))).toBeNull();
});

it('normalizes seller language hints independently of the app language',()=>{
 for(const [input,expected] of [['de_DE','de'],['pt-BR','pt'],['ko-KR','ko'],['zh-Hant','zh-TW'],['zh_Hans','zh-CN'],['en-US','en']])expect(normalizeTradeLanguage(input)).toBe(expected);
 expect(normalizeTradeLanguage('unknown')).toBeUndefined();
});
it('retains a priced German request without stash coordinates',()=>{
 const text="Hi, ich möchte ' Iron Ring' zum angebotenen Preis von 2 divine in der Test-Liga kaufen";
 expect(parseSentWhisper('@An Seller: '+text)).toMatchObject({item:'Iron Ring',requestLanguage:'de',text});
 expect(parseTradeRequest('@Von Buyer: '+text)).toBeNull();
});
