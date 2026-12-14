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
  User,
  Sparkles,
} from 'lucide-react-native';

import { COLORS, FONTS, RADII, SHADOWS } from './src/theme';
import { calculateQuote, formatMoney } from './src/data/pricing';
import { getCityById } from './src/data/cities';
import { getDict } from './src/data/translations';
import {
  EXTRA_UI_COPY,
  evaluatePromoCode,
  getDefaultDateISO,
  storageGet,
  storageRemove,
  storageSet,
} from './src/utils/api';

import AppHeader from './src/components/AppHeader';
import {
  AssistantModal,
  CertificateModal,
  DrawerModal,
  LanguageModal,
  LegalModal,
  VipModal,
} from './src/components/Modals';
import ExploreScreen from './src/screens/ExploreScreen';
import LiveTrackScreen from './src/screens/LiveTrackScreen';
import CalculatorScreen from './src/screens/CalculatorScreen';
import AccountScreen from './src/screens/AccountScreen';

const STORAGE_KEYS = {
  lang: 'relaxax_mobile_lang',
  user: 'relaxax_user_session_v2',
  orders: 'relaxax_orders',
  addresses: 'relaxax_saved_addresses_v2',
};

function AppShell() {
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState(() => storageGet(STORAGE_KEYS.lang, 'tr') || 'tr');
  const [activeTab, setActiveTab] = useState('explore'); // 'explore' | 'track' | 'calc' | 'account'
  const [exploreScrollTarget, setExploreScrollTarget] = useState(null);
  const [pendingTrackCode, setPendingTrackCode] = useState(null);

  const [user, setUser] = useState(() => storageGet(STORAGE_KEYS.user, null));
  const [recentOrders, setRecentOrders] = useState(() => {
    const list = storageGet(STORAGE_KEYS.orders, []);
    return Array.isArray(list) ? list : [];
  });
  const [savedAddresses, setSavedAddresses] = useState(() => {
    const raw = storageGet(STORAGE_KEYS.addresses, []);
    return Array.isArray(raw) ? raw : [];
  });

  const [booking, setBooking] = useState(() => {
    const initialCity = getCityById(lang === 'pl' ? 'Warszawa' : 'Istanbul');
    return {
      customerType: 'personal',
      service: 'standart',
      rooms: 2,
      baths: 1,
      sqm: 105,
      villa: false,
      frequency: 'once',
      extras: [],
      scent: 'white_tea',
      petFriendly: false,
      babySafe: false,
      cityId: initialCity.id,
      district: initialCity.districts[0],
      date: getDefaultDateISO(),
      time: '10:30',
      name: user?.name || '',
      phone: user?.phone || '',
      email: user?.email || '',
      address: '',
      notes: '',
      companyName: '',
      taxOffice: '',
      taxNumber: '',
      promo: null,
      consent: true,
    };
  });

  // Modals state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [legalModalState, setLegalModalState] = useState({ open: false, tab: 'terms' });
  const [assistantOpen, setAssistantOpen] = useState(false);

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

    // Mirror web logic: PL -> Warszawa (PLN), switching away from PL resets Warszawa -> Istanbul (TRY)
    if (nextLang === 'pl' && booking.cityId !== 'Warszawa') {
      handleSelectCity('Warszawa', true);
    } else if (nextLang !== 'pl' && booking.cityId === 'Warszawa') {
      handleSelectCity('Istanbul', true);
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

  const handleLoginSuccess = (safeUser) => {
    setUser(safeUser);
    storageSet(STORAGE_KEYS.user, safeUser);
    updateBooking({
      name: booking.name || safeUser.name,
      email: booking.email || safeUser.email,
      phone: booking.phone || safeUser.phone,
    });
  };

  const handleLogout = () => {
    setUser(null);
    storageRemove(STORAGE_KEYS.user);
  };

  const handleAddAddress = (addr) => {
    setSavedAddresses((prev) => {
      const next = [addr, ...prev.filter((a) => a !== addr)].slice(0, 10);
      storageSet(STORAGE_KEYS.addresses, next);
      return next;
    });
  };

  const handleRemoveAddress = (idx) => {
    setSavedAddresses((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      storageSet(STORAGE_KEYS.addresses, next);
      return next;
    });
  };

  const handleApplyAssistantPromo = async (code) => {
    const subtotal = quote.grossTotal - quote.frequencyDiscount;
    const res = await evaluatePromoCode(code, currency, lang, subtotal);
    if (res && res.valid) {
      updateBooking({ promo: res });
      showToast(`${res.code} — ${dict.booking.promoApplied}`, 'success');
    }
  };

  const isDarkTab = activeTab === 'calc';
  const anyModalOpen =
    drawerOpen ||
    langModalOpen ||
    certModalOpen ||
    vipModalOpen ||
    legalModalState.open ||
    assistantOpen;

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

      {/* TOP HEADER */}
      <AppHeader
        lang={lang}
        dict={dict}
        user={user}
        drawerOpen={drawerOpen}
        darkMode={isDarkTab}
        onPressBrand={() => {
          setActiveTab('explore');
          setExploreScrollTarget('top');
        }}
        onPressLang={() => setLangModalOpen(true)}
        onPressAccount={() => setActiveTab('account')}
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
            onSelectService={(svcId) => {
              updateBooking({ service: svcId });
              setActiveTab('calc');
            }}
            onSelectPackage={(freqId) => {
              updateBooking({ frequency: freqId });
              setActiveTab('calc');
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

        {activeTab === 'account' && (
          <AccountScreen
            lang={lang}
            dict={dict}
            user={user}
            recentOrders={recentOrders}
            savedAddresses={savedAddresses}
            onLoginSuccess={handleLoginSuccess}
            onLogout={handleLogout}
            onAddAddress={handleAddAddress}
            onRemoveAddress={handleRemoveAddress}
            onSelectAddress={(addr) => {
              updateBooking({ address: addr });
              setActiveTab('calc');
            }}
            onTrackOrder={(code) => {
              setPendingTrackCode(code);
              setActiveTab('track');
            }}
            onOpenLang={() => setLangModalOpen(true)}
            onOpenVip={() => setVipModalOpen(true)}
            onOpenCert={() => setCertModalOpen(true)}
            onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
            onShowToast={showToast}
          />
        )}
      </View>

      {/* FLOATING ASSISTANT FAB (Hidden whenever any modal or drawer is open!) */}
      {!anyModalOpen && (
        <TouchableOpacity
          style={[
            styles.fabBtn,
            { bottom: 72 + Math.max(insets.bottom, 6) },
            isDarkTab ? styles.fabDark : styles.fabLight,
          ]}
          onPress={() => setAssistantOpen(true)}
          activeOpacity={0.86}
          accessibilityRole="button"
          accessibilityLabel={dict.contact.voiceFab}
        >
          <Sparkles size={15} color={isDarkTab ? COLORS.calcBg : '#fde68a'} />
          <Text
            style={[
              styles.fabText,
              { color: isDarkTab ? COLORS.calcBg : COLORS.bg },
            ]}
          >
            {dict.contact.voiceFab}
          </Text>
        </TouchableOpacity>
      )}

      {/* BOTTOM NAVIGATION BAR */}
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
          { id: 'account', label: ui.tabAccount, Icon: User },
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
                <Icon size={19} color={active ? activeColor : idleColor} strokeWidth={active ? 2.3 : 1.8} />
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
          if (tab === 'explore' && section) {
            setExploreScrollTarget(section);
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

      <AssistantModal
        visible={assistantOpen}
        lang={lang}
        dict={dict}
        onClose={() => setAssistantOpen(false)}
        onApplyPromo={handleApplyAssistantPromo}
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
    maxWidth: Platform.OS === 'web' ? 520 : undefined,
    alignSelf: 'center',
  },
  mainBody: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    top: 66,
    left: 16,
    right: 16,
    zIndex: 90,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.tile,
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

  fabBtn: {
    position: 'absolute',
    right: 14,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 40,
    borderRadius: RADII.pill,
    ...SHADOWS.card,
  },
  fabLight: {
    backgroundColor: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  fabDark: {
    backgroundColor: COLORS.calcGold,
    borderWidth: 1,
    borderColor: COLORS.calcGoldLight,
  },
  fabText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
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
    left: 15,
    paddingHorizontal: 5,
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
    fontSize: 11,
  },
});
