// Kişinin kendisi avatar seçmediyse gösterilen varsayılan avatar.
// Backend'e bir şey yazılmaz: avatar, adın ilk sözcüğüne ve kişinin kimliğine göre her seferinde aynı çıkar.

/** Ayarlar sayfasındaki 4. avatar (erkek). Listedeki sıra avatar-store.ts içindeki avatarOptions ile aynıdır. */
const maleAvatarId = '4';
const femaleAvatarIds = ['1', '2', '3', '5', '6', '7'];
// Mevcut ekip: her kıza ayrı avatar (hash çakışıp iki kişiye aynı avatarı vermesin). Yeni gelenler hash ile atanır.
const namedFemaleAvatars: Record<string, string> = { efşan: '1', elif: '2', ikbal: '3', melike: '5', nisa: '6', rabia: '7' };
// Erkek avatarı alan kişilerin ilk adları (küçük harf, Türkçe karakterli). Hesap adları "harunates.co" gibi
// ad+soyad bitişik olabildiği için ilk sözcük bu adlarla BAŞLIYORSA eşleşir ("Yasemin" ≠ "Yaser").
const maleFirstNames = ['yaser', 'harun'];

/** "yaser.dijitaldesin", "Harun Kaya" gibi adlardan ilk sözcüğü çıkarır. */
function firstName(name: string): string {
  return name.trim().toLocaleLowerCase('tr').split(/[\s.@_-]+/)[0] ?? '';
}

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Yaser ve Harun 4. avatarı alır; diğer herkes 4. dışındaki avatarlardan birini, kimliğine göre sabit olarak alır. */
export function defaultAvatarId(user: { id: string; name: string }): string {
  const first = firstName(user.name);
  if (maleFirstNames.some(male => first.startsWith(male))) return maleAvatarId;
  const named = Object.keys(namedFemaleAvatars).find(n => first.startsWith(n));
  if (named) return namedFemaleAvatars[named];
  return femaleAvatarIds[hash(user.id || user.name) % femaleAvatarIds.length];
}
