// ============================================================================
// RELAXAX — Ülkeler, Şehirler, İlçeler, İletişim ve 48 Nokta Protokolü (Tek Kaynak)
// Türkiye (İzmir, Gaziantep, Kocaeli) · Polonya (Varşova, Krakov) · Almanya (İnaktif)
// ============================================================================

export const COMPANY = {
  brand: 'RELAXAX',
  domain: 'https://relaxax.com',
  email: 'info@relaxax.com',
  phoneDisplay: '+90 (546) 647 90 04',
  phoneTel: '+905466479004',
  whatsappDigits: '905466479004',
  workingHours: '08:00 – 22:00',
  addressTR: 'İzmir · Gaziantep · Kocaeli Operasyon Merkezleri',
  addressPL: 'ul. Mokotowska 49, 00-542 Warszawa · Kraków',
};

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${COMPANY.whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export const COUNTRIES = [
  {
    id: 'TR',
    active: true,
    currency: 'TRY',
    code: 'TR',
    name: { tr: 'Türkiye', en: 'Turkey', pl: 'Turcja', de: 'Türkei' },
    citiesHint: {
      tr: 'İzmir · Gaziantep · Kocaeli',
      en: 'Izmir · Gaziantep · Kocaeli',
      pl: 'Izmir · Gaziantep · Kocaeli',
      de: 'Izmir · Gaziantep · Kocaeli',
    },
    status: { tr: 'AKTİF · 3 ŞEHİR', en: 'ACTIVE · 3 CITIES', pl: 'AKTYWNE · 3 MIASTA', de: 'AKTIV · 3 STÄDTE' },
  },
  {
    id: 'PL',
    active: true,
    currency: 'PLN',
    code: 'PL',
    name: { tr: 'Polonya', en: 'Poland', pl: 'Polska', de: 'Polen' },
    citiesHint: {
      tr: 'Varşova · Krakov',
      en: 'Warsaw · Krakow',
      pl: 'Warszawa · Kraków',
      de: 'Warschau · Krakau',
    },
    status: { tr: 'AKTİF · 2 ŞEHİR', en: 'ACTIVE · 2 CITIES', pl: 'AKTYWNE · 2 MIASTA', de: 'AKTIV · 2 STÄDTE' },
  },
  {
    id: 'DE',
    active: false,
    currency: 'EUR',
    code: 'DE',
    name: { tr: 'Almanya', en: 'Germany', pl: 'Niemcy', de: 'Deutschland' },
    citiesHint: {
      tr: 'Çok yakında açılıyor',
      en: 'Launching soon',
      pl: 'Wkrótce otwarcie',
      de: 'Demnächst verfügbar',
    },
    status: { tr: 'İNAKTİF · YAKINDA', en: 'INACTIVE · SOON', pl: 'NIEAKTYWNE · WKRÓTCE', de: 'INAKTIV · BALD' },
  },
];

export const CITIES = [
  {
    id: 'Izmir',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'İzmir', en: 'Izmir', pl: 'Izmir', de: 'Izmir' },
    region: { tr: 'Türkiye · Ege', en: 'Turkey · Aegean', pl: 'Turcja · Morze Egejskie', de: 'Türkei · Ägäis' },
    eta: '20 dk',
    image: '/images/izmir_landmark.webp',
    districts: [
      'Karşıyaka', 'Bornova', 'Konak', 'Urla', 'Narlıdere',
      'Güzelbahçe', 'Buca', 'Çiğli', 'Bayraklı', 'Çeşme',
    ],
  },
  {
    id: 'Gaziantep',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Gaziantep', en: 'Gaziantep', pl: 'Gaziantep', de: 'Gaziantep' },
    region: {
      tr: 'Türkiye · Güneydoğu Anadolu',
      en: 'Turkey · Southeastern Anatolia',
      pl: 'Turcja · Anatolia Południowo-Wschodnia',
      de: 'Türkei · Südostanatolien',
    },
    eta: '22 dk',
    image: '/images/gaziantep_landmark.webp',
    districts: ['Şehitkamil', 'Şahinbey', 'İbrahimli', 'Karataş', 'Oğuzeli', 'Nizip'],
  },
  {
    id: 'Kocaeli',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Kocaeli', en: 'Kocaeli', pl: 'Kocaeli', de: 'Kocaeli' },
    region: { tr: 'Türkiye · Marmara', en: 'Turkey · Marmara', pl: 'Turcja · Marmara', de: 'Türkei · Marmara' },
    eta: '24 dk',
    image: '/images/kocaeli_landmark.webp',
    districts: ['İzmit', 'Kuruçeşme', 'Derince', 'Yarımca (Körfez)', 'Hereke'],
  },
  {
    id: 'Warszawa',
    country: 'PL',
    currency: 'PLN',
    name: { tr: 'Varşova', en: 'Warsaw', pl: 'Warszawa', de: 'Warschau' },
    region: { tr: 'Polonya · Mazovia', en: 'Poland · Masovia', pl: 'Polska · Mazowsze', de: 'Polen · Masowien' },
    eta: '20 min',
    image: '/images/warszawa_landmark.webp',
    districts: [
      'Śródmieście', 'Mokotów', 'Wola', 'Wilanów', 'Ursynów', 'Żoliborz',
      'Ochota', 'Praga-Południe', 'Praga-Północ', 'Bielany', 'Bemowo',
      'Białołęka', 'Targówek', 'Włochy', 'Wawer', 'Piaseczno',
    ],
  },
  {
    id: 'Krakow',
    country: 'PL',
    currency: 'PLN',
    name: { tr: 'Krakov', en: 'Krakow', pl: 'Kraków', de: 'Krakau' },
    region: {
      tr: 'Polonya · Küçük Polonya',
      en: 'Poland · Lesser Poland',
      pl: 'Polska · Małopolska',
      de: 'Polen · Kleinpolen',
    },
    eta: '22 min',
    image: '/images/krakow_landmark.webp',
    districts: [
      'Stare Miasto', 'Kazimierz', 'Podgórze', 'Grzegórzki', 'Krowodrza',
      'Zwierzyniec', 'Dębniki', 'Bronowice', 'Prądnik Biały', 'Prądnik Czerwony',
    ],
  },
];

export function getCityById(id) {
  const norm = String(id || '').toLowerCase();
  return (
    CITIES.find(
      (c) =>
        c.id.toLowerCase() === norm ||
        (norm === 'antep' && c.id === 'Gaziantep') ||
        (norm === 'warsaw' && c.id === 'Warszawa') ||
        (norm === 'kraków' && c.id === 'Krakow'),
    ) || CITIES[0]
  );
}

export function formatCityEta(city, lang = 'tr') {
  const mins = parseInt(String(city?.eta || '20'), 10) || 20;
  if (lang === 'tr') return `${mins} dk`;
  if (lang === 'de') return `${mins} Min.`;
  return `${mins} min`;
}

export const WALKTHROUGH_STOPS = [
  {
    index: '01',
    time: 0.0,
    poster: '/videos/hero_walkthrough_poster.webp',
    key: 'foyer',
  },
  {
    index: '02',
    time: 3.35,
    key: 'living',
  },
  {
    index: '03',
    time: 6.65,
    key: 'gallery',
  },
  {
    index: '04',
    time: 9.55,
    key: 'terrace',
  },
];

export const INSPECTION_ROOMS = [
  {
    id: 'foyer',
    index: '01',
    points: 12,
    image: '/videos/journey_hd/f_001.webp',
  },
  {
    id: 'living',
    index: '02',
    points: 14,
    image: '/videos/journey_hd/f_040.webp',
  },
  {
    id: 'bedroom',
    index: '03',
    points: 12,
    image: '/videos/journey_hd/f_080.webp',
  },
  {
    id: 'bathroom',
    index: '04',
    points: 10,
    image: '/videos/journey_hd/f_120.webp',
  },
];
