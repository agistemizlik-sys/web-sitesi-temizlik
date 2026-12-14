import { Linking, Platform } from 'react-native';
import { API_ORIGIN } from '../theme';
import { PROMO_CODES } from '../data/pricing';

export const DEFAULT_SLOTS = ['09:00', '10:30', '13:00', '15:30', '17:00'];

// Cross-platform safe storage (localStorage on web, in-memory fallback on native)
const memoryStore = {};

export function storageGet(key, fallback = null) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }
    return key in memoryStore ? memoryStore[key] : fallback;
  } catch {
    return fallback;
  }
}

export function storageSet(key, value) {
  try {
    memoryStore[key] = value;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Safe ignore
  }
}

export function storageRemove(key) {
  try {
    delete memoryStore[key];
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Safe ignore
  }
}

export async function copyToClipboard(text) {
  const val = String(text || '');
  if (!val) return false;
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(val);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
  return true;
}

export async function openExternalUrl(url) {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    }
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
      return true;
    }
  } catch {
    // Safe ignore
  }
  return false;
}

export function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultDateISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatDateISO(d);
}

export function getQuickDateISO(kind) {
  const d = new Date();
  if (kind === 'tomorrow') {
    d.setDate(d.getDate() + 1);
  } else if (kind === 'weekend') {
    const day = d.getDay();
    const diff = day === 6 ? 7 : (6 - day + 7) % 7 || 6;
    d.setDate(d.getDate() + diff);
  } else if (kind === 'nextWeek') {
    d.setDate(d.getDate() + 7);
  }
  return formatDateISO(d);
}

export function generateOrderCode() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RLX-${year}-${rand}`;
}

export async function fetchAvailabilitySlots(city, date, lang) {
  try {
    const url = `${API_ORIGIN}/api/availability?city=${encodeURIComponent(city)}&date=${encodeURIComponent(date)}&lang=${encodeURIComponent(lang)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.slots) || data.slots.length === 0) return null;
    return data.slots.map((s) => ({
      time: s.time,
      available: s.available !== false,
      capacityLeft: s.capacityLeft ?? 2,
    }));
  } catch {
    return null;
  }
}

export async function evaluatePromoCode(rawCode, currency, lang, subtotal) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  let apiAnswered = false;
  try {
    const res = await fetch(`${API_ORIGIN}/api/promo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, currency, lang, subtotal }),
    });
    if (res.ok) {
      const data = await res.json();
      apiAnswered = true;
      if (data?.valid) {
        const localFallback = PROMO_CODES[code];
        let parsedType = data.type === 'fixed' ? 'fixed' : 'percent';
        let parsedVal = Number(
          data.discountValue ?? data.value ?? data.discountPercent ?? data.discount ?? data.percent ?? 0,
        );
        if (parsedVal <= 0 && Number(data.discountRate ?? data.rate ?? 0) > 0) {
          const r = Number(data.discountRate ?? data.rate);
          parsedType = 'percent';
          parsedVal = r <= 1 ? Math.round(r * 100) : r;
        }
        if (parsedVal <= 0 && localFallback) {
          parsedType = localFallback.type;
          parsedVal = localFallback.type === 'fixed' ? localFallback.value[currency] : localFallback.value;
        }
        if (parsedVal > 0) {
          return {
            valid: true,
            code,
            type: parsedType,
            value: parsedVal,
            maxDiscount: data.maxDiscount
              ? Number(data.maxDiscount)
              : localFallback?.maxDiscount?.[currency],
          };
        }
      }
      return null;
    }
  } catch {
    // Fall through to synced local evaluator below
  }

  if (!apiAnswered) {
    const local = PROMO_CODES[code];
    if (local && subtotal >= (local.minAmount?.[currency] || 0)) {
      return {
        valid: true,
        code,
        type: local.type,
        value: local.type === 'fixed' ? local.value[currency] : local.value,
        maxDiscount: local.maxDiscount?.[currency],
      };
    }
  }
  return null;
}

export async function dispatchReservation(payload) {
  const [leadResult, orderResult] = await Promise.allSettled([
    fetch(`${API_ORIGIN}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(`${API_ORIGIN}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const leadData = leadResult.status === 'fulfilled' ? leadResult.value : null;
  const orderData = orderResult.status === 'fulfilled' ? orderResult.value : null;

  return {
    synced: Boolean(leadData?.success || orderData?.success),
    orderCode: orderData?.orderCode || leadData?.orderCode || payload.orderCode,
    zoneStatus: leadData?.zoneStatus || null,
  };
}

export async function lookupRemoteOrder(code) {
  try {
    const res = await fetch(`${API_ORIGIN}/api/orders?code=${encodeURIComponent(code)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.order || (Array.isArray(data?.orders) ? data.orders[0] : null) || null;
  } catch {
    return null;
  }
}

export async function submitVipInquiry(payload) {
  try {
    const res = await fetch(`${API_ORIGIN}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function authenticateUser(action, payload) {
  try {
    const res = await fetch(`${API_ORIGIN}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      return { ok: true, user: data.user || payload, token: data.token || '' };
    }
    return { ok: false, error: data?.error || null };
  } catch {
    return { ok: false, offline: true };
  }
}

export const VOICE_RESPONSES = {
  tr: {
    welcome: 'Merhaba! Fiyatlar, 48 nokta hijyen protokolü, şehirlerimiz veya indirim kodları hakkında soru sorabilirsiniz.',
    prices: 'Standart temizlik Türkiye’de ₺1.850, Varşova’da 219 zł’den başlar. HEPA-14 süpürge ve tüm organik malzemeler ücretsiz dahildir.',
    promo: 'İlk randevunuzda HOSGELDIN (₺250 / 35 zł) veya RELAX10 (%10) kodunu hesaplayıcıya otomatik uyguladım!',
    cities: 'Türkiye’de 9 şehirde (İstanbul, Ankara, İzmir, Antalya, Bursa, Kocaeli, Sakarya, Balıkesir, Samsun) ve Polonya’da Varşova’da aktifiz.',
    payment: 'Ön ödeme veya kredi kartı gerekmez. Ödemeyi temizlik bittikten ve evinizi onayladıktan sonra nakit ya da havale ile yaparsınız.',
  },
  en: {
    welcome: 'Hello! Ask me about pricing, our 48-point hygiene protocol, active cities, or promo codes.',
    prices: 'Standard care starts at ₺1,850 in Turkey and 219 zł in Warsaw. HEPA-14 vacuums and botanical supplies are included free.',
    promo: 'Applied RELAX10 (10% off) to your calculator summary! You can also use HOSGELDIN.',
    cities: 'We operate across 9 major cities in Turkey plus Warsaw, Poland.',
    payment: 'No prepayment or credit card required. Pay via cash or bank transfer only after inspecting the finished clean.',
  },
  pl: {
    welcome: 'Cześć! Zapytaj o ceny, protokół 48 punktów, dzielnice Warszawy lub kody rabatowe.',
    prices: 'Sprzątanie standardowe w Warszawie zaczyna się od 219 zł. Odkurzacz HEPA-14 i środki są w cenie.',
    promo: 'Zastosowano kod WARSZAWA15 (-15%) w kalkulatorze! Dostępny jest również RELAX10 (-10%).',
    cities: 'Działamy w całej Warszawie (16 dzielnic) oraz w 9 miastach Turcji.',
    payment: 'Bez przedpłaty i karty. Płatność gotówką lub przelewem następuje dopiero po odbiorze.',
  },
  de: {
    welcome: 'Hallo! Fragen Sie nach Preisen, dem 48-Punkte-Protokoll, Städten oder Gutscheincodes.',
    prices: 'Standardreinigung startet ab ₺1.850 bzw. 219 zł — inklusive HEPA-14 und pflanzlicher Mittel.',
    promo: 'Der Gutscheincode RELAX10 (-10 %) wurde im Rechner für Sie aktiviert!',
    cities: 'Wir sind in 9 Städten der Türkei sowie in Warschau aktiv.',
    payment: 'Keine Vorkasse oder Kreditkarte nötig — Zahlung erst nach erfolgreicher Abnahme.',
  },
};

export const LEGAL_DOCS = {
  tr: {
    title: 'Yasal Bilgilendirme',
    tabs: [
      {
        id: 'terms',
        label: 'Kullanım Koşulları',
        body: 'RELAXAX üzerinden oluşturulan tüm temizlik randevuları 48 nokta dijital hijyen protokolü ve 250.000 ₺ hizmet güvencesi kapsamında sunulur. Ön ödeme talep edilmez; ödeme hizmet bitiminde onayınızla gerçekleşir.',
      },
      {
        id: 'kvkk',
        label: 'KVKK Aydınlatma',
        body: '6698 sayılı KVKK uyarınca ad, telefon, adres ve randevu bilgileriniz yalnızca temizlik ekibi yönlendirmesi, faturalandırma ve kalite takibi amacıyla işlenir; üçüncü şahıslarla ticari amaçla paylaşılmaz.',
      },
      {
        id: 'cancel',
        label: 'İptal & İade',
        body: 'Randevu saatinizden 24 saat öncesine kadar tüm iptal ve tarih değişiklikleri tamamen ücretsizdir. Memnun kalmadığınız noktalarda 24 saat içinde ücretsiz telafi seansı sağlanır.',
      },
      {
        id: 'distance',
        label: 'Hizmet Sözleşmesi',
        body: 'Tüm HEPA-14 ekipman ve bitki bazlı solüsyonlar RELAXAX tarafından sağlanır. Hizmet kapsamı seçilen paket, oda sayısı ve ek hizmetlere göre şeffaf biçimde belirlenir.',
      },
    ],
  },
  en: {
    title: 'Legal Information',
    tabs: [
      {
        id: 'terms',
        label: 'Terms of Use',
        body: 'All bookings made via RELAXAX are covered by our 48-point digital hygiene protocol and service assurance guarantee. No prepayment or credit card is required; payment is collected after completion.',
      },
      {
        id: 'kvkk',
        label: 'Privacy & GDPR',
        body: 'Your contact and address details are processed solely to dispatch verified cleaning specialists, provide live status updates, and issue receipts. We never sell or share personal data with third parties.',
      },
      {
        id: 'cancel',
        label: 'Cancellation',
        body: 'Cancellations and rescheduling are completely free up to 24 hours before your visit. Any missed detail reported within 24 hours receives a complimentary touch-up.',
      },
      {
        id: 'distance',
        label: 'Service Agreement',
        body: 'HEPA-14 filtration equipment, 140°C steam units, and botanical solutions are brought by our crew at no additional cost.',
      },
    ],
  },
  pl: {
    title: 'Informacje Prawne',
    tabs: [
      {
        id: 'terms',
        label: 'Regulamin',
        body: 'Wszystkie rezerwacje RELAXAX realizowane są w ramach protokołu 48 punktów higieny i pełnego ubezpieczenia. Płatność następuje dopiero po zakończeniu i odbiorze usługi.',
      },
      {
        id: 'kvkk',
        label: 'RODO / Prywatność',
        body: 'Twoje dane kontaktowe i adresowe służą wyłącznie do realizacji wizyty zespołu, aktualizacji statusu oraz wystawienia faktury VAT.',
      },
      {
        id: 'cancel',
        label: 'Anulowanie',
        body: 'Bezpłatne odwołanie lub zmiana terminu do 24 godzin przed wizytą. Gwarancja bezpłatnej poprawki w ciągu 24 godzin.',
      },
      {
        id: 'distance',
        label: 'Umowa Usługi',
        body: 'Odkurzacze HEPA-14, parownice 140°C i roślinne środki czystości są zawsze wliczone w cenę.',
      },
    ],
  },
  de: {
    title: 'Rechtliche Hinweise',
    tabs: [
      {
        id: 'terms',
        label: 'Nutzungsbedingungen',
        body: 'Alle RELAXAX-Buchungen erfolgen nach dem 48-Punkte-Hygieneprotokoll mit umfassendem Versicherungsschutz. Keine Vorkasse erforderlich — Zahlung erst nach Abnahme.',
      },
      {
        id: 'kvkk',
        label: 'Datenschutz',
        body: 'Ihre Daten werden ausschließlich für die Einsatzplanung, Live-Benachrichtigungen und Rechnungsstellung verarbeitet und niemals an Dritte verkauft.',
      },
      {
        id: 'cancel',
        label: 'Stornierung',
        body: 'Kostenlose Stornierung oder Umbuchung bis 24 Stunden vor dem Termin sowie 24-Stunden-Nachbesserungsgarantie.',
      },
      {
        id: 'distance',
        label: 'Dienstvertrag',
        body: 'HEPA-14-Geräte, 140°C-Dampftechnik und pflanzliche Reinigungsmittel sind im Preis enthalten.',
      },
    ],
  },
};

export const EXTRA_UI_COPY = {
  tr: {
    tabExplore: 'Keşfet',
    tabTrack: 'Canlı Takip',
    tabCalc: 'Hesapla',
    tabAccount: 'Hesabım',
    vipTitle: 'VIP & Kurumsal Teklif',
    vipLead: 'Özel villalar, rezidanslar ve ofisler için kişiye özel operasyon planı oluşturuyoruz.',
    vipSuccess: 'Talebiniz alındı! VIP Concierge ekibimiz en kısa sürede dönüş yapacaktır.',
    vipBtn: 'TEKLİF TALEBİNİ GÖNDER',
    certBadge: 'DOĞRULANMIŞ DİJİTAL HİJYEN SERTİFİKASI',
    certTitle: '48 Nokta Kusursuz Teslim Raporu',
    certScoreLabel: 'DENETİM SKORU',
    certNoLabel: 'SERTİFİKA NO',
    certTeamLabel: 'UZMAN EKİP',
    certTechLabel: 'TEKNOLOJİ',
    certTechVal: 'HEPA-14 · 140°C Buhar · pH-Nötr',
    certVerified: 'Onaylandı',
    closeBtn: 'KAPAT',
    selectCityPrompt: 'Şehir & İlçe Seçimi',
    noSavedAddresses: 'Henüz kayıtlı adresiniz yok.',
    trackShort: 'TAKİP',
    selectShort: 'SEÇ',
    memberDefault: 'RELAXAX Üyesi',
    offlineLoginOk: 'Hesabınız yerel oturumla açıldı.',
    loginSuccess: 'Hoş geldiniz!',
    logoutSuccess: 'Oturum kapatıldı.',
    addressAdded: 'Adres kaydedildi.',
    addressSelected: 'Adres hesaplayıcıya aktarıldı.',
    langSwitched: 'Dil güncellendi',
    drawerTitle: 'GEZİNTİ',
    waChatBtn: 'WhatsApp Canlı Destek',
    totalBarLabel: 'TAHMİNİ TUTAR',
  },
  en: {
    tabExplore: 'Explore',
    tabTrack: 'Live Track',
    tabCalc: 'Quote',
    tabAccount: 'Account',
    vipTitle: 'VIP & Corporate Proposal',
    vipLead: 'Tailored operational schedules for villas, residences, studios, and corporate offices.',
    vipSuccess: 'Inquiry received! Our VIP Concierge team will contact you shortly.',
    vipBtn: 'SEND PROPOSAL REQUEST',
    certBadge: 'VERIFIED DIGITAL HYGIENE CERTIFICATE',
    certTitle: '48-Point Flawless Handover Report',
    certScoreLabel: 'AUDIT SCORE',
    certNoLabel: 'CERTIFICATE ID',
    certTeamLabel: 'VERIFIED CREW',
    certTechLabel: 'EQUIPMENT',
    certTechVal: 'HEPA-14 · 140°C Steam · pH-Neutral',
    certVerified: 'Verified',
    closeBtn: 'CLOSE',
    selectCityPrompt: 'City & District',
    noSavedAddresses: 'No saved addresses yet.',
    trackShort: 'TRACK',
    selectShort: 'USE',
    memberDefault: 'RELAXAX Member',
    offlineLoginOk: 'Signed in locally.',
    loginSuccess: 'Welcome back!',
    logoutSuccess: 'Signed out.',
    addressAdded: 'Address saved.',
    addressSelected: 'Address applied to calculator.',
    langSwitched: 'Language updated',
    drawerTitle: 'NAVIGATION',
    waChatBtn: 'WhatsApp Live Support',
    totalBarLabel: 'ESTIMATED TOTAL',
  },
  pl: {
    tabExplore: 'Odkryj',
    tabTrack: 'Śledzenie',
    tabCalc: 'Kalkulator',
    tabAccount: 'Konto',
    vipTitle: 'Oferta VIP i Dla Firm',
    vipLead: 'Indywidualny harmonogram dla willi, apartamentów, klinik i nowoczesnych biur.',
    vipSuccess: 'Zgłoszenie przyjęte! Nasz zespół Concierge wkrótce się z Tobą skontaktuje.',
    vipBtn: 'WYŚLIJ ZAPYTANIE',
    certBadge: 'ZWERYFIKOWANY CERTYFIKAT HIGIENY',
    certTitle: 'Raport Odbioru 48 Punktów',
    certScoreLabel: 'WYNIK AUDYTU',
    certNoLabel: 'NR CERTYFIKATU',
    certTeamLabel: 'ZESPÓŁ',
    certTechLabel: 'TECHNOLOGIA',
    certTechVal: 'HEPA-14 · Para 140°C · pH-Neutral',
    certVerified: 'Zatwierdzone',
    closeBtn: 'ZAMKNIJ',
    selectCityPrompt: 'Miasto i Dzielnica',
    noSavedAddresses: 'Brak zapisanych adresów.',
    trackShort: 'ŚLEDŹ',
    selectShort: 'UŻYJ',
    memberDefault: 'Klient RELAXAX',
    offlineLoginOk: 'Zalogowano lokalnie.',
    loginSuccess: 'Witamy ponownie!',
    logoutSuccess: 'Wylogowano.',
    addressAdded: 'Adres zapisany.',
    addressSelected: 'Adres dodany do kalkulatora.',
    langSwitched: 'Język zmieniony',
    drawerTitle: 'NAWIGACJA',
    waChatBtn: 'Wsparcie WhatsApp',
    totalBarLabel: 'SZACOWANA CENA',
  },
  de: {
    tabExplore: 'Entdecken',
    tabTrack: 'Live-Status',
    tabCalc: 'Rechner',
    tabAccount: 'Konto',
    vipTitle: 'VIP & Firmenangebot',
    vipLead: 'Maßgeschneiderte Reinigungspläne für Villen, Residenzen, Praxen und Büros.',
    vipSuccess: 'Anfrage erhalten! Unser VIP-Concierge meldet sich in Kürze bei Ihnen.',
    vipBtn: 'ANGEBOT ANFORDERN',
    certBadge: 'VERIFIZIERTES HYGIENEZERTIFIKAT',
    certTitle: '48-Punkte-Übergabebericht',
    certScoreLabel: 'PRÜFWERT',
    certNoLabel: 'ZERTIFIKAT-NR.',
    certTeamLabel: 'FACHKRÄFTE',
    certTechLabel: 'TECHNIK',
    certTechVal: 'HEPA-14 · 140°C Dampf · pH-Neutral',
    certVerified: 'Geprüft',
    closeBtn: 'SCHLIESSEN',
    selectCityPrompt: 'Stadt & Bezirk',
    noSavedAddresses: 'Noch keine Adressen gespeichert.',
    trackShort: 'STATUS',
    selectShort: 'WÄHLEN',
    memberDefault: 'RELAXAX Mitglied',
    offlineLoginOk: 'Lokal angemeldet.',
    loginSuccess: 'Willkommen zurück!',
    logoutSuccess: 'Abgemeldet.',
    addressAdded: 'Adresse gespeichert.',
    addressSelected: 'Adresse in den Rechner übernommen.',
    langSwitched: 'Sprache aktualisiert',
    drawerTitle: 'NAVIGATION',
    waChatBtn: 'WhatsApp Live-Support',
    totalBarLabel: 'GESCHÄTZTER PREIS',
  },
};
