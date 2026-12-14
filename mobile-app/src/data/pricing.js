// ============================================================================
// RELAXAX — Tek Kaynak Fiyatlandırma Motoru (Single Source of Truth)
// Frontend hesaplayıcı, hizmet kartları, mobil uygulama ve backend /api/quote ile %100 uyumlu.
// ============================================================================

export const SERVICES = {
  standart: {
    id: 'standart',
    index: '01',
    image: '/images/card_standart_bg.webp',
    video: '/videos/monalisa.mp4',
    base: { TRY: 1850, PLN: 219 },
    perRoom: { TRY: 350, PLN: 45 },
    perBath: { TRY: 250, PLN: 35 },
    extraSqmRate: { TRY: 14, PLN: 1.8 },
    baseDurationMin: 180,
    tags: {
      tr: ['HEPA-14 DAHİL', 'UZMAN EKİP', 'SİGORTALI'],
      en: ['HEPA-14 INCLUDED', 'PRO TEAM', 'INSURED'],
      pl: ['HEPA-14 W CENIE', 'EKIPA PRO', 'UBEZPIECZENIE'],
      de: ['HEPA-14 INKL.', 'PROFI-TEAM', 'VERSICHERT'],
    },
  },
  detayli: {
    id: 'detayli',
    index: '02',
    image: '/images/card_detayli_bg.webp',
    video: '/videos/astronaut.mp4',
    base: { TRY: 2450, PLN: 289 },
    perRoom: { TRY: 450, PLN: 60 },
    perBath: { TRY: 350, PLN: 45 },
    extraSqmRate: { TRY: 18, PLN: 2.3 },
    baseDurationMin: 240,
    tags: {
      tr: ['140°C BUHAR', 'DERİN ARINMA', '2 UZMAN'],
      en: ['140°C STEAM', 'DEEP HYGIENE', '2 SPECIALISTS'],
      pl: ['PARA 140°C', 'GŁĘBOKA HIGIENA', '2 EKSPERTÓW'],
      de: ['140°C DAMPF', 'TIEFENREINIGUNG', '2 EXPERTEN'],
    },
  },
  tasinma: {
    id: 'tasinma',
    index: '03',
    image: '/images/card_tasinma_bg.webp',
    video: '/videos/victorian.mp4',
    base: { TRY: 2750, PLN: 319 },
    perRoom: { TRY: 500, PLN: 65 },
    perBath: { TRY: 400, PLN: 50 },
    extraSqmRate: { TRY: 20, PLN: 2.5 },
    baseDurationMin: 270,
    tags: {
      tr: ['DOLAP İÇİ', 'ANAHTAR TESLİM', 'SIFIR TOZ'],
      en: ['INSIDE CABINETS', 'TURNKEY', 'ZERO DUST'],
      pl: ['WNĘTRZA SZAF', 'POD KLUCZ', 'ZERO KURZU'],
      de: ['SCHRANKINNEN', 'SCHLÜSSELFERTIG', 'STAUBFREI'],
    },
  },
  insaat: {
    id: 'insaat',
    index: '04',
    image: '/images/card_insaat_bg.webp',
    video: '/videos/knight.mp4',
    base: { TRY: 3350, PLN: 389 },
    perRoom: { TRY: 600, PLN: 80 },
    perBath: { TRY: 500, PLN: 65 },
    extraSqmRate: { TRY: 26, PLN: 3.2 },
    baseDurationMin: 330,
    tags: {
      tr: ['BOYA & HARÇ', 'ENDÜSTRİYEL VAKUM', 'CAM KAZIMA'],
      en: ['PAINT & GROUT', 'INDUSTRIAL VAC', 'GLASS DETAIL'],
      pl: ['PO REMONCIE', 'ODKURZACZ PRZEM.', 'MYCIE SZYB'],
      de: ['BAUENDREINIGUNG', 'INDUSTRIESAUGER', 'GLASPFLEGE'],
    },
  },
  kurumsal: {
    id: 'kurumsal',
    index: '05',
    image: '/images/card_kurumsal_bg.webp',
    video: '/videos/roman.mp4',
    base: { TRY: 2550, PLN: 299 },
    perRoom: { TRY: 400, PLN: 55 },
    perBath: { TRY: 300, PLN: 40 },
    extraSqmRate: { TRY: 16, PLN: 2.0 },
    baseDurationMin: 210,
    tags: {
      tr: ['E-FATURA', 'MESAİ DIŞI', 'SABİT EKİP'],
      en: ['CORPORATE INVOICE', 'AFTER-HOURS', 'DEDICATED CREW'],
      pl: ['FAKTURA VAT', 'PO GODZINACH', 'STAŁY ZESPÓŁ'],
      de: ['FIRMENRECHNUNG', 'NACH FEIERABEND', 'FESTES TEAM'],
    },
  },
  dezenfeksiyon: {
    id: 'dezenfeksiyon',
    index: '06',
    image: '/images/card_dezenfeksiyon_bg.webp',
    video: '/videos/cowboy.mp4',
    base: { TRY: 2200, PLN: 259 },
    perRoom: { TRY: 300, PLN: 40 },
    perBath: { TRY: 250, PLN: 35 },
    extraSqmRate: { TRY: 15, PLN: 1.9 },
    baseDurationMin: 150,
    tags: {
      tr: ['ULV SİSLEME', 'ANTİ-ALERJEN', 'BİTKİSEL FORMÜL'],
      en: ['ULV FOGGING', 'ANTI-ALLERGEN', 'BOTANICAL'],
      pl: ['ZAMGŁAWIANIE ULV', 'ANTYALERGICZNE', 'ROŚLINNE'],
      de: ['ULV-VERNEBELUNG', 'ANTI-ALLERGEN', 'PFLANZLICH'],
    },
  },
};

export const FREQUENCIES = {
  once: { id: 'once', discountRate: 0 },
  monthly: { id: 'monthly', discountRate: 0.10 },
  biweekly: { id: 'biweekly', discountRate: 0.15 },
  weekly: { id: 'weekly', discountRate: 0.20 },
};

// Tam Kapsamlı Ekstra Hizmetler (Bireysel 18 + Kurumsal 12, Adet Sayaçlı & İndirimli Eski Fiyatlı)
export const EXTRAS = [
  // --- BİREYSEL EKSTRA HİZMETLER ---
  {
    id: 'firin',
    scope: 'personal',
    icon: '🍳',
    price: { TRY: 350, PLN: 59 },
    oldPrice: { TRY: 550, PLN: 75 },
    durationMin: 30,
    label: {
      tr: 'Fırın İçi Yağ Çözücü Temizlik',
      en: 'Inside Oven Degreasing',
      pl: 'Czyszczenie Wnętrza Piekarnika',
      de: 'Backofen-Innenreinigung',
    },
  },
  {
    id: 'buzdolabi',
    scope: 'personal',
    icon: '🧊',
    price: { TRY: 350, PLN: 55 },
    oldPrice: { TRY: 550, PLN: 70 },
    durationMin: 35,
    label: {
      tr: 'Buzdolabı İçi Hijyen & Koku Giderme',
      en: 'Fridge Interior & Odor Care',
      pl: 'Mycie Wnętrza Lodówki',
      de: 'Kühlschrank-Innenhygiene',
    },
  },
  {
    id: 'mutfak_dolabi',
    scope: 'personal',
    icon: '🗄️',
    price: { TRY: 500, PLN: 75 },
    oldPrice: { TRY: 800, PLN: 95 },
    durationMin: 45,
    label: {
      tr: 'Mutfak Dolapları İçi Temizlik',
      en: 'Inside Kitchen Cabinets',
      pl: 'Mycie Wnętrza Szafek Kuchennych',
      de: 'Küchenschränke Innenreinigung',
    },
  },
  {
    id: 'davlumbaz',
    scope: 'personal',
    icon: '🛢️',
    price: { TRY: 350, PLN: 49 },
    oldPrice: { TRY: 550, PLN: 65 },
    durationMin: 30,
    label: {
      tr: 'Davlumbaz & Filtre Yağ Arındırma',
      en: 'Hood & Filter Degreasing',
      pl: 'Odtłuszczanie Okapu i Filtrów',
      de: 'Dunstabzug & Filter-Entfettung',
    },
  },
  {
    id: 'bulasik',
    scope: 'personal',
    icon: '🍽️',
    price: { TRY: 250, PLN: 39 },
    oldPrice: { TRY: 400, PLN: 50 },
    durationMin: 25,
    label: {
      tr: 'Bulaşık Yıkama & Dizme',
      en: 'Dishwashing & Arranging',
      pl: 'Mycie i Układanie Naczyń',
      de: 'Geschirrspülen & Einräumen',
    },
  },
  {
    id: 'mikrodalga',
    scope: 'personal',
    icon: '📻',
    price: { TRY: 200, PLN: 29 },
    oldPrice: { TRY: 350, PLN: 40 },
    durationMin: 20,
    label: {
      tr: 'Mikrodalga Fırın Yıkama',
      en: 'Microwave Deep Clean',
      pl: 'Mycie Kuchenki Mikrofalowej',
      de: 'Mikrowellen-Reinigung',
    },
  },
  {
    id: 'pencere',
    scope: 'personal',
    icon: '🪟',
    price: { TRY: 300, PLN: 49 },
    oldPrice: { TRY: 500, PLN: 65 },
    durationMin: 25,
    hasCounter: true,
    unit: { tr: 'kanat', en: 'panel', pl: 'skrz.', de: 'Flügel' },
    label: {
      tr: 'Pencere & Çerçeve Silimi',
      en: 'Window & Frame Detailing',
      pl: 'Mycie Okien i Ram',
      de: 'Fenster- & Rahmenreinigung',
    },
  },
  {
    id: 'balkon',
    scope: 'personal',
    icon: '🏢',
    price: { TRY: 350, PLN: 55 },
    oldPrice: { TRY: 550, PLN: 75 },
    durationMin: 30,
    label: {
      tr: 'Balkon / Teras Derin Yıkama',
      en: 'Balcony / Terrace Deep Wash',
      pl: 'Głębokie Mycie Balkonu / Tarasu',
      de: 'Balkon- & Terrassenreinigung',
    },
  },
  {
    id: 'utu',
    scope: 'personal',
    icon: '👕',
    price: { TRY: 400, PLN: 59 },
    oldPrice: { TRY: 650, PLN: 79 },
    durationMin: 60,
    hasCounter: true,
    perUnitSuffix: true,
    unit: { tr: 'saat', en: 'hr', pl: 'godz.', de: 'Std.' },
    label: {
      tr: 'Ütüleme Hizmeti',
      en: 'Ironing Service',
      pl: 'Usługa Prasowania',
      de: 'Bügelservice',
    },
  },
  {
    id: 'koltuk_yikama',
    scope: 'personal',
    icon: '🛋️',
    price: { TRY: 650, PLN: 119 },
    oldPrice: { TRY: 1100, PLN: 150 },
    durationMin: 55,
    hasCounter: true,
    unit: { tr: 'adet', en: 'item', pl: 'szt.', de: 'Stk.' },
    label: {
      tr: 'Koltuk & Kanepe Buharlı Yıkama',
      en: 'Sofa & Couch Steam Wash',
      pl: 'Pranie Parowe Kanapy i Foteli',
      de: 'Sofa-Dampfreinigung',
    },
  },
  {
    id: 'yatak_mite',
    scope: 'personal',
    icon: '🛏️',
    price: { TRY: 450, PLN: 89 },
    oldPrice: { TRY: 800, PLN: 115 },
    durationMin: 40,
    hasCounter: true,
    unit: { tr: 'adet', en: 'bed', pl: 'szt.', de: 'Stk.' },
    label: {
      tr: 'Yatak / Baza Anti-Alerjen Vakumu',
      en: 'Mattress Anti-Allergen Vac',
      pl: 'Odkurzanie Antyalergiczne Materaca',
      de: 'Matratzen-Milbenentfernung',
    },
  },
  {
    id: 'gardrop',
    scope: 'personal',
    icon: '🚪',
    price: { TRY: 350, PLN: 55 },
    oldPrice: { TRY: 550, PLN: 70 },
    durationMin: 35,
    label: {
      tr: 'Gardırop İçi Düzenleme & Katlama',
      en: 'Wardrobe Organization & Folding',
      pl: 'Porządkowanie Wnętrza Szafy',
      de: 'Kleiderschrank-Ordnung',
    },
  },
  {
    id: 'bulasik_makinesi',
    scope: 'personal',
    icon: '🧼',
    price: { TRY: 350, PLN: 45 },
    oldPrice: { TRY: 450, PLN: 60 },
    durationMin: 25,
    label: {
      tr: 'Bulaşık Makinesi Filtre & Kireç Bakımı',
      en: 'Dishwasher Filter & Descaling',
      pl: 'Czyszczenie Filtra Zmywarki',
      de: 'Spülmaschinen-Entkalkung',
    },
  },
  {
    id: 'cam_balkon',
    scope: 'personal',
    icon: '🪟',
    price: { TRY: 400, PLN: 45 },
    oldPrice: { TRY: 500, PLN: 60 },
    durationMin: 30,
    hasCounter: true,
    unit: { tr: 'kanat', en: 'panel', pl: 'skrz.', de: 'Flügel' },
    label: {
      tr: 'Cam Balkon Korkulukları & Raylar',
      en: 'Glass Balcony Rails & Panels',
      pl: 'Szyby Balkonowe i Prowadnice',
      de: 'Glasbalkon & Schienen',
    },
  },
  {
    id: 'duvar_silimi',
    scope: 'personal',
    icon: '🧱',
    price: { TRY: 700, PLN: 79 },
    oldPrice: { TRY: 900, PLN: 100 },
    durationMin: 60,
    label: {
      tr: 'Duvar Silimi & Derz Parlatma',
      en: 'Wall Wiping & Grout Polishing',
      pl: 'Mycie Ścian i Fug',
      de: 'Wand- & Fugenreinigung',
    },
  },
  {
    id: 'kedi_kabi',
    scope: 'personal',
    icon: '🐱',
    price: { TRY: 250, PLN: 29 },
    oldPrice: { TRY: 350, PLN: 40 },
    durationMin: 20,
    label: {
      tr: 'Evcil Hayvan Alanı Dezenfeksiyonu',
      en: 'Pet Area Disinfection',
      pl: 'Dezynfekcja Strefy Zwierząt',
      de: 'Haustierbereich-Desinfektion',
    },
  },
  {
    id: 'kamerali_temizlik',
    scope: 'both',
    icon: '📹',
    price: { TRY: 550, PLN: 69 },
    oldPrice: { TRY: 700, PLN: 90 },
    durationMin: 0,
    label: {
      tr: 'Kameralı Güvence (Vücut Kamerası)',
      en: 'Body-Cam Verified Clean',
      pl: 'Gwarancja z Kamerą Osobistą',
      de: 'Kamera-Verifizierte Reinigung',
    },
  },
  {
    id: 'ek_saat',
    scope: 'both',
    icon: '⏱️',
    price: { TRY: 450, PLN: 55 },
    oldPrice: { TRY: 550, PLN: 70 },
    durationMin: 60,
    hasCounter: true,
    perUnitSuffix: true,
    unit: { tr: 'saat', en: 'hr', pl: 'godz.', de: 'Std.' },
    label: {
      tr: 'İlave Çalışma Süresi (Ek Saat)',
      en: 'Additional Cleaning Time',
      pl: 'Dodatkowa Godzina Pracy',
      de: 'Zusätzliche Arbeitsstunde',
    },
  },
  {
    id: 'ekip_2',
    scope: 'personal',
    icon: '⚡',
    price: { TRY: 550, PLN: 79 },
    oldPrice: { TRY: 750, PLN: 99 },
    durationMin: -45,
    label: {
      tr: '+1 Hızlı Uzman Ekip',
      en: '+1 Express Specialist',
      pl: '+1 Ekspresowy Ekspert',
      de: '+1 Express-Fachkraft',
    },
  },
  {
    id: 'avize_aydinlatma',
    scope: 'personal',
    icon: '💡',
    price: { TRY: 350, PLN: 49 },
    oldPrice: { TRY: 500, PLN: 69 },
    durationMin: 30,
    label: {
      tr: 'Avize & Aydınlatma Kristal Bakımı',
      en: 'Chandelier & Lighting Care',
      pl: 'Czyszczenie Żyrandoli i Lamp',
      de: 'Kronleuchter- & Lampenpflege',
    },
  },

  // --- KURUMSAL EKSTRA HİZMETLER ---
  {
    id: 'cephe_cam',
    scope: 'corporate',
    icon: '🏢',
    price: { TRY: 1400, PLN: 169 },
    oldPrice: { TRY: 1800, PLN: 220 },
    durationMin: 60,
    hasCounter: true,
    unit: { tr: 'adet', en: 'unit', pl: 'szt.', de: 'Stk.' },
    label: {
      tr: 'Dış Cephe & Yüksek Cam Silimi',
      en: 'High Facade & Exterior Glass',
      pl: 'Mycie Elewacji i Wysokich Okien',
      de: 'Fassaden- & Hochglasreinigung',
    },
  },
  {
    id: 'server_it',
    scope: 'corporate',
    icon: '🖥️',
    price: { TRY: 850, PLN: 99 },
    oldPrice: { TRY: 1100, PLN: 130 },
    durationMin: 40,
    label: {
      tr: 'Sunucu Odası & IT Antistatik Temizlik',
      en: 'Server Room & IT Antistatic Care',
      pl: 'Serwerownia i Sprzęt IT Antystat.',
      de: 'Serverraum & IT Antistatik',
    },
  },
  {
    id: 'ulv_dezenfeksiyon',
    scope: 'corporate',
    icon: '🦠',
    price: { TRY: 950, PLN: 119 },
    oldPrice: { TRY: 1300, PLN: 160 },
    durationMin: 45,
    label: {
      tr: 'Tıbbi Seviye ULV Sisleme & Ozon',
      en: 'Medical ULV Fogging & Ozone',
      pl: 'Zamgławianie ULV i Ozonowanie',
      de: 'ULV-Vernebelung & Ozon',
    },
  },
  {
    id: 'ofis_mutfak',
    scope: 'corporate',
    icon: '☕',
    price: { TRY: 600, PLN: 75 },
    oldPrice: { TRY: 800, PLN: 100 },
    durationMin: 35,
    label: {
      tr: 'Endüstriyel Kahve & Çay Makineleri',
      en: 'Office Coffee & Bar Hygiene',
      pl: 'Higiena Ekspresów i Kuchni Biura',
      de: 'Kaffeemaschinen & Teeküche',
    },
  },
  {
    id: 'ofis_koltuk',
    scope: 'corporate',
    icon: '🪑',
    price: { TRY: 800, PLN: 99 },
    oldPrice: { TRY: 1100, PLN: 135 },
    durationMin: 45,
    hasCounter: true,
    unit: { tr: 'adet', en: 'chair', pl: 'szt.', de: 'Stk.' },
    label: {
      tr: 'Makam & Toplantı Koltukları Yıkama',
      en: 'Executive & Meeting Chairs Steam',
      pl: 'Pranie Foteli Biurowych',
      de: 'Bürostuhl-Dampfreinigung',
    },
  },
  {
    id: 'ofis_hali',
    scope: 'corporate',
    icon: '🧽',
    price: { TRY: 1200, PLN: 149 },
    oldPrice: { TRY: 1600, PLN: 200 },
    durationMin: 60,
    label: {
      tr: 'Karo Halı Döner Fırçalı Şampuanlama',
      en: 'Commercial Carpet Shampooing',
      pl: 'Szamponowanie Wykładzin Biurowych',
      de: 'Teppichfliesen-Shampoonierung',
    },
  },
  {
    id: 'jaluzi_seperator',
    scope: 'corporate',
    icon: '🚪',
    price: { TRY: 550, PLN: 69 },
    oldPrice: { TRY: 750, PLN: 95 },
    durationMin: 35,
    label: {
      tr: 'Akustik Panel, Seperatör & Jaluzi',
      en: 'Acoustic Panels & Blinds',
      pl: 'Panele Akustyczne i Żaluzje',
      de: 'Akustikpaneele & Jalousien',
    },
  },
  {
    id: 'zemin_cila',
    scope: 'corporate',
    icon: '🪵',
    price: { TRY: 1600, PLN: 199 },
    oldPrice: { TRY: 2200, PLN: 270 },
    durationMin: 90,
    label: {
      tr: 'Mermer / Epoksi Zemin Cila & Parlatma',
      en: 'Marble / Epoxy Floor Polishing',
      pl: 'Polerowanie Marmuru i Epoksydu',
      de: 'Marmor- & Epoxid-Politur',
    },
  },
  {
    id: 'arsiv_temizlik',
    scope: 'corporate',
    icon: '🗑️',
    price: { TRY: 750, PLN: 89 },
    oldPrice: { TRY: 950, PLN: 120 },
    durationMin: 40,
    label: {
      tr: 'Gizlilik Protokollü Arşiv Temizliği',
      en: 'Confidential Archive Care',
      pl: 'Sprzątanie Archiwum (Poufne)',
      de: 'Vertrauliche Archivpflege',
    },
  },
  {
    id: 'wc_asidik',
    scope: 'corporate',
    icon: '🚽',
    price: { TRY: 700, PLN: 85 },
    oldPrice: { TRY: 950, PLN: 115 },
    durationMin: 45,
    label: {
      tr: 'Çoklu Personel W/C Kireç & Bakteri Kürü',
      en: 'Multi-Restroom Acidic Descale',
      pl: 'Dezynfekcja Wielu Toalet Biurowych',
      de: 'Sanitär-Tiefenentkalkung',
    },
  },
];

export function getExtrasForCustomerType(customerType = 'personal') {
  const target = customerType === 'corporate' ? 'corporate' : 'personal';
  return EXTRAS.filter((e) => e.scope === target || e.scope === 'both');
}

export const ROOM_PRESETS = [
  { id: '1+1', rooms: 1, baths: 1, sqm: 70, villa: false },
  { id: '2+1', rooms: 2, baths: 1, sqm: 105, villa: false },
  { id: '3+1', rooms: 3, baths: 2, sqm: 145, villa: false },
  { id: '4+1', rooms: 4, baths: 2, sqm: 190, villa: false },
  { id: 'villa', rooms: 5, baths: 3, sqm: 280, villa: true },
];

export const VILLA_MULTIPLIER = 1.25; // +%25 (etikette ve hesapta birebir aynı)

export const PROMO_CODES = {
  RELAX10: { type: 'percent', value: 10, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 750, PLN: 120 } },
  RELAX20: { type: 'percent', value: 20, minAmount: { TRY: 2000, PLN: 250 }, maxDiscount: { TRY: 1200, PLN: 180 } },
  BAHAR15: { type: 'percent', value: 15, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 900, PLN: 140 } },
  HOSGELDIN: { type: 'fixed', value: { TRY: 250, PLN: 35 }, minAmount: { TRY: 1500, PLN: 180 } },
  WARSZAWA15: { type: 'percent', value: 15, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 900, PLN: 140 } },
  VIP50: { type: 'fixed', value: { TRY: 350, PLN: 50 }, minAmount: { TRY: 2200, PLN: 260 } },
};

export function normalizeServiceKey(key) {
  const map = {
    standart: 'standart',
    detayli: 'detayli',
    tasinma: 'tasinma',
    tasinma_sonrasi: 'tasinma',
    insaat: 'insaat',
    insaat_sonrasi: 'insaat',
    kurumsal: 'kurumsal',
    dezenfeksiyon: 'dezenfeksiyon',
    ilaclama: 'dezenfeksiyon',
  };
  return map[String(key || '').toLowerCase()] || 'standart';
}

export function formatMoney(amount, currency = 'TRY') {
  const val = Math.max(0, Math.round(Number(amount) || 0));
  if (currency === 'PLN') {
    return `${val.toLocaleString('pl-PL')} zł`;
  }
  return `₺${val.toLocaleString('tr-TR')}`;
}

export function calculateQuote({
  service = 'standart',
  rooms = 2,
  baths = 1,
  sqm = 105,
  villa = false,
  frequency = 'once',
  extras = [],
  extraQuantities = null,
  currency = 'TRY',
  promo = null,
}) {
  const cur = currency === 'PLN' ? 'PLN' : 'TRY';
  const svcKey = normalizeServiceKey(service);
  const svc = SERVICES[svcKey] || SERVICES.standart;
  const freq = FREQUENCIES[frequency] || FREQUENCIES.once;

  const safeRooms = Math.max(1, Math.min(12, Number(rooms) || 1));
  const safeBaths = Math.max(1, Math.min(8, Number(baths) || 1));
  const safeSqm = Math.max(35, Math.min(800, Number(sqm) || 90));

  const basePrice = svc.base[cur];
  const roomsCost = Math.max(0, safeRooms - 1) * svc.perRoom[cur];
  const bathsCost = Math.max(0, safeBaths - 1) * svc.perBath[cur];
  const baselineSqm = 60 + safeRooms * 25;
  const extraSqmCost = safeSqm > baselineSqm ? Math.round((safeSqm - baselineSqm) * svc.extraSqmRate[cur]) : 0;

  let spaceSubtotal = basePrice + roomsCost + bathsCost + extraSqmCost;
  const villaSurcharge = villa ? Math.round(spaceSubtotal * (VILLA_MULTIPLIER - 1)) : 0;
  spaceSubtotal += villaSurcharge;

  let extrasTotal = 0;
  let extrasDuration = 0;
  const normalizedEntries = [];

  if (Array.isArray(extras)) {
    for (const entry of extras) {
      if (typeof entry === 'string') {
        const q = extraQuantities && Number(extraQuantities[entry]) > 0 ? Number(extraQuantities[entry]) : 1;
        normalizedEntries.push({ id: entry, qty: Math.min(12, Math.max(1, Math.round(q))) });
      } else if (entry && typeof entry === 'object' && entry.id) {
        normalizedEntries.push({ id: entry.id, qty: Math.min(12, Math.max(1, Math.round(Number(entry.qty) || 1))) });
      }
    }
  } else if (extras && typeof extras === 'object') {
    for (const [id, qty] of Object.entries(extras)) {
      const q = Math.round(Number(qty) || 0);
      if (q > 0) normalizedEntries.push({ id, qty: Math.min(12, q) });
    }
  }

  for (const { id, qty } of normalizedEntries) {
    const item = EXTRAS.find((e) => e.id === id);
    if (item) {
      const safeQty = item.hasCounter ? qty : 1;
      extrasTotal += item.price[cur] * safeQty;
      extrasDuration += item.durationMin * safeQty;
    }
  }

  const grossTotal = spaceSubtotal + extrasTotal;
  const frequencyDiscount = Math.round(grossTotal * freq.discountRate);
  const afterFrequency = grossTotal - frequencyDiscount;

  let promoDiscount = 0;
  if (promo && promo.valid) {
    if (promo.type === 'percent') {
      const raw = Math.round(afterFrequency * (Number(promo.value) / 100));
      promoDiscount = promo.maxDiscount ? Math.min(raw, promo.maxDiscount) : raw;
    } else if (promo.type === 'fixed') {
      promoDiscount = Math.min(afterFrequency, Math.round(Number(promo.value) || 0));
    }
  }

  const total = Math.max(0, afterFrequency - promoDiscount);

  const hasTwoPersonExtra = normalizedEntries.some((e) => e.id === 'ekip_2');
  const staffCount =
    safeRooms >= 6 || safeSqm >= 260
      ? 3
      : hasTwoPersonExtra || safeRooms >= 4 || villa || svcKey === 'detayli' || svcKey === 'insaat'
        ? 2
        : 1;

  const rawMinutes = svc.baseDurationMin + (safeRooms - 1) * 35 + (safeBaths - 1) * 25 + extrasDuration;
  const adjustedMinutes = Math.max(120, Math.round(rawMinutes / (staffCount >= 3 ? 1.55 : staffCount === 2 ? 1.3 : 1)));
  const durationHours = Math.round((adjustedMinutes / 60) * 2) / 2;

  return {
    service: svcKey,
    currency: cur,
    basePrice,
    roomsCost,
    bathsCost,
    extraSqmCost,
    villaSurcharge,
    extrasTotal,
    grossTotal,
    frequencyDiscount,
    frequencyRate: freq.discountRate,
    promoDiscount,
    total,
    staffCount,
    durationHours,
  };
}
