# Akış — Ajans çalışma alanı

15 kişilik ajans için Next.js, TypeScript ve Supabase tabanlı ilk sürüm.

## Bu sürümde

- Grafik İşlemleri, Teknik İşlemler ve Diğer Talepler.
- Talep açma, sorumlu atama, öncelik ve teslim tarihi.
- Trello tarzı pano: kartlar sütunlar (Bekliyor, Yapılıyor, Tamamlandı, Sorun Var) arasında sürüklenir; liste görünümü, arama ve öncelik filtresi.
- İşlerim (bana atananlar) ve Açtıklarım (benim açtıklarım) görünümleri.
- Tamamlanan işler arşivlenir; talep sahibi talebi iptal edebilir. Arşiv silinmez, raporlarda yer alır.
- Yorum, çözüm açıklaması, teslim dosyaları ve açıklamalı revize.
- Dört renkli durum ve ilerleme yüzdesi; revize sayacı ve önceki dosyaların korunması.
- Tarih aralığıyla rapor ve ilerleme bilgisi içeren CSV dışa aktarımı.
- Süper admin tarafından şifreyle çalışan ekleme, şifre değiştirme, erişim kapatma/açma ve yalnızca süper admine açık denetim kayıtları.
- Veritabanında rol kontrolleri, özel dosya deposu, kısa süreli indirme bağlantıları.

## Yerel ön izleme

Node.js 22 veya üzeri ve npm kullanın. Proje klasöründe:

```sh
npm install
```

`.env.example` dosyasını `.env.local` adıyla kopyalayın. Yalnızca deneme için:

```dotenv
NEXT_PUBLIC_DEMO_MODE=true
```

```sh
npm run dev
```

Tarayıcıda `http://127.0.0.1:3000` adresini açın ve **Örnek çalışma alanını keşfet** düğmesine basın.

Deneme modunda gerçek hesap açılmaz, e-posta gönderilmez. Kayıtlar localStorage, dosyalar IndexedDB içinde yalnızca kullanılan tarayıcıda tutulur. Oturumu kapatmak verileri silmez. Deneme kullanıcısı menüsü rol senaryolarını göstermek içindir ve güvenlik sınırı değildir. Deneme modu üretim derlemesinde kapalıdır; bu alana gerçek müşteri verisi girmeyin.


## Gerçek ekip kullanımını açma

Giriş e-posta ve şifreyle yapılır. E-posta gönderilmez; iki aşamalı doğrulama yoktur. Çalışan hesaplarını süper admin uygulamadan açar ve şifreyi çalışana kendisi iletir.

1. Hesapları ajansın sahip olduğu e-posta adresiyle açın. Bir Supabase projesi oluşturun; uygulama, veritabanı ve dosya depolama için uygun bölgeyi seçin.
2. SQL Editor içinde yeni, boş projede sırasıyla `001_initial.sql`, `003_workflow.sql`, `004_department_assignees.sql`, `005_archive_and_rules.sql`, `006_drop_due_date.sql` ve `007_delete_employee.sql` dosyalarını bir kez çalıştırın. (Eski `001` sürümüyle kurulmuş bir projeyse ayrıca `002_remove_mfa_and_invite.sql` dosyasını çalıştırın.)
3. Authentication ayarlarında **Allow new users to sign up** seçeneğini kapatın. Email sağlayıcısı (şifreyle giriş) açık kalmalı.
4. Supabase **Authentication → Users → Add user** ile ilk yöneticiyi e-posta ve şifreyle oluşturun (**Auto Confirm User** işaretli). Ardından SQL Editor'da, doğru e-posta adresiyle çalıştırın:

```sql
update public.profiles
set role = 'super_admin', active = true, team = 'Yönetim'
where email = 'SIZIN_YONETICI_EPOSTANIZ';
```

5. `.env.local` içine Supabase URL'sini, anon/publishable anahtarını ve `SUPABASE_SERVICE_ROLE_KEY` sunucu değişkenini ekleyin. Bu gizli anahtar `NEXT_PUBLIC_` ile başlamamalı, tarayıcıya veya Git'e konulmamalıdır. Demo değişkenini `false` yapın.
6. Vercel'de proje kökü olarak bu klasörü seçin, aynı ortam değişkenlerini ekleyin ve Next.js olarak yayınlayın. HTTPS alan adını bağlayın.
7. Yönetici hesabıyla giriş yapın; çalışanları **Ekip → Kullanıcı ekle** üzerinden ekleyin.

Çalışanın erişimi kapatılabilir ya da çalışan kalıcı olarak silinebilir (Ekip → Kalıcı olarak sil). Kalıcı silmede giriş hesabı, ad ve e-posta silinir; açtığı talepler ve yorumları kalır, adı yerine "Silinmiş kullanıcı" yazar, üstlendiği açık işler sahipsiz kalır. İlk sürümde süper admin yetkisi uygulamadan dağıtılmaz; değişiklik yalnızca güvenilir veritabanı yöneticisi tarafından yapılır.

## Yetki modeli

| İşlem | Çalışan | Süper admin |
|---|---|---|
| İşleri, yorumları ve dosyaları görme | Evet | Evet |
| Talep açma, yorum ve referans ekleme | Evet | Evet |
| İş durumu/sorumlu güncelleme ve teslim | Kendi açtığı veya kendisine atanmış işler | Tüm işler |
| Revize isteme | Talep sahibi | Tüm işler |
| Çalışan ekleme, erişim açma/kapatma | Hayır | Evet |
| Güvenlik denetim kayıtları | Hayır | Evet |
| Çalışanı kalıcı silme (geçmiş korunur) | Hayır | Evet (süper admin hariç) |
| Tamamlanan işleri toplu silme | Hayır | `npm run temizle` |

Talep sahibi, sorumlu veya süper admin işi doğrudan tamamlayabilir. Teslim dosyaları ve çözüm açıklamaları işin içinde korunur. Revize açıklaması ve durum değişikliği tek veritabanı işlemi içinde kaydedilir. İş durumu güncellenirken önceki güncelleme zamanı kontrol edilir; eş zamanlı değişiklikte yeniden yükleme istenir.

## Güvenlik ve işletim sınırları

- Denetim ekranı talep, yorum, dosya ve uygulamadan yapılan kullanıcı yönetimi işlemlerini kapsar. Giriş/IP/başarısız giriş gibi kimlik olayları için Supabase Authentication kayıtları ayrıca izlenmelidir. Bunlar bu ekrana henüz aktarılmıyor.
- Giriş e-posta ve şifreyle yapılır; iki aşamalı doğrulama yoktur. Güçlü şifreler kullanın, şifresi sızan çalışanın şifresini **Ekip** ekranından değiştirin veya erişimini kapatın. Bulut sağlayıcı yönetici hesaplarında MFA'yı ayrıca açın.
- Veritabanı yedeği dosya içeriklerinin yedeği değildir. Her ikisi için bağımsız, erişimi kısıtlı yedek ve düzenli geri yükleme denemesi oluşturun. Bu proje şu an otomatik yedekleme kurmaz.
- Dosya başına 20 MB, izin verilen türler PDF/PNG/JPG/WebP. Dosya deposu MIME türünü ve boyutu sınırlar; tarayıcı uzantıyı da kontrol eder. Antivirüs/zararlı içerik taraması henüz yoktur.
- Uygulama verileri 500 satırlık sayfalarla alır ve 10 saniyede bir yeniler. Supabase API satır sınırı en az 500 olmalıdır. Çok büyük arşivlerde tüm veriyi almak yerine ekran bazında sorgulama ve sunucu raporları eklenmelidir.
- Kayıt saklama/silme politikası, kapasite uyarıları, hata izleme ve yedekleme bütçesi canlı kurulumda belirlenmelidir.
- Sistem raporundaki teslim süresi çalışma saati değildir; açılış ile son tamamlama arasında geçen takvim süresidir.

## Kontroller

```sh
npm run typecheck
npm test
npm run build
```

Veritabanı testleri PGlite üzerinde PostgreSQL yetki politikalarını çalıştırır; Supabase'e özgü auth/storage altyapısı için minimal test şeması kullanır. Bulut hizmetinin entegrasyon testinin yerine geçmez.

Tarayıcıda yerel örnek talep açma, sorumlu atama, teslim açıklaması, revize, dosya yükleme ve indirme akışları ayrıca kontrol edildi.


## Sade ekranlar güncellemesi

Ana sayfa kişisel bildirimleri, Teknik Destek / Grafik Tasarım / Diğer Talepler / Nasıl Yapılır kutularını ve ekip akışını gösterir. Bölümler ve talep ayrıntıları ayrı adreslerde açılır; geri/ileri ve doğrudan bağlantı desteklenir. Yeni talep formu da tam sayfadır. Kullanıcı ve şifre yönetimi mevcut yönetici pencerelerini korur.

**Mevcut kurulum:** Uygulamayı yayımlamadan önce Supabase SQL Editor üzerinden `supabase/migrations/003_workflow.sql` dosyasını bir kez uygulayın. Yeni kurulumda sırasıyla 001, 002 ve 003 dosyalarını çalıştırın. Önce veritabanının yedeğini alın. 003 geçişi mevcut işleri, dosyaları, kullanıcıları ve geçmiş kayıtlarını silmez. Mevcut e-posta/şifre girişi korunur.

Dört görünür durum: Bekliyor (sarı), Yapılıyor (mavi), Tamamlandı (yeşil), Sorun Var (kırmızı). Önceki durumlar ve loglar veritabanında korunur: Yeni/Atandı → Bekliyor, İşlemde/Onay Bekliyor → Yapılıyor, Bilgi Bekliyor/Revize İstendi/İptal → Sorun Var. Önceden iptal edilmiş işlerin açıklamasında bu durum belirtilir. Tamamlanan işler %100, bekleyen işler %0; devam eden işler %5–95 ilerler. Sorun belirtirken açıklama zorunludur ve mevcut ilerleme korunur.

Bu sürümde talep sahibi, sorumlu veya süper admin işi doğrudan tamamlayabilir; ayrı bir onay durumu yoktur. Dosya teslimi, teslim açıklaması ve talep sahibinin gerekçeli revize istemesi korunur. CSV raporu dört görünür durumu ve ilerleme yüzdesini içerir.

Yorumlarda alıcı seçilebilir; Yanıtla düğmesi alıcıyı yorumun yazarına bağlar. Yanıtın aynı işe ait olması sunucuda doğrulanır. Yorum yazılınca talebi açan, sorumlular ve seçilen kişi bildirim alır (`supabase/migrations/021_notify_comments.sql`); kişi kendisine bildirim göndermez. Bildirimler yalnızca alıcı tarafından okunabilir; diğer çalışanlar ve süper admin başkasının bildirim kutusunu okuyamaz. Bildirim metni ve alıcısı çalışan tarafından değiştirilemez. Akış sekmesi açıkken yeni bildirimde masaüstü bildirimi, uyarı sesi ve sekme uyarısı gelir; kapalı sekmeye push veya e-posta bildirimi gönderilmez. Bildirim ekranında en son 500 bildirim gösterilir.

Nasıl Yapılır bölümünde çalışanlar metin tabanlı adım adım rehber yayımlayabilir. Rehberler ortak okunur ve yayımlama denetim kaydına eklenir. Örnek çalışma alanının eski kayıtları korunur; yeni bildirimler ve rehberler yalnızca aynı tarayıcıda saklanır. Gerçek ortak kullanım için Supabase bağlantısı gerekir.

Kontroller: `npm test`, `npm run typecheck`, `npm run build`.


Arşiv/iptal ve güncel atama kuralları için 004 sonrasında `supabase/migrations/005_archive_and_rules.sql` dosyasını çalıştırın. Bir bölümde işaretli sorumlu yoksa o bölümün işleri her aktif çalışana atanabilir; revize yalnızca üzerinde çalışılan veya tamamlanan işe istenebilir.

Bölüm sorumluluklarını etkinleştirmek için mevcut Supabase veritabanında 003 sonrasında
`supabase/migrations/004_department_assignees.sql` dosyasını çalıştırın.
Süper admin, Ekip ekranından aktif kullanıcılara Yazılım Destek ve Grafik Tasarım
sorumluluğu verebilir. İlk kurulumda teknik sorumlular Harun ve Yaser adlı mevcut
hesaplardan, grafik sorumluları Grafik Tasarım ekibinden seçilir. Kullanıcı kaldırma
hesabın erişimini kapatır. Auth ayarlarında herkese açık kullanıcı kaydını kapalı tutun.
