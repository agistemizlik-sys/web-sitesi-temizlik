# RELAXAX — Mimari ve Devir Teslim Özeti (v2.0 Clean Architecture)

**Canlı Alan Adları:** `https://relaxax.com` · `https://acleanserwis.com` · `https://web-temizlik-sitesi.pages.dev`
**Cloudflare Pages Projesi:** `web-temizlik-sitesi` (Hesap: `1dbc17e3db14bcbc4ae044dbb704e8a2`)
**GitHub Deposu:** `https://github.com/agistemizlik-sys/web-sitesi-temizlik` (`main`)

---

## 1. Temiz Modüler Yapı

Spagetti CSS/JS, kullanılmayan 890+ legacy dosya (235 MB) ve 4 ölü bağımlılık (`three`, `gsap`, `leaflet`, `lenis`) tamamen temizlendi. Uygulama yalnızca **Vite** ve saf modern ES modülleriyle çalışır:

### Frontend (`src/`)
- [index.html](file:///c:/Users/balik/OneDrive/Masa%C3%BCst%C3%BC/web%20temizlik%20sitesi/index.html) — Semantik, erişilebilir tek sayfa düzeni (açık alabaster tema + `#hesapla` koyu canlı-video hesaplayıcı).
- `src/style.css` — 8 modüler stil dosyasının (`src/styles/tokens.css`, `base.css`, `header.css`, `hero.css`, `sections.css`, `calculator.css`, `modals.css`, `responsive.css`) temiz cascade manifesti.
- `src/main.js` — Uygulama giriş noktası, 4 dil (`TR / EN / PL / DE`) senkronizasyonu ve delegasyon.
- `src/js/data/pricing.js` — **Tek kaynak fiyatlandırma motoru** (hem frontend hem backend `/api/quote`, `/api/promo`, `/api/services`, `/api/catalog` doğrudan bu dosyayı kullanır).
- `src/js/data/cities.js` — 9 Türkiye şehri + Varşova (Kocaeli kuzey koridoru ilçeleri dahil), iletişim bilgileri, ev turu ve 48 nokta oda verileri.
- `src/js/data/translations.js` — Tam kapsamlı 4 dilli (`tr`, `en`, `pl`, `de`) sözlük.
- `src/js/modules/`:
  - `walkthrough.js` — Tıklamayla ilerleyen villa turu (scroll-jacking yok).
  - `concierge.js` — 4 adımlı Concierge konsolu, `/api/orders?code=...` canlı sipariş takibi, 48 nokta oda protokolü, öncesi/sonrası karşılaştırıcı.
  - `booking.js` + `booking-helpers.js` — Koyu canlı-video hesaplayıcı, ses düğmesi, lazy video observer, `.ics` takvim çıktısı, kupon/müsaitlik API ve Kocaeli bölge bildirimleri.
  - `auth.js` — XSS-güvenli, düz metin şifresiz müşteri hesabı modülü.
  - `ui.js` — Modallar, yasal metinler, mobil çekmece, kaydırma çizgisi ve toast bildirimleri.
  - `voice.js` — 4 dilli Sesli Asistan HUD.
- `src/js/tracking.js` — First-party UTM / `gclid` / `fbclid` dönüşüm aktarımı (`/api/conversion`).

### Backend (`functions/`)
- `functions/_middleware.js` — SEO meta/JSON-LD, kanonik `www → apex` yönlendirme, honeypot, anti-scanner ve kurumsal güvenlik başlıkları.
- `functions/api/` — `leads.js` (Kocaeli körfez `classifyZoneStatus` + korumalı `GET /api/leads`), `orders.js`, `availability.js`, `promo.js`, `quote.js`, `services.js`, `catalog.js`, `auth.js`, `contact.js`, `conversion.js`, `otp.js`, `payment.js`, `reviews.js`, `newsletter.js`, `staff.js`, `health.js`, `status.js`.

---

## 2. Geliştirme ve Derleme

```bash
npm run dev      # Yerel geliştirme sunucusu (Vite)
npm run build    # Temiz üretim derlemesi (dist/ otomatik sıfırlanır)
```

Cloudflare Pages'e yayınlamak için:
```bash
npx wrangler pages deploy dist --project-name=web-temizlik-sitesi --branch=main
```
(Doğrudan yükleme ZIP gerekiyorsa `npx wrangler pages functions build functions --outfile dist/_worker.js --output-routes-path dist/_routes.json --minify` sonrası `dist/` paketlenir.)
