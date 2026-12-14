import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Image,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Sparkles,
  Volume2,
  VolumeX,
  User,
  Building2,
  Check,
  ShieldCheck,
  Minus,
  Plus,
  Users,
  Clock,
  MessageCircle,
  Copy,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Navigation,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { MEDIA } from '../data/media';
import {
  SERVICES,
  FREQUENCIES,
  getExtrasForCustomerType,
  ROOM_PRESETS,
  formatMoney,
} from '../data/pricing';
import { CITIES, getCityById, buildWhatsAppUrl } from '../data/cities';
import {
  DEFAULT_SLOTS,
  getQuickDateISO,
  generateOrderCode,
  fetchAvailabilitySlots,
  evaluatePromoCode,
  dispatchReservation,
  copyToClipboard,
  openExternalUrl,
} from '../utils/api';

function CardBgVideo({ asset, opacity = 0.6, scrimColors, objectPosition = 'center 22%' }) {
  const uri = typeof asset === 'string' ? asset : asset?.uri || asset?.default || '';
  const colors = scrimColors || [
    'rgba(8, 13, 25, 0.48)',
    'rgba(8, 13, 25, 0.72)',
    'rgba(7, 11, 20, 0.88)',
  ];
  return (
    <View pointerEvents="none" style={styles.cardBgLayer}>
      {Platform.OS === 'web' && uri
        ? React.createElement('video', {
            src: uri,
            autoPlay: true,
            muted: true,
            loop: true,
            playsInline: true,
            style: {
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition,
              opacity,
              pointerEvents: 'none',
            },
          })
        : null}
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function formatExtraAmt(amount, currency) {
  const val = Math.max(0, Math.round(Number(amount) || 0));
  return currency === 'PLN'
    ? `${val.toLocaleString('pl-PL')} zł`
    : `${val.toLocaleString('tr-TR')} TL`;
}

export default function CalculatorScreen({
  lang,
  dict,
  booking,
  quote,
  onUpdateBooking,
  onSelectCity,
  onOrderCreated,
  onGoTrackCode,
  onOpenCert,
  onOpenLegal,
  onShowToast,
}) {
  const { width: winW } = useWindowDimensions();
  const isWide = (winW || 390) >= 820;
  const scrollRef = useRef(null);
  const stepY = useRef({});
  const [activeStepTab, setActiveStepTab] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [promoInput, setPromoInput] = useState(booking.promo?.code || '');
  const [promoInvalid, setPromoInvalid] = useState(false);
  const [slots, setSlots] = useState(
    DEFAULT_SLOTS.map((t) => ({ time: t, available: true, capacityLeft: 3 })),
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null); // { orderCode, zoneStatus, totalStr, serviceTitle }

  const activeCity = getCityById(booking.cityId);
  const currency = activeCity.currency;
  const serviceCopy = dict.services.items[booking.service] || dict.services.items.standart;

  // Keep promoInput synced when external helper applies or clears a promo
  useEffect(() => {
    if (booking.promo?.code) {
      setPromoInput(booking.promo.code);
      setPromoInvalid(false);
    } else if (!booking.promo && promoInput && !promoInvalid) {
      setPromoInput('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.promo?.code]);

  // Live availability fetch when city/date changes
  useEffect(() => {
    let alive = true;
    (async () => {
      const live = await fetchAvailabilitySlots(activeCity.id, booking.date, lang);
      if (!alive) return;
      if (live && live.length > 0) {
        setSlots(live);
        const firstOpen = live.find((s) => s.available);
        if (firstOpen && !live.some((s) => s.time === booking.time && s.available)) {
          onUpdateBooking({ time: firstOpen.time });
        }
      } else {
        setSlots(DEFAULT_SLOTS.map((t) => ({ time: t, available: true, capacityLeft: 3 })));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCity.id, booking.date, lang]);

  const jumpToStep = (num) => {
    setActiveStepTab(num);
    const y = stepY.current[num];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
    }
  };

  const extraQuantities = booking.extraQuantities || {};
  const visibleExtras = getExtrasForCustomerType(booking.customerType);

  const toggleExtra = (id) => {
    const exists = booking.extras.includes(id);
    const next = exists ? booking.extras.filter((x) => x !== id) : [...booking.extras, id];
    const nextQty = { ...extraQuantities };
    if (!exists && !nextQty[id]) nextQty[id] = 1;
    onUpdateBooking({ extras: next, extraQuantities: nextQty });
  };

  const adjustExtraQty = (id, delta) => {
    const cur = Math.max(1, Number(extraQuantities[id]) || 1);
    const nextQty = { ...extraQuantities };
    if (delta > 0) {
      nextQty[id] = Math.min(12, cur + 1);
      const nextExtras = booking.extras.includes(id) ? booking.extras : [...booking.extras, id];
      onUpdateBooking({ extras: nextExtras, extraQuantities: nextQty });
    } else if (cur > 1) {
      nextQty[id] = cur - 1;
      onUpdateBooking({ extraQuantities: nextQty });
    } else {
      nextQty[id] = 1;
      onUpdateBooking({
        extras: booking.extras.filter((x) => x !== id),
        extraQuantities: nextQty,
      });
    }
  };

  const switchCustomerType = (nextType) => {
    const allowedIds = new Set(getExtrasForCustomerType(nextType).map((x) => x.id));
    const filteredExtras = booking.extras.filter((id) => allowedIds.has(id));
    const patch = { customerType: nextType, extras: filteredExtras };
    if (nextType === 'corporate' && booking.service === 'standart') {
      patch.service = 'kurumsal';
    } else if (nextType === 'personal' && booking.service === 'kurumsal') {
      patch.service = 'standart';
    }
    onUpdateBooking(patch);
  };

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      onUpdateBooking({ promo: null });
      setPromoInvalid(false);
      return;
    }
    const subtotal = quote.grossTotal - quote.frequencyDiscount;
    const res = await evaluatePromoCode(code, currency, lang, subtotal);
    if (res && res.valid) {
      onUpdateBooking({ promo: res });
      setPromoInvalid(false);
      onShowToast?.(`${res.code} — ${dict.booking.promoApplied}`, 'success');
    } else {
      onUpdateBooking({ promo: null });
      setPromoInvalid(true);
      onShowToast?.(dict.booking.promoInvalid, 'error');
    }
  };

  const formatSummarySpace = () => {
    const r = booking.rooms;
    const b = booking.baths;
    if (lang === 'pl') {
      const rUnit = r === 1 ? 'pokój' : r < 5 ? 'pokoje' : 'pokoi';
      const bUnit = b === 1 ? 'łazienka' : b < 5 ? 'łazienki' : 'łazienek';
      return `${r} ${rUnit}, ${b} ${bUnit} · ${booking.sqm} m²`;
    }
    if (lang === 'en') {
      return `${r} ${r === 1 ? 'Room' : 'Rooms'}, ${b} ${b === 1 ? 'Bath' : 'Baths'} · ${booking.sqm} m²`;
    }
    if (lang === 'de') {
      return `${r} Zimmer, ${b} ${b === 1 ? 'Bad' : 'Bäder'} · ${booking.sqm} m²`;
    }
    return `${r}+1 · ${b} Banyo · ${booking.sqm} m²`;
  };

  const handleSubmit = async () => {
    if (
      !booking.name.trim() ||
      booking.phone.trim().length < 7 ||
      !booking.address.trim()
    ) {
      onShowToast?.(dict.booking.validationRequired, 'error');
      jumpToStep(3);
      return;
    }
    if (!booking.consent) {
      onShowToast?.(dict.booking.validationConsent, 'error');
      return;
    }

    setSubmitting(true);
    const orderCode = generateOrderCode();
    const payload = {
      orderCode,
      customerType: booking.customerType,
      service: booking.service,
      serviceTitle: serviceCopy.title,
      rooms: booking.rooms,
      baths: booking.baths,
      sqm: booking.sqm,
      villa: booking.villa,
      frequency: booking.frequency,
      extras: booking.extras,
      extraQuantities: booking.extraQuantities || {},
      scent: booking.scent,
      petFriendly: booking.petFriendly,
      babySafe: booking.babySafe,
      city: activeCity.id,
      district: booking.district || activeCity.districts[0],
      date: booking.date,
      time: booking.time,
      name: booking.name.trim(),
      phone: booking.phone.trim(),
      email: booking.email.trim(),
      address: booking.address.trim(),
      notes: booking.notes.trim(),
      companyName: booking.companyName.trim(),
      taxOffice: booking.taxOffice.trim(),
      taxNumber: booking.taxNumber.trim(),
      promoCode: booking.promo?.code || '',
      total: quote.total,
      currency,
      staffCount: quote.staffCount,
      durationHours: quote.durationHours,
      lang,
      source: 'mobile_app',
    };

    const result = await dispatchReservation(payload);
    setSubmitting(false);

    const finalCode = result.orderCode || orderCode;
    const savedRecord = {
      orderCode: finalCode,
      service: serviceCopy.title,
      city: `${activeCity.name[lang] || activeCity.name.tr} · ${payload.district}`,
      date: booking.date,
      time: booking.time,
      total: formatMoney(quote.total, currency),
      status: dict.concierge.trackStages?.[0] || 'Alındı',
    };

    onOrderCreated?.(savedRecord);
    setConfirmed({
      orderCode: finalCode,
      zoneStatus: result.zoneStatus,
      totalStr: formatMoney(quote.total, currency),
      serviceTitle: serviceCopy.title,
      cityLabel: savedRecord.city,
      date: booking.date,
      time: booking.time,
    });
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    onShowToast?.(`${dict.booking.successTitle}: ${finalCode}`, 'success');
  };

  return (
    <LinearGradient colors={[COLORS.calcBgTop, COLORS.calcBg, '#05080f']} style={styles.gradient}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ICONIC DARK CALCULATOR HEADER (Matches user screenshot 1:1) */}
        <View style={styles.heroHead}>
          <View style={styles.topPillsRow}>
            <View style={styles.goldPill}>
              <Text style={styles.goldPillText}>{dict.booking.calcPill}</Text>
            </View>
            <TouchableOpacity
              style={styles.soundPill}
              onPress={() => setSoundOn((s) => !s)}
              activeOpacity={0.8}
            >
              {soundOn ? (
                <Volume2 size={12} color={COLORS.calcGold} />
              ) : (
                <VolumeX size={12} color={COLORS.calcDim} />
              )}
              <Text style={styles.soundPillText}>
                {soundOn ? dict.booking.soundOn : dict.booking.soundOff}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.calcHeadline}>{dict.booking.calcHeadline}</Text>
          <Text style={styles.ornament}>❦  —  ✦  —  ❦</Text>
          <Text style={styles.calcLead}>{dict.booking.lead}</Text>

          {/* 1 / 2 / 3 STEP JUMP BAR */}
          <View style={styles.stepperBar}>
            {[
              { num: 1, lbl: dict.booking.stepTab1 },
              { num: 2, lbl: dict.booking.stepTab2 },
              { num: 3, lbl: dict.booking.stepTab3 },
            ].map((st) => {
              const active = activeStepTab === st.num;
              return (
                <TouchableOpacity
                  key={st.num}
                  style={[styles.stepPill, active && styles.stepPillActive]}
                  onPress={() => jumpToStep(st.num)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.stepDot, active && styles.stepDotActive]}>
                    <Text style={[styles.stepDotNum, active && styles.stepDotNumActive]}>
                      {st.num}
                    </Text>
                  </View>
                  <Text
                    style={[styles.stepPillLbl, active && styles.stepPillLblActive]}
                    numberOfLines={1}
                  >
                    {st.lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* BIREYSEL / KURUMSAL TABS */}
          <View style={styles.custTabs}>
            <TouchableOpacity
              style={[
                styles.custTab,
                booking.customerType === 'personal' && styles.custTabActive,
              ]}
              onPress={() => switchCustomerType('personal')}
              activeOpacity={0.82}
            >
              <User
                size={14}
                color={booking.customerType === 'personal' ? COLORS.calcGold : COLORS.calcDim}
              />
              <Text
                style={[
                  styles.custTabText,
                  booking.customerType === 'personal' && styles.custTabTextActive,
                ]}
                numberOfLines={1}
              >
                {dict.booking.customerPersonal}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.custTab,
                booking.customerType === 'corporate' && styles.custTabActive,
              ]}
              onPress={() => switchCustomerType('corporate')}
              activeOpacity={0.82}
            >
              <Building2
                size={14}
                color={booking.customerType === 'corporate' ? COLORS.calcGold : COLORS.calcDim}
              />
              <Text
                style={[
                  styles.custTabText,
                  booking.customerType === 'corporate' && styles.custTabTextActive,
                ]}
                numberOfLines={1}
              >
                {dict.booking.customerCorporate}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* CONFIRMATION VIEW (Living Grandmother Video) */}
        {confirmed ? (
          <View style={styles.confirmCard}>
            <CardBgVideo asset={MEDIA.vid_grandmother} opacity={0.56} />
            <View style={styles.confirmInner}>
              <View style={styles.confirmIconWrap}>
                <CheckCircle2 size={32} color={COLORS.calcGold} />
              </View>
              <Text style={styles.confirmTitle}>{dict.booking.successTitle}</Text>
              <Text style={styles.confirmDesc}>{dict.booking.successDesc}</Text>

              <View style={styles.codeBox}>
                <Text style={styles.codeLbl}>{dict.booking.successCodeLabel}</Text>
                <Text style={styles.codeBig}>{confirmed.orderCode}</Text>
                <Text style={styles.codeMeta}>
                  {confirmed.serviceTitle} · {confirmed.totalStr}
                  {'\n'}
                  {confirmed.cityLabel} · {confirmed.date} {confirmed.time}
                </Text>
              </View>

              {confirmed.zoneStatus === 'blocked_south_gulf' && (
                <View style={styles.zoneAlert}>
                  <AlertTriangle size={16} color={COLORS.calcGold} />
                  <Text style={styles.zoneAlertText}>{dict.booking.zoneBlockedNote}</Text>
                </View>
              )}
              {confirmed.zoneStatus === 'outer_corridor' && (
                <View style={styles.zoneAlert}>
                  <Navigation size={16} color={COLORS.calcGold} />
                  <Text style={styles.zoneAlertText}>{dict.booking.zoneOuterNote}</Text>
                </View>
              )}

              <View style={styles.confirmBtns}>
                <TouchableOpacity
                  style={styles.goldCtaBtn}
                  onPress={() =>
                    openExternalUrl(
                      buildWhatsAppUrl(
                        `Merhaba RELAXAX, ${confirmed.orderCode} kodlu (${confirmed.serviceTitle} · ${confirmed.totalStr} · ${confirmed.date} ${confirmed.time}) randevumu onaylıyorum.`,
                      ),
                    )
                  }
                >
                  <MessageCircle size={16} color={COLORS.calcBg} />
                  <Text style={styles.goldCtaBtnText}>{dict.booking.successWa}</Text>
                </TouchableOpacity>

                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    style={styles.darkOutlineBtn}
                    onPress={async () => {
                      await copyToClipboard(confirmed.orderCode);
                      onShowToast?.(`${confirmed.orderCode} ${dict.booking.copiedToast}`, 'success');
                    }}
                  >
                    <Copy size={13} color={COLORS.calcGold} />
                    <Text style={styles.darkOutlineText}>{dict.booking.successCopy}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.darkOutlineBtn}
                    onPress={() => onGoTrackCode?.(confirmed.orderCode)}
                  >
                    <Radio size={13} color={COLORS.calcSage} />
                    <Text style={styles.darkOutlineText}>{dict.booking.successTrack}</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.subtleTextBtn}
                  onPress={() => setConfirmed(null)}
                >
                  <Text style={styles.subtleTextBtnLabel}>{dict.booking.successNew}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          <>
            {/* STEP 1 CARD: SERVICE, LAYOUT, SPACE & FREQUENCY (Living Mona Lisa Video) */}
            <View
              style={styles.darkCard}
              onLayout={(e) => {
                stepY.current[1] = e.nativeEvent.layout.y;
              }}
            >
              <CardBgVideo asset={MEDIA.vid_monalisa} opacity={0.62} />
              <View style={styles.cardTopRow}>
                <Text style={styles.cardStepTitle}>{dict.booking.step1Title}</Text>
                <View style={styles.expertBadge}>
                  <Text style={styles.expertBadgeText}>{dict.booking.expertBadge}</Text>
                </View>
              </View>

              {/* 6 Service Tiles (with archived visual banners — 3-col desktop / 2-col mobile) */}
              <View style={styles.twoColGrid}>
                {Object.values(SERVICES).map((svc) => {
                  const selected = booking.service === svc.id;
                  const copy = dict.services.items[svc.id];
                  const thumb = MEDIA[`svc_${svc.id}`] || MEDIA.svc_standart;
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      style={[
                        styles.serviceTile,
                        isWide && styles.serviceTileWide,
                        selected && styles.serviceTileActive,
                      ]}
                      onPress={() => onUpdateBooking({ service: svc.id })}
                      activeOpacity={0.82}
                    >
                      <View style={styles.serviceThumbWrap}>
                        <Image source={thumb} style={styles.serviceThumbImg} resizeMode="cover" />
                        <LinearGradient
                          colors={['rgba(7, 11, 20, 0.12)', 'rgba(7, 11, 20, 0.72)']}
                          style={StyleSheet.absoluteFill}
                        />
                        <Text style={styles.serviceThumbIdx}>{svc.index}</Text>
                        <Text style={styles.serviceThumbPrice}>
                          {formatMoney(svc.base[currency], currency)}
                        </Text>
                      </View>
                      <View style={styles.serviceTileBody}>
                        <Text
                          style={[
                            styles.serviceTileTitle,
                            selected && { color: COLORS.calcGoldLight },
                          ]}
                          numberOfLines={2}
                        >
                          {copy.title}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Quick Layout Presets */}
              <Text style={styles.darkLabel}>{dict.booking.quickLayout}</Text>
              <View style={styles.presetRow}>
                {ROOM_PRESETS.map((p) => {
                  const active =
                    booking.rooms === p.rooms &&
                    booking.baths === p.baths &&
                    booking.villa === p.villa;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.presetPill, active && styles.presetPillActive]}
                      onPress={() =>
                        onUpdateBooking({
                          rooms: p.rooms,
                          baths: p.baths,
                          sqm: p.sqm,
                          villa: p.villa,
                        })
                      }
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {p.id.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Rooms & Baths Steppers */}
              <View style={styles.steppersRow}>
                <View style={styles.stepperBox}>
                  <Text style={styles.stepperLbl}>{dict.booking.roomsLabel}</Text>
                  <View style={styles.stepperCtrl}>
                    <TouchableOpacity
                      style={styles.ctrlBtn}
                      onPress={() =>
                        onUpdateBooking({ rooms: Math.max(1, booking.rooms - 1) })
                      }
                    >
                      <Minus size={14} color={COLORS.calcInk} />
                    </TouchableOpacity>
                    <Text style={styles.ctrlVal}>{booking.rooms}</Text>
                    <TouchableOpacity
                      style={styles.ctrlBtn}
                      onPress={() =>
                        onUpdateBooking({ rooms: Math.min(12, booking.rooms + 1) })
                      }
                    >
                      <Plus size={14} color={COLORS.calcInk} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.stepperBox}>
                  <Text style={styles.stepperLbl}>{dict.booking.bathsLabel}</Text>
                  <View style={styles.stepperCtrl}>
                    <TouchableOpacity
                      style={styles.ctrlBtn}
                      onPress={() =>
                        onUpdateBooking({ baths: Math.max(1, booking.baths - 1) })
                      }
                    >
                      <Minus size={14} color={COLORS.calcInk} />
                    </TouchableOpacity>
                    <Text style={styles.ctrlVal}>{booking.baths}</Text>
                    <TouchableOpacity
                      style={styles.ctrlBtn}
                      onPress={() =>
                        onUpdateBooking({ baths: Math.min(8, booking.baths + 1) })
                      }
                    >
                      <Plus size={14} color={COLORS.calcInk} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Area m2 Stepper */}
              <View style={styles.sqmRow}>
                <View>
                  <Text style={styles.stepperLbl}>{dict.booking.sqmLabel}</Text>
                  <Text style={styles.sqmVal}>{booking.sqm} m²</Text>
                </View>
                <View style={styles.stepperCtrl}>
                  <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() =>
                      onUpdateBooking({ sqm: Math.max(40, booking.sqm - 15) })
                    }
                  >
                    <Minus size={14} color={COLORS.calcInk} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.ctrlBtn}
                    onPress={() =>
                      onUpdateBooking({ sqm: Math.min(600, booking.sqm + 15) })
                    }
                  >
                    <Plus size={14} color={COLORS.calcInk} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Villa Toggle + HEPA Banner */}
              <TouchableOpacity
                style={[styles.toggleRow, booking.villa && styles.toggleRowActive]}
                onPress={() => onUpdateBooking({ villa: !booking.villa })}
                activeOpacity={0.8}
              >
                <View style={[styles.checkBox, booking.villa && styles.checkBoxActive]}>
                  {booking.villa && <Check size={12} color={COLORS.calcBg} />}
                </View>
                <Text style={styles.toggleText}>{dict.booking.villaLabel}</Text>
              </TouchableOpacity>

              <View style={styles.hepaBanner}>
                <ShieldCheck size={15} color={COLORS.calcSage} />
                <Text style={styles.hepaText}>{dict.booking.hepaIncluded}</Text>
              </View>

              {/* Frequency Selector */}
              <Text style={styles.darkLabel}>{dict.booking.freqLabel}</Text>
              <View style={styles.twoColGrid}>
                {Object.values(FREQUENCIES).map((f) => {
                  const selected = booking.frequency === f.id;
                  const fCopy = dict.booking.freqs[f.id];
                  return (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.freqTile, selected && styles.freqTileActive]}
                      onPress={() => onUpdateBooking({ frequency: f.id })}
                      activeOpacity={0.82}
                    >
                      <Text
                        style={[styles.freqTitle, selected && { color: COLORS.calcGoldLight }]}
                      >
                        {fCopy.title}
                      </Text>
                      <View style={[styles.freqBadge, selected && styles.freqBadgeActive]}>
                        <Text
                          style={[
                            styles.freqBadgeText,
                            selected && { color: COLORS.calcBg },
                          ]}
                        >
                          {fCopy.badge}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* STEP 2A CARD: FULL EXTRA SERVICES CATALOG (Iconic Living Astronaut Video!) */}
            <View
              style={styles.darkCard}
              onLayout={(e) => {
                stepY.current[2] = e.nativeEvent.layout.y;
              }}
            >
              <CardBgVideo
                asset={MEDIA.vid_astronaut}
                opacity={0.72}
                objectPosition="center 30%"
                scrimColors={[
                  'rgba(7, 11, 20, 0.34)',
                  'rgba(7, 11, 20, 0.52)',
                  'rgba(7, 11, 20, 0.74)',
                ]}
              />
              <View style={styles.cardTopRow}>
                <Text style={styles.cardStepTitle}>✦ {dict.booking.extrasLabel}</Text>
                <View style={styles.expertBadge}>
                  <Text style={styles.expertBadgeText}>
                    {visibleExtras.length}{' '}
                    {lang === 'en'
                      ? 'OPTIONS'
                      : lang === 'pl'
                        ? 'OPCJI'
                        : lang === 'de'
                          ? 'OPTIONEN'
                          : 'SEÇENEK'}
                  </Text>
                </View>
              </View>

              <View style={styles.extrasGrid}>
                {visibleExtras.map((ex) => {
                  const selected = booking.extras.includes(ex.id);
                  const lbl = ex.label?.[lang] || ex.label?.tr || ex.id;
                  const unit = ex.unit?.[lang] || ex.unit?.tr || '';
                  const qty = Math.min(12, Math.max(1, Number(extraQuantities[ex.id]) || 1));
                  const suffix = ex.perUnitSuffix && unit ? `/${unit}` : '';
                  const priceText = `${formatExtraAmt(ex.price[currency], currency)}${suffix}`;
                  const oldText =
                    ex.oldPrice && ex.oldPrice[currency]
                      ? formatExtraAmt(ex.oldPrice[currency], currency)
                      : '';

                  return (
                    <TouchableOpacity
                      key={ex.id}
                      style={[
                        styles.extraCard,
                        isWide && styles.extraCardWide,
                        selected && styles.extraCardActive,
                      ]}
                      onPress={() => toggleExtra(ex.id)}
                      activeOpacity={0.84}
                    >
                      {selected && (
                        <View style={styles.extraCheckBadge}>
                          <Check size={11} color={COLORS.calcBg} strokeWidth={3} />
                        </View>
                      )}
                      <Text style={styles.extraIcon}>{ex.icon || '✨'}</Text>
                      <Text style={styles.extraCardTitle} numberOfLines={3}>
                        {lbl}
                      </Text>

                      <View style={styles.extraPricePill}>
                        <Text style={styles.extraPriceMain}>{priceText}</Text>
                        {Boolean(oldText) && (
                          <Text style={styles.extraPriceOld}>{oldText}</Text>
                        )}
                      </View>

                      {ex.hasCounter && (
                        <View
                          style={[
                            styles.extraCounterBar,
                            selected && styles.extraCounterBarActive,
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.extraQtyBtn}
                            onPress={(ev) => {
                              ev?.stopPropagation?.();
                              adjustExtraQty(ex.id, -1);
                            }}
                            activeOpacity={0.75}
                          >
                            <Minus size={12} color="#ffffff" />
                          </TouchableOpacity>
                          <Text style={styles.extraQtyVal} numberOfLines={1}>
                            {qty} {unit}
                          </Text>
                          <TouchableOpacity
                            style={styles.extraQtyBtn}
                            onPress={(ev) => {
                              ev?.stopPropagation?.();
                              adjustExtraQty(ex.id, 1);
                            }}
                            activeOpacity={0.75}
                          >
                            <Plus size={12} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* STEP 2B CARD: SCENTS & CARE PREFERENCES (Living Samurai Video) */}
            <View style={styles.darkCard}>
              <CardBgVideo asset={MEDIA.vid_samurai} opacity={0.58} />
              <Text style={styles.cardStepTitle}>{dict.booking.step2}</Text>

              <Text style={styles.darkLabel}>{dict.booking.scentLabel}</Text>
              <View style={styles.chipsWrap}>
                {dict.booking.scents.map((sc) => {
                  const active = booking.scent === sc.id;
                  return (
                    <TouchableOpacity
                      key={sc.id}
                      style={[styles.scentChip, active && styles.scentChipActive]}
                      onPress={() => onUpdateBooking({ scent: sc.id })}
                    >
                      <Text style={[styles.scentText, active && styles.scentTextActive]}>
                        {sc.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.careRow}>
                <TouchableOpacity
                  style={[styles.carePill, booking.petFriendly && styles.toggleRowActive]}
                  onPress={() => onUpdateBooking({ petFriendly: !booking.petFriendly })}
                >
                  <View style={[styles.checkBox, booking.petFriendly && styles.checkBoxActive]}>
                    {booking.petFriendly && <Check size={11} color={COLORS.calcBg} />}
                  </View>
                  <Text style={styles.careText}>{dict.booking.carePet}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.carePill, booking.babySafe && styles.toggleRowActive]}
                  onPress={() => onUpdateBooking({ babySafe: !booking.babySafe })}
                >
                  <View style={[styles.checkBox, booking.babySafe && styles.checkBoxActive]}>
                    {booking.babySafe && <Check size={11} color={COLORS.calcBg} />}
                  </View>
                  <Text style={styles.careText}>{dict.booking.careBaby}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* STEP 3 CARD: CITY, DISTRICT, DATE, TIME & CONTACT (Living Victorian Video) */}
            <View
              style={styles.darkCard}
              onLayout={(e) => {
                stepY.current[3] = e.nativeEvent.layout.y;
              }}
            >
              <CardBgVideo asset={MEDIA.vid_victorian} opacity={0.56} />
              <Text style={styles.cardStepTitle}>{dict.booking.step3}</Text>

              {/* City Selector */}
              <Text style={styles.darkLabel}>{dict.booking.cityLabel}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScrollRow}
              >
                {CITIES.map((c) => {
                  const active = c.id === activeCity.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.cityChip, active && styles.cityChipActive]}
                      onPress={() => onSelectCity(c.id)}
                    >
                      <Text style={[styles.cityChipText, active && styles.cityChipTextActive]}>
                        {c.name[lang] || c.name.tr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* District Selector */}
              <Text style={styles.darkLabel}>{dict.booking.districtLabel}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScrollRow}
              >
                {activeCity.districts.map((dist) => {
                  const active = (booking.district || activeCity.districts[0]) === dist;
                  return (
                    <TouchableOpacity
                      key={dist}
                      style={[styles.distChip, active && styles.distChipActive]}
                      onPress={() => onUpdateBooking({ district: dist })}
                    >
                      <Text style={[styles.distChipText, active && styles.distChipTextActive]}>
                        {dist}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Date Shortcuts + Input */}
              <Text style={styles.darkLabel}>{dict.booking.dateLabel}</Text>
              <View style={styles.dateShortRow}>
                {[
                  { key: 'tomorrow', label: dict.booking.dateShortcuts.tomorrow },
                  { key: 'weekend', label: dict.booking.dateShortcuts.weekend },
                  { key: 'nextWeek', label: dict.booking.dateShortcuts.nextWeek },
                ].map((d) => {
                  const val = getQuickDateISO(d.key);
                  const active = booking.date === val;
                  return (
                    <TouchableOpacity
                      key={d.key}
                      style={[styles.dateChip, active && styles.dateChipActive]}
                      onPress={() => onUpdateBooking({ date: val })}
                    >
                      <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                style={styles.darkInput}
                value={booking.date}
                onChangeText={(v) => onUpdateBooking({ date: v })}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.calcDim}
              />

              {/* Live Time Slots */}
              <Text style={styles.darkLabel}>{dict.booking.timeLabel}</Text>
              <View style={styles.slotsWrap}>
                {slots.map((s) => {
                  const active = booking.time === s.time;
                  return (
                    <TouchableOpacity
                      key={s.time}
                      disabled={!s.available}
                      style={[
                        styles.slotPill,
                        active && styles.slotPillActive,
                        !s.available && styles.slotPillFull,
                      ]}
                      onPress={() => onUpdateBooking({ time: s.time })}
                    >
                      <Text style={[styles.slotTime, active && styles.slotTimeActive]}>
                        {s.time}
                      </Text>
                      <Text style={[styles.slotCap, active && { color: COLORS.calcBg }]}>
                        {s.available
                          ? `${s.capacityLeft} ${dict.booking.slotsAvailable}`
                          : dict.booking.slotFull}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Corporate Optional Fields */}
              {booking.customerType === 'corporate' && (
                <View style={styles.corpGroup}>
                  <Text style={styles.darkLabel}>{dict.booking.companyNameLabel}</Text>
                  <TextInput
                    style={styles.darkInput}
                    value={booking.companyName}
                    onChangeText={(v) => onUpdateBooking({ companyName: v })}
                    placeholder="RELAXAX A.Ş."
                    placeholderTextColor={COLORS.calcDim}
                  />
                  <View style={styles.twoColInputs}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.darkLabel}>{dict.booking.taxOfficeLabel}</Text>
                      <TextInput
                        style={styles.darkInput}
                        value={booking.taxOffice}
                        onChangeText={(v) => onUpdateBooking({ taxOffice: v })}
                        placeholder="Kadıköy"
                        placeholderTextColor={COLORS.calcDim}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.darkLabel}>{dict.booking.taxNumberLabel}</Text>
                      <TextInput
                        style={styles.darkInput}
                        value={booking.taxNumber}
                        onChangeText={(v) => onUpdateBooking({ taxNumber: v })}
                        placeholder="1234567890"
                        placeholderTextColor={COLORS.calcDim}
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                </View>
              )}

              {/* Customer Contact Inputs */}
              <Text style={styles.darkLabel}>{dict.booking.nameLabel} *</Text>
              <TextInput
                style={styles.darkInput}
                value={booking.name}
                onChangeText={(v) => onUpdateBooking({ name: v })}
                placeholder={dict.booking.namePh}
                placeholderTextColor={COLORS.calcDim}
              />

              <Text style={styles.darkLabel}>{dict.booking.phoneLabel} *</Text>
              <TextInput
                style={styles.darkInput}
                value={booking.phone}
                onChangeText={(v) => onUpdateBooking({ phone: v })}
                placeholder={dict.booking.phonePh}
                placeholderTextColor={COLORS.calcDim}
                keyboardType="phone-pad"
              />

              <Text style={styles.darkLabel}>{dict.booking.emailLabel}</Text>
              <TextInput
                style={styles.darkInput}
                value={booking.email}
                onChangeText={(v) => onUpdateBooking({ email: v })}
                placeholder={dict.booking.emailPh}
                placeholderTextColor={COLORS.calcDim}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.darkLabel}>{dict.booking.addressLabel} *</Text>
              <TextInput
                style={styles.darkInput}
                value={booking.address}
                onChangeText={(v) => onUpdateBooking({ address: v })}
                placeholder={dict.booking.addressPh}
                placeholderTextColor={COLORS.calcDim}
              />

              <Text style={styles.darkLabel}>{dict.booking.notesLabel}</Text>
              <TextInput
                style={[styles.darkInput, { height: 70, textAlignVertical: 'top', paddingTop: 10 }]}
                value={booking.notes}
                onChangeText={(v) => onUpdateBooking({ notes: v })}
                placeholder={dict.booking.notesPh}
                placeholderTextColor={COLORS.calcDim}
                multiline
              />

              <Text style={styles.paymentNote}>{dict.booking.paymentNote}</Text>
            </View>

            {/* ICONIC GOLD-FRAMED LIVE SUMMARY & PROMO CARD (Living Mona Lisa Video!) */}
            <View style={styles.summaryCard}>
              <CardBgVideo
                asset={MEDIA.vid_monalisa}
                opacity={0.64}
                scrimColors={[
                  'rgba(8, 13, 25, 0.36)',
                  'rgba(8, 13, 25, 0.68)',
                  'rgba(7, 11, 20, 0.90)',
                ]}
              />
              <Text style={styles.summaryHeading}>
                {serviceCopy.title} · {formatSummarySpace()}
              </Text>

              <Text style={styles.summaryBigTotal}>
                {formatMoney(quote.total, currency)}
              </Text>

              {/* Inline Promo Input + Golden UYGULA Button */}
              <View style={styles.promoRow}>
                <TextInput
                  style={styles.promoInput}
                  value={promoInput}
                  onChangeText={setPromoInput}
                  placeholder={dict.booking.promoInputPh}
                  placeholderTextColor={COLORS.calcDim}
                  autoCapitalize="characters"
                  returnKeyType="done"
                  onSubmitEditing={handleApplyPromo}
                />
                <TouchableOpacity
                  style={styles.promoBtn}
                  onPress={handleApplyPromo}
                  activeOpacity={0.85}
                >
                  <Text style={styles.promoBtnText}>{dict.booking.promoBtn}</Text>
                </TouchableOpacity>
              </View>
              {booking.promo?.valid ? (
                <Text style={[styles.promoMsg, { color: COLORS.calcSage }]}>
                  {booking.promo.code} — {dict.booking.promoApplied}
                </Text>
              ) : promoInvalid ? (
                <Text style={[styles.promoMsg, { color: '#fca5a5' }]}>
                  {dict.booking.promoInvalid}
                </Text>
              ) : null}

              {/* Breakdown Rows */}
              <View style={styles.breakdown}>
                <View style={styles.breakRow}>
                  <Text style={styles.breakLbl}>{dict.booking.summaryBase}</Text>
                  <Text style={styles.breakVal}>
                    {formatMoney(
                      quote.basePrice + quote.roomsCost + quote.bathsCost + quote.extraSqmCost,
                      currency,
                    )}
                  </Text>
                </View>

                {quote.villaSurcharge > 0 && (
                  <View style={styles.breakRow}>
                    <Text style={styles.breakLbl}>{dict.booking.summaryVilla}</Text>
                    <Text style={styles.breakVal}>
                      +{formatMoney(quote.villaSurcharge, currency)}
                    </Text>
                  </View>
                )}

                {quote.extrasTotal > 0 && (
                  <View style={styles.breakRow}>
                    <Text style={styles.breakLbl}>{dict.booking.summaryExtras}</Text>
                    <Text style={styles.breakVal}>
                      +{formatMoney(quote.extrasTotal, currency)}
                    </Text>
                  </View>
                )}

                {quote.frequencyDiscount > 0 && (
                  <View style={styles.breakRow}>
                    <Text style={[styles.breakLbl, { color: COLORS.calcSage }]}>
                      {dict.booking.summaryFreqDiscount}
                    </Text>
                    <Text style={[styles.breakVal, { color: COLORS.calcSage }]}>
                      −{formatMoney(quote.frequencyDiscount, currency)}
                    </Text>
                  </View>
                )}

                {quote.promoDiscount > 0 && (
                  <View style={styles.breakRow}>
                    <Text style={[styles.breakLbl, { color: COLORS.calcGold }]}>
                      {dict.booking.summaryPromoDiscount} ({booking.promo?.code})
                    </Text>
                    <Text style={[styles.breakVal, { color: COLORS.calcGold }]}>
                      −{formatMoney(quote.promoDiscount, currency)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Crew & Duration Specs */}
              <View style={styles.specsGrid}>
                <View style={styles.specBox}>
                  <Users size={14} color={COLORS.calcGold} />
                  <View>
                    <Text style={styles.specLbl}>{dict.booking.summaryStaff}</Text>
                    <Text style={styles.specVal}>
                      {quote.staffCount} {dict.booking.personUnit}
                    </Text>
                  </View>
                </View>
                <View style={styles.specBox}>
                  <Clock size={14} color={COLORS.calcGold} />
                  <View>
                    <Text style={styles.specLbl}>{dict.booking.summaryDuration}</Text>
                    <Text style={styles.specVal}>
                      ~{quote.durationHours} {dict.booking.hourUnit}
                    </Text>
                  </View>
                </View>
              </View>

              {/* KVKK Consent */}
              <TouchableOpacity
                style={styles.consentRow}
                onPress={() => onUpdateBooking({ consent: !booking.consent })}
                activeOpacity={0.8}
              >
                <View style={[styles.checkBox, booking.consent && styles.checkBoxActive]}>
                  {booking.consent && <Check size={12} color={COLORS.calcBg} />}
                </View>
                <Text style={styles.consentText}>
                  {dict.booking.consentLabel}{' '}
                  <Text
                    style={styles.consentLink}
                    onPress={() => onOpenLegal('kvkk')}
                  >
                    ({dict.booking.legalShort})
                  </Text>
                </Text>
              </TouchableOpacity>

              {/* GOLDEN SUBMIT CTA */}
              <TouchableOpacity
                style={[styles.goldCtaBtn, submitting && { opacity: 0.65 }]}
                onPress={handleSubmit}
                disabled={submitting}
                activeOpacity={0.86}
              >
                <Sparkles size={16} color={COLORS.calcBg} />
                <Text style={styles.goldCtaBtnText}>
                  {submitting ? dict.booking.submittingBtn : dict.booking.submitBtn}
                </Text>
              </TouchableOpacity>

              <Text style={styles.trustNote}>{dict.booking.trustNote}</Text>
            </View>
          </>
        )}

        {/* AUXILIARY DARK CARDS: RADAR + HYGIENE REPORT + WHATSAPP */}
        <View style={styles.radarCard}>
          <View style={styles.radarDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.radarTitle}>{dict.booking.radarTitle}</Text>
            <Text style={styles.radarSub}>{dict.booking.radarSub}</Text>
          </View>
        </View>

        <View style={styles.auxBtns}>
          <TouchableOpacity style={styles.auxCertBtn} onPress={onOpenCert} activeOpacity={0.82}>
            <Text style={styles.auxCertText}>{dict.booking.auxCertBtn}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.auxWaBtn}
            onPress={() =>
              openExternalUrl(
                buildWhatsAppUrl(
                  `Merhaba RELAXAX, ${activeCity.name[lang] || activeCity.name.tr} için ${serviceCopy.title} (${formatMoney(quote.total, currency)}) hakkında destek istiyorum.`,
                ),
              )
            }
            activeOpacity={0.82}
          >
            <Text style={styles.auxWaText}>{dict.booking.waSupportBtn}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  content: { padding: 14, paddingBottom: 112, gap: 14, width: '100%', maxWidth: 1080, alignSelf: 'center' },

  heroHead: { alignItems: 'center', paddingTop: 4, gap: 10 },
  topPillsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goldPill: {
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  goldPillText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.calcGold,
  },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  soundPillText: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.calcMuted },

  calcHeadline: {
    fontFamily: FONTS.display,
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '700',
    color: COLORS.calcInk,
    textAlign: 'center',
    letterSpacing: 0.7,
  },
  ornament: {
    fontFamily: FONTS.display,
    fontSize: 13,
    color: COLORS.calcGold,
    letterSpacing: 2,
  },
  calcLead: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.calcMuted,
    textAlign: 'center',
    maxWidth: 340,
  },

  stepperBar: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: 'rgba(11, 17, 32, 0.92)',
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 4,
    gap: 4,
  },
  stepPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADII.pill,
  },
  stepPillActive: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.48)',
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: { backgroundColor: COLORS.calcGold },
  stepDotNum: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.calcDim },
  stepDotNumActive: { color: COLORS.calcBg },
  stepPillLbl: { fontFamily: FONTS.body, fontSize: 10.5, fontWeight: '600', color: COLORS.calcDim, flexShrink: 1 },
  stepPillLblActive: { color: COLORS.calcInk, fontWeight: '700' },

  custTabs: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: COLORS.calcSurface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 4,
    gap: 5,
  },
  custTab: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  custTabActive: {
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
  },
  custTabText: { fontFamily: FONTS.body, fontSize: 12, fontWeight: '600', color: COLORS.calcDim },
  custTabTextActive: { color: COLORS.calcGoldLight, fontWeight: '700' },

  cardBgLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  darkCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0b1120',
    borderRadius: RADII.dash,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    padding: 15,
    gap: 10,
    ...SHADOWS.darkCard,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardStepTitle: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.calcInk,
    flexShrink: 1,
  },
  expertBadge: {
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    backgroundColor: COLORS.calcGoldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.btn,
  },
  expertBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: COLORS.calcGold,
    letterSpacing: 0.7,
  },

  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceTile: {
    width: '48.5%',
    backgroundColor: 'rgba(11, 18, 34, 0.86)',
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    borderRadius: RADII.tile,
    overflow: 'hidden',
  },
  serviceTileWide: {
    width: '31.8%',
  },
  serviceTileActive: {
    borderColor: COLORS.calcGold,
    borderWidth: 1.6,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
  },
  serviceThumbWrap: {
    width: '100%',
    height: 76,
    position: 'relative',
    backgroundColor: '#070b14',
  },
  serviceThumbImg: { width: '100%', height: '100%' },
  serviceThumbIdx: {
    position: 'absolute',
    left: 8,
    top: 7,
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(7, 11, 20, 0.68)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  serviceThumbPrice: {
    position: 'absolute',
    right: 8,
    bottom: 7,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.calcGold,
    backgroundColor: 'rgba(7, 11, 20, 0.78)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  serviceTileBody: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  serviceTileTitle: { fontFamily: FONTS.body, fontSize: 13, fontWeight: '700', color: COLORS.calcInk, lineHeight: 17 },

  darkLabel: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.calcDim,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  presetRow: { flexDirection: 'row', gap: 6 },
  presetPill: {
    flex: 1,
    height: 36,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetPillActive: { backgroundColor: COLORS.calcGold, borderColor: COLORS.calcGold },
  presetText: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.calcMuted },
  presetTextActive: { color: COLORS.calcBg },

  steppersRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  stepperBox: {
    flex: 1,
    backgroundColor: COLORS.calcTile,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 11,
    gap: 8,
  },
  stepperLbl: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.calcDim },
  stepperCtrl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  ctrlBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.btn,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlVal: { fontFamily: FONTS.mono, fontSize: 18, fontWeight: '700', color: COLORS.calcGold },

  sqmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.calcTile,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 11,
  },
  sqmVal: { fontFamily: FONTS.mono, fontSize: 17, fontWeight: '700', color: COLORS.calcInk, marginTop: 2 },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.calcTile,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 11,
  },
  toggleRowActive: {
    borderColor: COLORS.calcGold,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
  },
  checkBox: {
    width: 19,
    height: 19,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.calcDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: { backgroundColor: COLORS.calcGold, borderColor: COLORS.calcGold },
  toggleText: { fontFamily: FONTS.body, fontSize: 13.5, fontWeight: '600', color: COLORS.calcInk },

  hepaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.calcSageSoft,
    borderWidth: 1,
    borderColor: COLORS.calcSageLine,
    borderRadius: RADII.tile,
    padding: 10,
  },
  hepaText: { flex: 1, fontFamily: FONTS.body, fontSize: 12, fontWeight: '600', color: COLORS.calcSage },

  freqTile: {
    width: '48.5%',
    backgroundColor: COLORS.calcTile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    borderRadius: RADII.tile,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  freqTileActive: { borderColor: COLORS.calcGold, backgroundColor: 'rgba(251, 191, 36, 0.14)' },
  freqTitle: { fontFamily: FONTS.body, fontSize: 12.5, fontWeight: '700', color: COLORS.calcInk, flex: 1 },
  freqBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: RADII.btn,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  freqBadgeActive: { backgroundColor: COLORS.calcGold },
  freqBadgeText: { fontFamily: FONTS.mono, fontSize: 9.5, fontWeight: '700', color: COLORS.calcGold },

  extrasGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  extraCard: {
    width: '48.2%',
    position: 'relative',
    backgroundColor: 'rgba(11, 18, 34, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingTop: 14,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    minHeight: 142,
  },
  extraCardWide: {
    width: '23.6%',
  },
  extraCardActive: {
    borderColor: COLORS.calcGold,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
  },
  extraCheckBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: COLORS.calcGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraIcon: {
    fontSize: 26,
    lineHeight: 30,
  },
  extraCardTitle: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#f8fafc',
    lineHeight: 16.5,
    textAlign: 'center',
  },
  extraPricePill: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 7,
    borderRadius: 9,
    backgroundColor: 'rgba(245, 158, 11, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.48)',
    marginTop: 'auto',
  },
  extraPriceMain: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.calcGold,
  },
  extraPriceOld: {
    fontFamily: FONTS.body,
    fontSize: 10.5,
    fontWeight: '500',
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  extraCounterBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    padding: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(7, 11, 20, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
  },
  extraCounterBarActive: {
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  extraQtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(30, 41, 59, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraQtyVal: {
    fontFamily: FONTS.body,
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
    flexShrink: 1,
  },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  scentChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
  },
  scentChipActive: { borderColor: COLORS.calcGold, backgroundColor: COLORS.calcGoldSoft },
  scentText: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.calcMuted },
  scentTextActive: { color: COLORS.calcGoldLight, fontWeight: '700' },

  careRow: { gap: 8, marginTop: 4 },
  carePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 11,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
  },
  careText: { fontFamily: FONTS.body, fontSize: 12.5, fontWeight: '600', color: COLORS.calcInk },

  hScrollRow: { gap: 7, paddingVertical: 2 },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
  },
  cityChipActive: { backgroundColor: COLORS.calcGold, borderColor: COLORS.calcGold },
  cityChipText: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', color: COLORS.calcMuted },
  cityChipTextActive: { color: COLORS.calcBg },

  distChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
  },
  distChipActive: { borderColor: COLORS.calcGold, backgroundColor: COLORS.calcGoldSoft },
  distChipText: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.calcMuted },
  distChipTextActive: { color: COLORS.calcGoldLight, fontWeight: '700' },

  dateShortRow: { flexDirection: 'row', gap: 6 },
  dateChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
    alignItems: 'center',
  },
  dateChipActive: { borderColor: COLORS.calcGold, backgroundColor: COLORS.calcGoldSoft },
  dateChipText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.calcMuted },
  dateChipTextActive: { color: COLORS.calcGoldLight },

  darkInput: {
    height: 46,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.34)',
    backgroundColor: 'rgba(7, 11, 20, 0.94)',
    paddingHorizontal: 12,
    fontFamily: FONTS.body,
    fontSize: 14,
    color: '#ffffff',
  },
  slotsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  slotPill: {
    width: '31.3%',
    paddingVertical: 9,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: COLORS.calcTile,
    alignItems: 'center',
    gap: 2,
  },
  slotPillActive: { backgroundColor: COLORS.calcGold, borderColor: COLORS.calcGold },
  slotPillFull: { opacity: 0.42 },
  slotTime: { fontFamily: FONTS.mono, fontSize: 12.5, fontWeight: '700', color: COLORS.calcInk },
  slotTimeActive: { color: COLORS.calcBg },
  slotCap: { fontFamily: FONTS.mono, fontSize: 9.5, fontWeight: '700', color: COLORS.calcSage },

  corpGroup: { gap: 8, paddingVertical: 6 },
  twoColInputs: { flexDirection: 'row', gap: 8 },
  paymentNote: {
    marginTop: 6,
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.calcSage,
  },

  // ICONIC GOLD SUMMARY CARD
  summaryCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0c1324',
    borderRadius: RADII.dash,
    borderWidth: 1.6,
    borderColor: COLORS.calcGold,
    padding: 16,
    gap: 12,
    ...SHADOWS.darkCard,
  },
  summaryHeading: {
    fontFamily: FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    color: COLORS.calcInk,
  },
  summaryBigTotal: {
    fontFamily: FONTS.display,
    fontSize: 34,
    fontWeight: '700',
    color: COLORS.calcGold,
    letterSpacing: 0.5,
  },
  promoRow: { flexDirection: 'row', gap: 8 },
  promoInput: {
    flex: 1,
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    backgroundColor: 'rgba(7, 11, 20, 0.9)',
    paddingHorizontal: 11,
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    color: COLORS.calcInk,
  },
  promoBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.calcGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.calcBg,
    letterSpacing: 0.8,
  },
  promoMsg: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700' },

  breakdown: {
    backgroundColor: 'rgba(7, 11, 20, 0.72)',
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  breakLbl: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.calcMuted, flexShrink: 1 },
  breakVal: { fontFamily: FONTS.mono, fontSize: 13.5, fontWeight: '700', color: '#ffffff', textDecorationLine: 'none' },

  specsGrid: { flexDirection: 'row', gap: 10 },
  specBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    padding: 10,
  },
  specLbl: { fontFamily: FONTS.mono, fontSize: 9.5, color: COLORS.calcDim },
  specVal: { fontFamily: FONTS.body, fontSize: 13.5, fontWeight: '700', color: COLORS.calcInk },

  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  consentText: { flex: 1, fontFamily: FONTS.body, fontSize: 12, lineHeight: 17, color: COLORS.calcMuted },
  consentLink: { color: COLORS.calcGold, textDecorationLine: 'underline', fontWeight: '700' },

  goldCtaBtn: {
    height: 50,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.calcGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  goldCtaBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.calcBg,
  },
  trustNote: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    color: COLORS.calcMuted,
    textAlign: 'center',
  },

  confirmCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0c1324',
    borderRadius: RADII.dash,
    borderWidth: 1.6,
    borderColor: COLORS.calcGold,
  },
  confirmInner: {
    position: 'relative',
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  confirmIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.calcGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.calcInk,
    textAlign: 'center',
  },
  confirmDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.calcMuted,
    textAlign: 'center',
  },
  codeBox: {
    width: '100%',
    backgroundColor: COLORS.calcBg,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    borderRadius: RADII.tile,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  codeLbl: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.calcDim, letterSpacing: 1.2 },
  codeBig: { fontFamily: FONTS.mono, fontSize: 22, fontWeight: '700', color: COLORS.calcGold },
  codeMeta: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.calcMuted, textAlign: 'center', marginTop: 4 },
  zoneAlert: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.calcGoldSoft,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    borderRadius: RADII.tile,
    padding: 11,
  },
  zoneAlertText: { flex: 1, fontFamily: FONTS.body, fontSize: 12, lineHeight: 17, color: COLORS.calcGoldLight },
  confirmBtns: { width: '100%', gap: 9 },
  confirmRow: { flexDirection: 'row', gap: 8 },
  darkOutlineBtn: {
    flex: 1,
    height: 42,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    backgroundColor: COLORS.calcTile,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  darkOutlineText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.calcInk },
  subtleTextBtn: { alignItems: 'center', paddingVertical: 8 },
  subtleTextBtnLabel: { fontFamily: FONTS.mono, fontSize: 11, color: COLORS.calcGold, textDecorationLine: 'underline' },

  radarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: COLORS.calcSurface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.calcSageLine,
    padding: 13,
  },
  radarDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.calcSage },
  radarTitle: { fontFamily: FONTS.body, fontSize: 13.5, fontWeight: '700', color: COLORS.calcInk },
  radarSub: { fontFamily: FONTS.mono, fontSize: 11, color: COLORS.calcSage, marginTop: 2 },

  auxBtns: { gap: 9 },
  auxCertBtn: {
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    backgroundColor: COLORS.calcSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auxCertText: { fontFamily: FONTS.body, fontSize: 13, fontWeight: '700', color: COLORS.calcGoldLight },
  auxWaBtn: {
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.calcSageLine,
    backgroundColor: COLORS.calcSageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auxWaText: { fontFamily: FONTS.body, fontSize: 13, fontWeight: '700', color: COLORS.calcSage },
});
