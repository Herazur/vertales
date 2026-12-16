import { html } from "../html.js";
import { dikeyMi, FANTASTIK_WEBTOON_YOLU } from "./bilesenler.js";

// Kapak yenilenirse eşleşme düşer ve güncel asıl dosya gösterilir.
const seckiKapaklari = new Map([
  ["s/1/kapak-5a32cdb2fe.jpg", "/secim/kapak-5a32cdb2fe.webp"],
  ["s/7/kapak-b287b62c03.jpg", "/secim/kapak-b287b62c03.webp"],
  ["s/3/kapak-419224e75d.jpg", "/secim/kapak-419224e75d.webp"],
  ["s/2/kapak-516fae8b9e.jpg", "/secim/kapak-516fae8b9e.webp"],
  ["s/5/kapak-db7dde380a.jpg", "/secim/kapak-db7dde380a.webp"],
  ["s/6/kapak-cd331ec447.jpg", "/secim/kapak-cd331ec447.webp"],
  ["s/4/kapak-85a2b63ab4.jpg", "/secim/kapak-85a2b63ab4.webp"],
]);
export const seckiKapagi = s => seckiKapaklari.get(s.kapak);

// Editör sırası yalnızca katalogda yayında olan ve ilgili etiketi taşıyan serilere uygulanır.
const bossSlug = "son-boss-emekli-olmak-istiyor";
const npcSlug = "tanrilar-beni-npc-saniyor";
const kahramanSlug = "kahraman-her-oldugunde";
const olumSlug = "olum-bana-asik-oldu";
const gelecekSlug = "herkesin-gelecegini-gorebiliyorum-kendiminki-haric";
const kehanetSlug = "kotu-adamin-kehaneti";
const ikSlug = "cehennemin-insan-kaynaklari-muduru";

export const seckiler = [
  {
    ad: "Romantik", anahtar: "romantik", yol: "/webtoon/romantik",
    aciklama: "Türkçe romantik webtoon oku. Ölüm’ün âşık olduğu bir aktüerden bir bakışta geleceği gören birine, aşkın hikâyedeki yerini karşılaştır ve ilk bölümü seç.",
    giris: "Aşk hikâyesiyle başlamak istersen ilk iki seriye göz at. Sonrakilerde romantizme zaman döngüleri, karanlık sırlar ve ofis komedisi eşlik ediyor.",
    notlar: new Map([
      [olumSlug, ["Romantik komedi", "Bir aktüer 99 kez ölümden dönüyor. Yüzüncü seferde onu kimin kurtardığını görüyor. Peki Ölüm’ün kendisi âşık olursa işini kim yapar?"]],
      [gelecekSlug, ["Aşk ve gizem", "Üç saniye göz göze gelmek birinin geleceğini görmek için yeterli. Kafeye gelen itfaiyecinin gözlerinde ise yalnızca kar var. Onu tanımak için bu kez konuşmak gerekecek."]],
      [kahramanSlug, ["Romantik dram", "Aurel her öldüğünde bir şans daha kazanıyor. Maren ise ömründen bir yıl kaybediyor. İkisini birbirine bağlayan sırrı, bedeli ödeyen kişinin gözünden oku."]],
      [kehanetSlug, ["Karanlık fantastik", "Yalan bir kehanetle bir çocuğun hayatını değiştiren kâhin, on yıl sonra onun tutsağı oluyor. Romantizme giden yolda önce geçmişle hesaplaşmak var."]],
      [ikSlug, ["Ofis komedisi", "Romantizmin arka planda kaldığı bir iş yeri hikâyesi. İK uzmanı Selin’in yeni ofisi cehennemde ve çalışanların hepsi istifa etmek üzere."]]
    ])
  },
  {
    ad: "Fantastik", anahtar: "fantastik", yol: FANTASTIK_WEBTOON_YOLU,
    aciklama: "Türkçe fantastik webtoon oku. Son Boss ile zindan komedisini, Tanrılar Beni NPC Sanıyor ile oyun dünyasını, Kahraman Her Öldüğünde ile zaman döngüsünü keşfet.",
    giris: "Bir zindanın son odasında yenilmeyi beklemek mi, tanrıların oyununa kendi görevini yazmak mı? Zamanı geri almanın bedelini merak ediyorsan üçüncü hikâyede Maren’le tanış.",
    notlar: new Map([
      [bossSlug, ["Zindan komedisi", "Zarkhul’un emekliliği tek bir yenilgiye bağlı. 612 yıldır hiçbir kahraman onu yenemedi. Şimdi bütün umudu, elinde tava tutan bir rakipte."]],
      [npcSlug, ["Oyun sistemi", "Tanrılar için bu dünya bir oyun. Senaryodan çıkan herkes siliniyor. Kardeşini kurtarmak isteyen bir NPC, oyunun kurallarını kendi görevini yazarak zorluyor."]],
      [kahramanSlug, ["Zaman döngüsü", "Aurel her öldüğünde dünya başa sarıyor. Kahraman bunu tanrıların hediyesi sanırken hikâyesini yazan Maren’in ömrü her seferinde bir yıl kısalıyor."]],
      [kehanetSlug, ["Kehanet", "Geleceği göremeyen bir kâhin, söylediği yalanın on yıl sonra karşısına nasıl bir kötü adam çıkardığını öğreniyor."]],
      [olumSlug, ["Doğaüstü aşk", "Ölüm ihtimalini hesaplayan bir aktüer kendi hayatta kalışını açıklayamıyor. Ta ki hayatına müdahale eden varlıkla tanışana kadar."]],
      [ikSlug, ["Öteki dünya", "Cehennemin düzeni toplu istifalarla sarsılıyor. Selin’in kendi sicilini temizleyebilmesi için önce bu dünyadaki işleyişi çözmesi gerek."]]
    ])
  },
  {
    ad: "Komedi", anahtar: "komedi", yol: "/webtoon/komedi",
    aciklama: "Türkçe komedi webtoon oku. Cehennemde ofis mizahı, zindanda emeklilik telaşı, romantik komedi ve oyun parodisi arasından ilk bölümünü seç.",
    giris: "Hiç geri dönmeyen insan kaynakları uzmanından yenilmek için gün sayan patrona, burada herkesin işi biraz ters gidiyor. Mizahını nerede arıyorsun?",
    notlar: new Map([
      [ikSlug, ["Ofis hicvi", "Selin iş görüşmelerinde 3.417 kişiye “Sizi arayacağız” dedi. Şimdi cehennemde hiç çalmayacak bir telefonun başında. Derken yeni bir iş teklifi geliyor."]],
      [bossSlug, ["Zindan komedisi", "En güçlü karakter olmanın bir sakıncası var. Yenilince emekli olabileceğin bir işte 612 yıl fazla mesai yapabiliyorsun."]],
      [olumSlug, ["Romantik komedi", "İşi risk hesaplamak olan biri için dört milyarda bir ihtimalle hayatta kalmak yeterince tuhaf. Bir de bu hesabı bozan kişi Ölüm çıkıyor."]],
      [npcSlug, ["Oyun mizahı ve aksiyon", "Görev vermesi beklenen yan karakter kendine görev yazarsa ne olur? Oyuncu ile NPC rollerinin değiştiği bu hikâyede mizahın yanında aksiyon da var."]]
    ])
  }
];

export const turYolu = (tur, dikey = false) =>
  (!dikey && seckiler.find(x => x.ad === tur)?.yol) || `/kesfet?tur=${encodeURIComponent(tur)}`;

export function seckiSerileri(liste, secim) {
  const sira = new Map([...secim.notlar.keys()].map((slug, i) => [slug, i]));
  const konum = s => sira.get(s.slug) ?? sira.size;
  return liste.filter(s => !dikeyMi(s) && s.durum !== "yakinda" && s.bolum_sayisi > 0 && s.turler.includes(secim.ad))
    .sort((a, b) => konum(a) - konum(b));
}

export const dizineUygun = liste => liste.length >= 3;

export function rehberSecimi(slug) {
  switch (slug) {
    case "zaman-dongusu":
      return html`<p>Döngünün iki kişiyi nasıl bağladığını merak ediyorsan <a href="/webtoon/romantik">romantik webtoon seçkisinde</a> Maren’in hikâyesine, farklı dünya kuralları için <a href="/webtoon/fantastik">fantastik serilere</a> göz at.</p>`;
    case "isekai-nedir":
      return html`<p>Başka bir dünyaya geçmeden de oyun kurallarıyla karşılaşabilirsin. <a href="/webtoon/fantastik">Fantastik webtoon seçkisindeki</a> Tanrılar Beni NPC Sanıyor böyle bir dünyada geçiyor.</p>`;
    case "ofis-romantizmi-webtoon":
      return html`<p>İlişkiyi ön planda tutan hikâyeler için <a href="/webtoon/romantik">romantik webtoonlara</a>, iş yerinin tuhaflıkları için <a href="/webtoon/komedi">komedi serilerine</a> bak.</p>`;
    case "webtoon-onerileri":
      return html`<p>Biraz daha gülmek istersen <a href="/webtoon/komedi">komedi webtoonlarını</a>, aşk ve gizem için <a href="/webtoon/romantik">romantik serileri</a> karşılaştır.</p>`;
    default: return "";
  }
}
