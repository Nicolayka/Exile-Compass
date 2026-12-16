import type {TradeLanguage} from '../../platform/client-log/trade-languages';
/** Built-in replies for trade languages; editable Russian/English templates are preserved. */
export const localizedReplies:Partial<Record<TradeLanguage,Record<string,string>>>={
 de:{thanks:'Danke für den Handel!',wait:'Bitte warte {time}, ich bin im Kampf.',no:'Nein, danke.',sold:'Bereits verkauft, danke!',fixed:'Der Preis ist fest.'},
 fr:{thanks:'Merci pour cet échange !',wait:'Attends {time}, je suis en combat.',no:'Non, merci.',sold:'Déjà vendu, merci !',fixed:'Le prix est fixe.'},
 es:{thanks:'¡Gracias por el intercambio!',wait:'Espera {time}, estoy en combate.',no:'No, gracias.',sold:'¡Ya está vendido, gracias!',fixed:'El precio es fijo.'},
 pt:{thanks:'Obrigado pela troca!',wait:'Aguarde {time}, estou em combate.',no:'Não, obrigado.',sold:'Já foi vendido, obrigado!',fixed:'O preço é fixo.'},
 ko:{thanks:'거래 감사합니다!',wait:'전투 중입니다. {time} 기다려 주세요.',no:'괜찮습니다. 감사합니다.',sold:'이미 판매되었습니다. 감사합니다!',fixed:'가격은 고정입니다.'},
 ja:{thanks:'取引ありがとうございました！',wait:'戦闘中です。{time}お待ちください。',no:'結構です。ありがとうございます。',sold:'売り切れました。ありがとうございます！',fixed:'価格は固定です。'},
 th:{thanks:'ขอบคุณสำหรับการแลกเปลี่ยน!',wait:'กรุณารอ {time} กำลังต่อสู้อยู่',no:'ไม่ ขอบคุณ',sold:'ขายแล้ว ขอบคุณ!',fixed:'ราคาคงที่'},
 'zh-TW':{thanks:'感謝交易！',wait:'我正在戰鬥，請稍等 {time}。',no:'不用了，謝謝。',sold:'已售出，謝謝！',fixed:'價格固定。'},
 'zh-CN':{thanks:'感谢交易！',wait:'我正在战斗，请稍等 {time}。',no:'不用了，谢谢。',sold:'已售出，谢谢！',fixed:'价格固定。'},
};
