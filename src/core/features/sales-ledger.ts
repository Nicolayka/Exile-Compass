import type {Offer} from './offers/book';
import type {CompanionState} from './companion';
export function addConfirmedSale(s:CompanionState,offer:Pick<Offer,'buyer'|'item'|'league'|'receivedAt'|'amount'|'currency'|'priceUnspecified'>,id:string,at:number,category:string,price?:{amount:number;currency:string}):boolean{
 if(offer.priceUnspecified&&!price)throw Error('Sale price required');
 const key=JSON.stringify([offer.buyer,offer.item,offer.league,offer.receivedAt]);if(s.sales.some(sale=>sale.key===key))return false;
 const amount=price?.amount??offer.amount,currency=price?.currency??offer.currency;
 if(!Number.isFinite(amount)||amount<0||amount>1e12||!currency)throw Error('Invalid sale');
 s.sales.unshift({id,key,item:offer.item,buyer:offer.buyer,league:offer.league,amount,currency,at,waitMs:Math.max(0,at-offer.receivedAt),category});s.sales=s.sales.slice(0,2000);return true;
}
