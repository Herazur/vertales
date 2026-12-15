// Sadece mutabakat taslağı. Ödeme, banka, jeton cüzdanı veya zamanlayıcı bağlantısı yoktur.
// Kesintiler ve doğrulanmış okuma kayıtları sunucu tarafındaki mutabakattan gelmelidir.
export const TASLAK_ORANLAR = Object.freeze({ jeton:70, premium:60, gun:30 });

function netKurus({ brut, vergi, komisyon, iade }) {
  if (![brut,vergi,komisyon,iade].every(v=>Number.isSafeInteger(v) && v>=0 && v<=1e11))
    throw new TypeError("Kesintileri kuruş cinsinden belirt.");
  return Math.max(0,brut-vergi-komisyon-iade);
}

function satir(g, seri, net, sahip, uretici) {
  return { kaynak:g.kaynak,olay:g.olay,donem:g.donem,seri,uretici:uretici??null,net,sahip,vertales:net-sahip,
    incelemeSonu:g.zaman+TASLAK_ORANLAR.gun*86400000 };
}

export function gelirTaslagi(g) {
  if (!g.olay || !g.donem || !Number.isSafeInteger(g.zaman) || !g.okur || g.dogrulandi!==true) return [];
  const net=netKurus(g);
  if (g.kaynak==="jeton") {
    // Karma satışta yalnızca satın alınmış kısma isabet eden net tutar değerlidir.
    if (!g.seri || g.okur===g.sahip || ![5,10,15,20,30].includes(g.fiyat) ||
        !Number.isInteger(g.ucretli) || g.ucretli<1 || g.ucretli>g.fiyat) return [];
    const uygun=Math.floor(net*g.ucretli/g.fiyat);
    return [satir(g,g.seri,uygun,g.sahip?Math.floor(uygun*TASLAK_ORANLAR.jeton/100):0,g.sahip)];
  }
  if (g.kaynak!=="premium") return [];
  // Her fatura yalnızca kendi abonesi ve dönemi içinde bölüştürülür.
  // Ham görüntülemeler geçersizdir. Tekil, doğrulanmış bölüm okumalarını say.
  const gorulen=new Set(), seriler=new Map();
  for (const r of g.okumalar || []) {
    if (r.okur!==g.okur || r.donem!==g.donem || r.gecerli!==true || r.sahip===g.okur ||
        !r.bolum || !r.seri || gorulen.has(r.bolum)) continue;
    gorulen.add(r.bolum);
    const s=seriler.get(r.seri)||{adet:0,sahip:r.sahip};
    s.adet++;
    seriler.set(r.seri,s);
  }
  // Kuruş farklarını deterministik olarak dağıt. Vertales eserinin içerik payı platformda kalır.
  const havuz=Math.floor(net*TASLAK_ORANLAR.premium/100);
  let toplam=0;
  const parca=(t,n)=>Number(BigInt(t)*BigInt(n)/BigInt(gorulen.size));
  return [...seriler].sort(([a],[b])=>a-b).map(([seri,s])=>{
    const once=toplam;
    toplam+=s.adet;
    const icerik=parca(havuz,toplam)-parca(havuz,once);
    const platform=parca(net-havuz,toplam)-parca(net-havuz,once);
    return satir(g,seri,icerik+platform,s.sahip?icerik:0,s.sahip);
  });
}

// Tekrarlanan bildirimler ve iade mutabakatı aynı olayı yeniden hesaplar.
// Bu işlev hiçbir genel uçtan çağrılamaz. Sadece taslak tabloya yazar.
export async function taslakKaydet(db,g) {
  if (g.dogrulandi!==true || !g.olay || !["premium","jeton"].includes(g.kaynak)) return;
  const satirlar=gelirTaslagi(g);
  await db.batch([
    db.prepare("DELETE FROM creator_gelir_taslak WHERE kaynak=? AND olay=?").bind(g.kaynak,g.olay),
    db.prepare(`INSERT INTO creator_gelir_taslak(kaynak,olay,seri,uretici,donem,net_kurus,sahip_kurus,vertales_kurus,inceleme_sonu)
      SELECT j.value->>'$.kaynak',j.value->>'$.olay',j.value->>'$.seri',j.value->>'$.uretici',j.value->>'$.donem',
        j.value->>'$.net',j.value->>'$.sahip',j.value->>'$.vertales',j.value->>'$.incelemeSonu'
      FROM json_each(?) j`).bind(JSON.stringify(satirlar))
  ]);
}
