// ============================================================================
// RELAXAX — Hafif ve Hatasız Sesli Asistan & Hızlı Yardım HUD
// ============================================================================

import { escapeHTML } from './ui.js';

const RESPONSES = {
  tr: {
    welcome: 'Merhaba! Fiyatlar, 48 nokta hijyen protokolü, şehirlerimiz veya indirim kodları hakkında soru sorabilirsiniz.',
    prices: 'Standart temizlik İstanbul’da ₺1.850, Varşova’da 219 zł’den başlar. HEPA-14 süpürge ve tüm organik malzemeler ücretsiz dahildir.',
    promo: 'İlk randevunuzda HOSGELDIN (₺250 / 35 zł) veya RELAX10 (%10) kodunu hesaplayıcıdaki kupon alanına uygulayabilirsiniz.',
    cities: 'Türkiye’de 9 şehirde (İstanbul, Ankara, İzmir, Antalya, Bursa, Kocaeli, Sakarya, Balıkesir, Samsun) ve Polonya’da Varşova’da aktifiz.',
    payment: 'Ön ödeme veya kredi kartı gerekmez. Ödemeyi temizlik bittikten ve evinizi onayladıktan sonra nakit ya da havale ile yaparsınız.',
    fallback: 'Size hemen yardımcı olayım — yukarıdaki hesaplayıcıdan 60 saniyede net fiyat çıkarabilir veya WhatsApp hattımızdan (+90 546 647 90 04) yazabilirsiniz.',
  },
  en: {
    welcome: 'Hello! Ask me about pricing, our 48-point hygiene protocol, active cities, or promo codes.',
    prices: 'Standard care starts at ₺1,850 in Turkey and 219 zł in Warsaw. HEPA-14 vacuums and botanical supplies are included free.',
    promo: 'Use code RELAX10 (10% off) or HOSGELDIN inside the calculator summary box.',
    cities: 'We operate across 9 major cities in Turkey plus Warsaw, Poland.',
    payment: 'No prepayment or credit card required. Pay via cash or bank transfer only after inspecting the finished clean.',
    fallback: 'You can calculate your exact price in 60 seconds above or message us directly on WhatsApp (+90 546 647 90 04).',
  },
  pl: {
    welcome: 'Cześć! Zapytaj o ceny, protokół 48 punktów, dzielnice Warszawy lub kody rabatowe.',
    prices: 'Sprzątanie standardowe w Warszawie zaczyna się od 219 zł. Odkurzacz HEPA-14 i środki są w cenie.',
    promo: 'Wpisz kod WARSZAWA15 (-15%) lub RELAX10 (-10%) w polu kodu rabatowego w kalkulatorze.',
    cities: 'Działamy w całej Warszawie (16 dzielnic) oraz w 9 miastach Turcji.',
    payment: 'Bez przedpłaty i karty. Płatność gotówką lub przelewem następuje dopiero po odbiorze.',
    fallback: 'Oblicz cenę w kalkulatorze powyżej lub napisz do nas na WhatsApp (+90 546 647 90 04).',
  },
  de: {
    welcome: 'Hallo! Fragen Sie nach Preisen, dem 48-Punkte-Protokoll, Städten oder Gutscheincodes.',
    prices: 'Standardreinigung startet ab ₺1.850 bzw. 219 zł — inklusive HEPA-14 und pflanzlicher Mittel.',
    promo: 'Nutzen Sie den Code RELAX10 (10 % Rabatt) direkt im Rechner.',
    cities: 'Wir sind in 9 Städten der Türkei sowie in Warschau aktiv.',
    payment: 'Keine Vorkasse oder Kreditkarte nötig — Zahlung erst nach erfolgreicher Abnahme.',
    fallback: 'Berechnen Sie Ihren Preis direkt im Rechner oder schreiben Sie uns auf WhatsApp.',
  },
};

export function initVoiceAssistant({ getLang, onApplyPromo }) {
  const fab = document.getElementById('voiceFabBtn');
  const hud = document.getElementById('voiceHud');
  const closeBtn = document.getElementById('voiceCloseBtn');
  const micBtn = document.getElementById('voiceMicBtn');
  const replyEl = document.getElementById('voiceReplyBox');
  const chipsWrap = document.getElementById('voiceQuickChips');

  if (!fab || !hud) return;

  let listening = false;
  let recognition = null;

  function getCopy() {
    return RESPONSES[getLang()] || RESPONSES.tr;
  }

  function showReply(text) {
    if (replyEl) replyEl.textContent = text;
  }

  function handleTopic(topic) {
    const copy = getCopy();
    const map = {
      prices: copy.prices,
      promo: copy.promo,
      cities: copy.cities,
      payment: copy.payment,
    };
    showReply(map[topic] || copy.fallback);
    if (topic === 'promo') {
      const code = getLang() === 'pl' ? 'WARSZAWA15' : 'RELAX10';
      onApplyPromo?.(code);
    }
  }

  function handleTranscript(raw) {
    const t = String(raw || '').toLowerCase();
    if (t.includes('fiyat') || t.includes('kaç') || t.includes('price') || t.includes('cen') || t.includes('preis')) {
      handleTopic('prices');
    } else if (t.includes('kupon') || t.includes('indirim') || t.includes('promo') || t.includes('rabat')) {
      handleTopic('promo');
    } else if (t.includes('şehir') || t.includes('nerede') || t.includes('warsz') || t.includes('city') || t.includes('stadt')) {
      handleTopic('cities');
    } else if (t.includes('ödeme') || t.includes('kart') || t.includes('pay') || t.includes('płat')) {
      handleTopic('payment');
    } else {
      showReply(getCopy().fallback);
    }
  }

  fab.addEventListener('click', () => {
    const willOpen = hud.hidden;
    hud.hidden = !willOpen;
    fab.setAttribute('aria-expanded', String(willOpen));
    if (willOpen && replyEl && !replyEl.dataset.touched) {
      showReply(getCopy().welcome);
    }
  });

  closeBtn?.addEventListener('click', () => {
    hud.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    if (recognition && listening) {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    }
  });

  chipsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-vtopic]');
    if (!btn) return;
    if (replyEl) replyEl.dataset.touched = '1';
    handleTopic(btn.dataset.vtopic);
  });

  const MIC_COPY = {
    tr: {
      unsupported: 'Tarayıcınız mikrofonla ses tanımayı desteklemiyor; aşağıdaki hızlı sorulardan birine dokunabilirsiniz.',
      listening: 'Dinliyorum... Sorunuzu söyleyebilirsiniz.',
      denied: 'Mikrofon erişimi verilmedi; aşağıdaki hızlı başlıklardan bilgi alabilirsiniz.',
    },
    en: {
      unsupported: 'Your browser does not support voice recognition; tap any quick topic below.',
      listening: 'Listening... Please speak your question.',
      denied: 'Microphone permission was denied; tap any quick topic below.',
    },
    pl: {
      unsupported: 'Twoja przeglądarka nie obsługuje rozpoznawania mowy; wybierz temat poniżej.',
      listening: 'Słucham... Zadaj pytanie.',
      denied: 'Brak dostępu do mikrofonu; wybierz jeden z szybkich tematów poniżej.',
    },
    de: {
      unsupported: 'Ihr Browser unterstützt keine Spracherkennung; wählen Sie ein Thema unten.',
      listening: 'Ich höre zu... Stellen Sie Ihre Frage.',
      denied: 'Mikrofonzugriff verweigert; nutzen Sie die Schnellthemen unten.',
    },
  };

  function getMicCopy() {
    return MIC_COPY[getLang()] || MIC_COPY.tr;
  }

  micBtn?.addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showReply(getMicCopy().unsupported);
      return;
    }

    if (listening && recognition) {
      recognition.stop();
      return;
    }

    recognition = new SR();
    const langMap = { tr: 'tr-TR', en: 'en-US', pl: 'pl-PL', de: 'de-DE' };
    recognition.lang = langMap[getLang()] || 'tr-TR';
    recognition.interimResults = false;

    recognition.onstart = () => {
      listening = true;
      micBtn.classList.add('is-listening');
      showReply(getMicCopy().listening);
    };
    recognition.onresult = (ev) => {
      const said = ev.results?.[0]?.[0]?.transcript || '';
      if (replyEl) replyEl.dataset.touched = '1';
      if (said) {
        replyEl.innerHTML = `<span class="rx-voice-said">“${escapeHTML(said)}”</span><br/>`;
        const before = replyEl.innerHTML;
        handleTranscript(said);
        replyEl.innerHTML = before + escapeHTML(replyEl.textContent);
      }
    };
    recognition.onerror = () => {
      showReply(getMicCopy().denied);
    };
    recognition.onend = () => {
      listening = false;
      micBtn.classList.remove('is-listening');
    };

    try {
      recognition.start();
    } catch {
      listening = false;
    }
  });

  return {
    syncCopy() {
      if (replyEl && !replyEl.dataset.touched) {
        showReply(getCopy().welcome);
      }
    },
  };
}
