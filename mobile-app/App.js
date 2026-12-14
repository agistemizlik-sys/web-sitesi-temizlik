import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Compass,
  Radio,
  Calculator,
  MessageCircle,
} from 'lucide-react-native';

import { COLORS, FONTS, RADII, SHADOWS } from './src/theme';
import { calculateQuote, formatMoney } from './src/data/pricing';
import { buildWhatsAppUrl, getCityById } from './src/data/cities';
import { getDict } from './src/data/translations';
import {
  EXTRA_UI_COPY,
  getDefaultDateISO,
  openExternalUrl,
  storageGet,
  storageSet,
} from './src/utils/api';

import AppHeader from './src/components/AppHeader';
import {
  CertificateModal,
  DrawerModal,
  IntroVideoModal,
  LanguageModal,
  LegalModal,
  VipModal,
} from './src/components/Modals';
import ExploreScreen from './src/screens/ExploreScreen';
import LiveTrackScreen from './src/screens/LiveTrackScreen';
import CalculatorScreen from './src/screens/CalculatorScreen';

const STORAGE_KEYS = {
  lang: 'relaxax_mobile_lang',
  orders: 'relaxax_orders',
};

function AppShell() {
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState(() => storageGet(STORAGE_KEYS.lang, 'tr') || 'tr');
  const [activeTab, setActiveTab] = useState('explore'); // 'explore' | 'track' | 'calc'
  const [heroInView, setHeroInView] = useState(true);
  const [exploreScrollTarget, setExploreScrollTarget] = useState(null);
  const [pendingTrackCode, setPendingTrackCode] = useState(null);

  const [recentOrders, setRecentOrders] = useState(() => {
    const list = storageGet(STORAGE_KEYS.orders, []);
    return Array.isArray(list) ? list : [];
  });

  const [booking, setBooking] = useState(() => {
    const initialCity = getCityById(lang === 'pl' ? 'Warszawa' : 'Izmir');
    return {
      customerType: 'personal',
      service: 'standart',
      rooms: 2,
      baths: 1,
      sqm: 105,
      villa: false,
      frequency: 'once',
      extras: [],
      extraQuantities: {},
      scent: 'white_tea',
      petFriendly: false,
      babySafe: false,
      cityId: initialCity.id,
      district: initialCity.districts[0],
      date: getDefaultDateISO(),
      time: '10:30',
      name: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      companyName: '',
      taxOffice: '',
      taxNumber: '',
      promo: null,
      consent: true,
    };
  });

  // Modals state (No login modal, no voice assistant modal)
  const [introOpen, setIntroOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [legalModalState, setLegalModalState] = useState({ open: false, tab: 'terms' });

  // Toast state
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const dict = useMemo(() => getDict(lang), [lang]);
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;
  const activeCity = useMemo(() => getCityById(booking.cityId), [booking.cityId]);
  const currency = activeCity.currency;

  const quote = useMemo(
    () =>
      calculateQuote({
        service: booking.service,
        rooms: booking.rooms,
        baths: booking.baths,
        sqm: booking.sqm,
        villa: booking.villa,
        frequency: booking.frequency,
        extras: booking.extras,
        extraQuantities: booking.extraQuantities,
        currency,
        promo: booking.promo,
      }),
    [
      booking.service,
      booking.rooms,
      booking.baths,
      booking.sqm,
      booking.villa,
      booking.frequency,
      booking.extras,
      booking.extraQuantities,
      currency,
      booking.promo,
    ],
  );

  // Inject editorial Google Fonts on Expo Web for 1:1 visual parity with relaxax.com
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = dict.metaTitle;
    if (!document.getElementById('relaxax-web-fonts')) {
      const link = document.createElement('link');
      link.id = 'relaxax-web-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,600;0,6..96,700;1,6..96,600&family=Hanken+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap';
      document.head.appendChild(link);
    }
    document.body.style.backgroundColor = activeTab === 'calc' ? COLORS.calcBg : COLORS.bg;
    document.body.style.margin = '0';
  }, [dict.metaTitle, activeTab]);

  const showToast = (text, kind = 'info') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, kind });
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const updateBooking = (patch) => {
    setBooking((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectCity = (cityId, silent = false) => {
    const c = getCityById(cityId);
    setBooking((prev) => ({
      ...prev,
      cityId: c.id,
      district: c.districts[0],
      promo: prev.promo && getCityById(prev.cityId).currency !== c.currency ? null : prev.promo,
    }));
    if (!silent) {
      showToast(`${c.name[lang] || c.name.tr} ${dict.booking.citySelectedSuffix}`, 'success');
    }
  };

  const handleSelectLanguage = (nextLang) => {
    setLang(nextLang);
    storageSet(STORAGE_KEYS.lang, nextLang);

    // Mirror web logic: PL -> Warszawa (PLN), switching away from PL resets PL cities -> Izmir (TRY)
    if (nextLang === 'pl' && booking.cityId !== 'Warszawa' && booking.cityId !== 'Krakow') {
      handleSelectCity('Warszawa', true);
    } else if (nextLang !== 'pl' && (booking.cityId === 'Warszawa' || booking.cityId === 'Krakow')) {
      handleSelectCity('Izmir', true);
    }
    const nextUi = EXTRA_UI_COPY[nextLang] || EXTRA_UI_COPY.tr;
    showToast(`${nextUi.langSwitched}: ${nextLang.toUpperCase()}`, 'info');
  };

  const handleOrderCreated = (orderRecord) => {
    setRecentOrders((prev) => {
      const next = [orderRecord, ...prev.filter((x) => x.orderCode !== orderRecord.orderCode)].slice(
        0,
        20,
      );
      storageSet(STORAGE_KEYS.orders, next);
      return next;
    });
  };

  const handleOpenLiveSupport = () => {
    const greeting =
      lang === 'pl'
        ? 'Cześć RELAXAX, proszę o wsparcie na żywo.'
        : lang === 'de'
          ? 'Hallo RELAXAX, ich benötige Live-Support.'
          : lang === 'en'
            ? 'Hello RELAXAX, I would like live support.'
            : 'Merhaba RELAXAX, canlı destek almak istiyorum.';
    openExternalUrl(buildWhatsAppUrl(greeting));
  };

  const isDarkTab = activeTab === 'calc';
  const anyModalOpen =
    introOpen ||
    drawerOpen ||
    langModalOpen ||
    certModalOpen ||
    vipModalOpen ||
    legalModalState.open;

  return (
    <SafeAreaView
      style={[
        styles.safeRoot,
        { backgroundColor: isDarkTab ? COLORS.calcBg : COLORS.bg },
      ]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar
        style={isDarkTab ? 'light' : 'dark'}
        backgroundColor={isDarkTab ? COLORS.calcBg : COLORS.bg}
      />

      {/* TOP HEADER (Clean: Brand + Language + MENÜ, floats transparently over full-screen hero) */}
      <AppHeader
        lang={lang}
        dict={dict}
        drawerOpen={drawerOpen}
        darkMode={isDarkTab}
        overHero={activeTab === 'explore' && heroInView}
        onPressBrand={() => {
          setActiveTab('explore');
          setHeroInView(true);
          setExploreScrollTarget('top');
        }}
        onPressLang={() => setLangModalOpen(true)}
        onToggleDrawer={() => setDrawerOpen((o) => !o)}
      />

      {/* TOAST BANNER */}
      {toast && (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            toast.kind === 'error'
              ? styles.toastError
              : toast.kind === 'success'
                ? styles.toastSuccess
                : styles.toastInfo,
          ]}
        >
          <Text style={styles.toastText}>{toast.text}</Text>
        </View>
      )}

      {/* MAIN SCREEN BODY */}
      <View style={styles.mainBody}>
        {activeTab === 'explore' && (
          <ExploreScreen
            lang={lang}
            dict={dict}
            activeCityId={booking.cityId}
            currency={currency}
            scrollTarget={exploreScrollTarget}
            onClearScrollTarget={() => setExploreScrollTarget(null)}
            onHeroPresenceChange={setHeroInView}
            onSelectService={(svcId) => {
              updateBooking({ service: svcId });
              setActiveTab('calc');
            }}
            onSelectPackage={(freqId) => {
              updateBooking({ frequency: freqId });
              setActiveTab('calc');
            }}
            onSelectCountry={(countryCode) => {
              handleSelectCity(countryCode === 'PL' ? 'Warszawa' : 'Izmir', true);
            }}
            onSelectCity={(cityId) => {
              handleSelectCity(cityId);
              setActiveTab('calc');
            }}
            onGoCalculator={() => setActiveTab('calc')}
            onOpenVip={() => setVipModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'track' && (
          <LiveTrackScreen
            lang={lang}
            dict={dict}
            recentOrders={recentOrders}
            pendingTrackCode={pendingTrackCode}
            onConsumeTrackCode={() => setPendingTrackCode(null)}
            onOpenCert={() => setCertModalOpen(true)}
          />
        )}

        {activeTab === 'calc' && (
          <CalculatorScreen
            lang={lang}
            dict={dict}
            booking={booking}
            quote={quote}
            onUpdateBooking={updateBooking}
            onSelectCity={handleSelectCity}
            onOrderCreated={handleOrderCreated}
            onGoTrackCode={(code) => {
              setPendingTrackCode(code);
              setActiveTab('track');
            }}
            onOpenCert={() => setCertModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
            onShowToast={showToast}
          />
        )}
      </View>

      {/* DIRECT LIVE SUPPORT FAB (Replaces Voice Assistant — Hidden while modals/drawer open) */}
      {!anyModalOpen && (
        <TouchableOpacity
          style={[
            styles.supportFab,
            { bottom: 72 + Math.max(insets.bottom, 6) },
          ]}
          onPress={handleOpenLiveSupport}
          activeOpacity={0.86}
          accessibilityRole="button"
          accessibilityLabel={dict.contact.liveSupport}
        >
          <View style={styles.supportDot} />
          <MessageCircle size={15} color="#ffffff" />
          <Text style={styles.supportFabText}>{dict.contact.liveSupport}</Text>
        </TouchableOpacity>
      )}

      {/* CLEAN 3-TAB BOTTOM NAVIGATION BAR (Keşfet · Canlı Takip · Hesapla) */}
      <View
        style={[
          styles.tabBar,
          {
            paddingBottom: Math.max(insets.bottom, 8),
            backgroundColor: isDarkTab ? 'rgba(7, 11, 20, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            borderTopColor: isDarkTab ? 'rgba(251, 191, 36, 0.28)' : COLORS.line,
          },
        ]}
      >
        {[
          { id: 'explore', label: ui.tabExplore, Icon: Compass },
          { id: 'track', label: ui.tabTrack, Icon: Radio },
          {
            id: 'calc',
            label: ui.tabCalc,
            Icon: Calculator,
            badge: formatMoney(quote.total, currency),
          },
        ].map(({ id, label, Icon, badge }) => {
          const active = activeTab === id;
          const activeColor = isDarkTab ? COLORS.calcGold : COLORS.gold2;
          const idleColor = isDarkTab ? COLORS.calcDim : COLORS.ink3;
          return (
            <TouchableOpacity
              key={id}
              style={styles.tabItem}
              onPress={() => setActiveTab(id)}
              activeOpacity={0.78}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <View style={styles.tabIconWrap}>
                <Icon
                  size={19}
                  color={active ? activeColor : idleColor}
                  strokeWidth={active ? 2.3 : 1.8}
                />
                {badge && (
                  <View
                    style={[
                      styles.priceBadge,
                      active
                        ? { backgroundColor: COLORS.calcGold }
                        : { backgroundColor: COLORS.ink },
                    ]}
                  >
                    <Text
                      style={[
                        styles.priceBadgeText,
                        { color: active ? COLORS.calcBg : '#fde68a' },
                      ]}
                      numberOfLines={1}
                    >
                      {badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? activeColor : idleColor, fontWeight: active ? '700' : '600' },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* MODALS & DRAWER */}
      <DrawerModal
        visible={drawerOpen}
        lang={lang}
        dict={dict}
        onClose={() => setDrawerOpen(false)}
        onNavigate={(tab, section) => {
          setActiveTab(tab);
          if (tab === 'explore') {
            setHeroInView(!section || section === 'top');
            if (section) setExploreScrollTarget(section);
          } else {
            setHeroInView(false);
          }
        }}
        onSelectLang={handleSelectLanguage}
        onOpenVip={() => setVipModalOpen(true)}
        onOpenCert={() => setCertModalOpen(true)}
      />

      <LanguageModal
        visible={langModalOpen}
        lang={lang}
        onSelect={handleSelectLanguage}
        onClose={() => setLangModalOpen(false)}
      />

      <CertificateModal
        visible={certModalOpen}
        lang={lang}
        dict={dict}
        onClose={() => setCertModalOpen(false)}
      />

      <VipModal
        visible={vipModalOpen}
        lang={lang}
        dict={dict}
        onClose={() => setVipModalOpen(false)}
        onShowToast={showToast}
      />

      <LegalModal
        visible={legalModalState.open}
        lang={lang}
        initialTab={legalModalState.tab}
        onClose={() => setLegalModalState((s) => ({ ...s, open: false }))}
      />

      <IntroVideoModal
        visible={introOpen}
        lang={lang}
        onClose={() => setIntroOpen(false)}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  mainBody: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    top: 66,
    alignSelf: 'center',
    maxWidth: 380,
    zIndex: 90,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    ...SHADOWS.card,
  },
  toastSuccess: {
    backgroundColor: '#12261e',
    borderColor: '#34d399',
  },
  toastError: {
    backgroundColor: '#2d1212',
    borderColor: '#f87171',
  },
  toastInfo: {
    backgroundColor: '#181613',
    borderColor: COLORS.gold,
  },
  toastText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
  },

  supportFab: {
    position: 'absolute',
    right: 14,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: RADII.pill,
    backgroundColor: '#15803d',
    borderWidth: 1,
    borderColor: 'rgba(187, 247, 208, 0.4)',
    ...SHADOWS.card,
  },
  supportDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#bbf7d0',
  },
  supportFabText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#ffffff',
  },

  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 24,
  },
  priceBadge: {
    position: 'absolute',
    top: -6,
    left: 16,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    minWidth: 44,
    alignItems: 'center',
  },
  priceBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 8.5,
    fontWeight: '700',
  },
  tabLabel: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
  },
});
