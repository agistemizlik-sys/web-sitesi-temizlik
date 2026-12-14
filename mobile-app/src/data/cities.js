// ============================================================================
// RELAXAX — Şehirler, İlçeler, İletişim ve 48 Nokta Protokolü (Tek Kaynak)
// ============================================================================

export const COMPANY = {
  brand: 'RELAXAX',
  domain: 'https://relaxax.com',
  email: 'info@relaxax.com',
  phoneDisplay: '+90 (546) 647 90 04',
  phoneTel: '+905466479004',
  whatsappDigits: '905466479004',
  workingHours: '08:00 – 22:00',
  addressTR: 'Bağdat Caddesi No: 142, Kadıköy / İstanbul',
  addressPL: 'ul. Mokotowska 49, 00-542 Warszawa',
};

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${COMPANY.whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export const CITIES = [
  {
    id: 'Istanbul',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'İstanbul', en: 'Istanbul', pl: 'Stambuł', de: 'Istanbul' },
    region: { tr: 'Marmara', en: 'Marmara', pl: 'Marmara', de: 'Marmara' },
    eta: '18 dk',
    image: '/images/istanbul_landmark.webp',
    districts: [
      'Kadıköy', 'Beşiktaş', 'Şişli', 'Sarıyer', 'Üsküdar', 'Bakırköy',
      'Ataşehir', 'Beykoz', 'Beyoğlu', 'Maltepe', 'Kartal', 'Başakşehir',
      'Zeytinburnu', 'Eyüpsultan', 'Pendik', 'Çekmeköy',
    ],
  },
  {
    id: 'Ankara',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Ankara', en: 'Ankara', pl: 'Ankara', de: 'Ankara' },
    region: { tr: 'İç Anadolu', en: 'Central Anatolia', pl: 'Anatolia Środkowa', de: 'Zentralanatolien' },
    eta: '22 dk',
    image: '/images/ankara_landmark.webp',
    districts: ['Çankaya', 'Yenimahalle', 'Gölbaşı', 'Etimesgut', 'Keçiören', 'Mamak', 'Sincan', 'Pursaklar'],
  },
  {
    id: 'Izmir',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'İzmir', en: 'Izmir', pl: 'Izmir', de: 'Izmir' },
    region: { tr: 'Ege', en: 'Aegean', pl: 'Morze Egejskie', de: 'Ägäis' },
    eta: '20 dk',
    image: '/images/izmir_landmark.webp',
    districts: ['Karşıyaka', 'Bornova', 'Konak', 'Urla', 'Narlıdere', 'Güzelbahçe', 'Buca', 'Çiğli', 'Bayraklı', 'Çeşme'],
  },
  {
    id: 'Antalya',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Antalya', en: 'Antalya', pl: 'Antalya', de: 'Antalya' },
    region: { tr: 'Akdeniz', en: 'Mediterranean', pl: 'Morze Śródziemne', de: 'Mittelmeer' },
    eta: '24 dk',
    image: '/images/antalya_landmark.webp',
    districts: ['Muratpaşa', 'Konyaaltı', 'Kepez', 'Döşemealtı', 'Aksu', 'Alanya', 'Kaş', 'Kemer'],
  },
  {
    id: 'Bursa',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Bursa', en: 'Bursa', pl: 'Bursa', de: 'Bursa' },
    region: { tr: 'Marmara', en: 'Marmara', pl: 'Marmara', de: 'Marmara' },
    eta: '24 dk',
    image: '/images/bursa_landmark.webp',
    districts: ['Nilüfer', 'Osmangazi', 'Yıldırım', 'Mudanya', 'Gemlik', 'İnegöl'],
  },
  {
    id: 'Kocaeli',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Kocaeli', en: 'Kocaeli', pl: 'Kocaeli', de: 'Kocaeli' },
    region: { tr: 'Marmara', en: 'Marmara', pl: 'Marmara', de: 'Marmara' },
    eta: '25 dk',
    image: '/images/kocaeli_landmark.webp',
    districts: ['İzmit', 'Kuruçeşme', 'Derince', 'Yarımca (Körfez)', 'Hereke'],
  },
  {
    id: 'Sakarya',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Sakarya', en: 'Sakarya', pl: 'Sakarya', de: 'Sakarya' },
    region: { tr: 'Marmara', en: 'Marmara', pl: 'Marmara', de: 'Marmara' },
    eta: '26 dk',
    image: '/images/sakarya_landmark.webp',
    districts: ['Serdivan', 'Adapazarı', 'Sapanca', 'Erenler', 'Arifiye', 'Karasu'],
  },
  {
    id: 'Balikesir',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Balıkesir', en: 'Balikesir', pl: 'Balıkesir', de: 'Balıkesir' },
    region: { tr: 'Ege', en: 'Aegean', pl: 'Morze Egejskie', de: 'Ägäis' },
    eta: '28 dk',
    image: '/images/balikesir_landmark.webp',
    districts: ['Altıeylül', 'Karesi', 'Edremit', 'Ayvalık', 'Bandırma', 'Burhaniye'],
  },
  {
    id: 'Samsun',
    country: 'TR',
    currency: 'TRY',
    name: { tr: 'Samsun', en: 'Samsun', pl: 'Samsun', de: 'Samsun' },
    region: { tr: 'Karadeniz', en: 'Black Sea', pl: 'Morze Czarne', de: 'Schwarzes Meer' },
    eta: '25 dk',
    image: '/images/samsun_landmark.webp?v=2',
    districts: ['Atakum', 'İlkadım', 'Canik', 'Tekkeköy', 'Bafra'],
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
];

export function getCityById(id) {
  return CITIES.find((c) => c.id.toLowerCase() === String(id || '').toLowerCase()) || CITIES[0];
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
