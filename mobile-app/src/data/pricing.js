// ============================================================================
// RELAXAX — Tek Kaynak Fiyatlandırma Motoru (Single Source of Truth)
// Frontend hesaplayıcı, hizmet kartları, paketler ve backend /api/quote ile %100 uyumlu.
// ============================================================================

export const SERVICES = {
  standart: {
    id: 'standart',
    index: '01',
    image: '/images/card_standart_bg.webp',
    base: { TRY: 1850, PLN: 219 },
    perRoom: { TRY: 350, PLN: 45 },
    perBath: { TRY: 250, PLN: 35 },
    extraSqmRate: { TRY: 14, PLN: 1.8 },
    baseDurationMin: 180,
    tags: {
      tr: ['HEPA-14 DAHİL', '48 NOKTA', 'SİGORTALI'],
      en: ['HEPA-14 INCLUDED', '48-POINT', 'INSURED'],
      pl: ['HEPA-14 W CENIE', '48 PUNKTÓW', 'UBEZPIECZENIE'],
      de: ['HEPA-14 INKL.', '48 PUNKTE', 'VERSICHERT'],
    },
  },
  detayli: {
    id: 'detayli',
    index: '02',
    image: '/images/card_detayli_bg.webp',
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

export const EXTRAS = [
  { id: 'firin', price: { TRY: 450, PLN: 59 }, durationMin: 30 },
  { id: 'buzdolabi', price: { TRY: 450, PLN: 59 }, durationMin: 35 },
  { id: 'mutfak_dolabi', price: { TRY: 650, PLN: 75 }, durationMin: 45 },
  { id: 'pencere', price: { TRY: 450, PLN: 59 }, durationMin: 40 },
  { id: 'koltuk_yikama', price: { TRY: 850, PLN: 119 }, durationMin: 60 },
  { id: 'yatak_mite', price: { TRY: 600, PLN: 89 }, durationMin: 40 },
  { id: 'utu', price: { TRY: 450, PLN: 59 }, durationMin: 45 },
  { id: 'balkon', price: { TRY: 350, PLN: 49 }, durationMin: 30 },
  { id: 'ekip_2', price: { TRY: 550, PLN: 79 }, durationMin: -45 },
];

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
  const selectedExtraIds = Array.isArray(extras) ? extras : [];
  for (const id of selectedExtraIds) {
    const item = EXTRAS.find((e) => e.id === id);
    if (item) {
      extrasTotal += item.price[cur];
      extrasDuration += item.durationMin;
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

  const hasTwoPersonExtra = selectedExtraIds.includes('ekip_2');
  const staffCount =
    safeRooms >= 6 || safeSqm >= 260
      ? 3
      : hasTwoPersonExtra || safeRooms >= 4 || villa || svcKey === 'detayli' || svcKey === 'insaat'
        ? 2
        : 1;

  const rawMinutes = svc.baseDurationMin + (safeRooms - 1) * 35 + (safeBaths - 1) * 25 + extrasDuration;
  const adjustedMinutes = Math.max(120, Math.round(rawMinutes / (staffCount >= 3 ? 1.55 : staffCount === 2 ? 1.3 : 1)));
  const durationHours = Math.round((adjustedMinutes / 60) * 2) / 2; // 0.5 saatlik adımlar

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
