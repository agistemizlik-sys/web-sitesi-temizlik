import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Search,
  Check,
  ShieldCheck,
  Radio,
  Clock,
  Users,
  MapPin,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { MEDIA } from '../data/media';
import { lookupRemoteOrder } from '../utils/api';

function normalizeOrderStage(statusStr) {
  const s = String(statusStr || '').toLowerCase();
  if (s.includes('tamam') || s.includes('complet') || s.includes('done') || s.includes('teslim')) return 3;
  if (s.includes('temiz') || s.includes('progress') || s.includes('aktif') || s.includes('uygulama')) return 2;
  if (s.includes('yol') || s.includes('onay') || s.includes('confirm') || s.includes('enroute')) return 1;
  return 0;
}

export default function LiveTrackScreen({
  lang,
  dict,
  recentOrders,
  pendingTrackCode,
  onConsumeTrackCode,
}) {
  const { width: winW } = useWindowDimensions();
  const isWide = (winW || 390) >= 780;

  const [queryCode, setQueryCode] = useState('');
  const [tracked, setTracked] = useState(null);
  const [searching, setSearching] = useState(false);

  const handleLookup = async (rawCode) => {
    const code = String(rawCode ?? queryCode).trim().toUpperCase();
    if (!code || code.length < 5) {
      setTracked(null);
      return;
    }

    setSearching(true);
    const localMatch = (recentOrders || []).find(
      (o) => String(o.orderCode || '').toUpperCase() === code,
    );
    if (localMatch) {
      setTracked({ order: localMatch });
    }

    const remote = await lookupRemoteOrder(code);
    setSearching(false);
    if (remote) {
      setTracked({ order: remote });
    } else if (!localMatch) {
      setTracked({ notFound: true });
    }
  };

  useEffect(() => {
    if (pendingTrackCode) {
      setQueryCode(pendingTrackCode);
      handleLookup(pendingTrackCode);
      onConsumeTrackCode?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTrackCode]);

  const locale = lang === 'pl' ? 'pl-PL' : lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-US' : 'tr-TR';
  const todayFormatted = (() => {
    try {
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        weekday: 'long',
      }).format(new Date());
    } catch {
      return new Date().toDateString();
    }
  })();

  const stageLabels = dict.concierge.trackStages || ['Alındı', 'Yolda', 'Uygulama', 'Teslim'];
  const bgVideoRef = useRef(null);

  const liveCatUri =
    typeof MEDIA.liveTrackCatVideo === 'string'
      ? MEDIA.liveTrackCatVideo
      : MEDIA.liveTrackCatVideo?.uri || MEDIA.liveTrackCatVideo?.default || '';

  const liveCatPosterUri =
    typeof MEDIA.liveTrackCatPoster === 'string'
      ? MEDIA.liveTrackCatPoster
      : MEDIA.liveTrackCatPoster?.uri || MEDIA.liveTrackCatPoster?.default || '';

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const v = bgVideoRef.current;
    if (!v) return;
    v.defaultMuted = true;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.play?.().catch?.(() => {});
  }, [liveCatUri]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, isWide && { maxWidth: 880 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* SECTION HEAD */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionNum}>03 · {dict.concierge.dashBadge}</Text>
        <Text style={[styles.sectionTitle, isWide && { fontSize: 36, lineHeight: 42 }]}>
          {dict.concierge.title}{' '}
          <Text style={styles.sectionTitleEm}>{dict.concierge.titleEm}</Text>
        </Text>
        <Text style={styles.sectionLead}>{dict.concierge.lead}</Text>
      </View>

      {/* OBSIDIAN & GOLD LIVE ORDER TRACKER CARD (With Driving Cat Video) */}
      <View style={styles.darkHeroCard}>
        <View pointerEvents="none" style={styles.darkHeroBg}>
          <Image source={MEDIA.liveTrackCatPoster} style={StyleSheet.absoluteFill} resizeMode="cover" />
          {Platform.OS === 'web' && liveCatUri
            ? React.createElement('video', {
                ref: bgVideoRef,
                src: liveCatUri,
                poster: liveCatPosterUri,
                autoPlay: true,
                muted: true,
                loop: true,
                playsInline: true,
                preload: 'auto',
                style: {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center 32%',
                  pointerEvents: 'none',
                },
              })
            : null}
          <LinearGradient
            colors={['rgba(7, 11, 20, 0.36)', 'rgba(7, 11, 20, 0.58)', 'rgba(7, 11, 20, 0.84)']}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={styles.darkHeroTop}>
          <View style={styles.darkHeroTitleCol}>
            <View style={styles.darkLiveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.darkLiveTag}>{dict.concierge.consoleStatus}</Text>
            </View>
            <Text style={styles.darkHeroTitle}>{dict.concierge.dashTitle}</Text>
            <Text style={styles.darkDateMono}>
              {todayFormatted} · {dict.concierge.consoleSub}
            </Text>
          </View>
          <View style={styles.goldBadge}>
            <Radio size={11} color={COLORS.calcGold} />
            <Text style={styles.goldBadgeText}>{dict.concierge.dashBadge}</Text>
          </View>
        </View>

        {/* Order Lookup Input */}
        <View style={styles.searchInputWrap}>
          <TextInput
            style={styles.darkSearchInput}
            value={queryCode}
            onChangeText={setQueryCode}
            placeholder={dict.concierge.trackPlaceholder}
            placeholderTextColor={COLORS.calcDim}
            autoCapitalize="characters"
            returnKeyType="search"
            onSubmitEditing={() => handleLookup(queryCode)}
          />
          <TouchableOpacity
            style={styles.goldSearchBtn}
            onPress={() => handleLookup(queryCode)}
            disabled={searching}
            activeOpacity={0.85}
          >
            <Search size={14} color={COLORS.calcBg} />
            <Text style={styles.goldSearchText}>{dict.concierge.trackBtn}</Text>
          </TouchableOpacity>
        </View>

        {recentOrders && recentOrders.length > 0 && (
          <View style={styles.recentRow}>
            {recentOrders.slice(0, 4).map((o) => (
              <TouchableOpacity
                key={o.orderCode}
                style={styles.darkRecentChip}
                onPress={() => {
                  setQueryCode(o.orderCode);
                  handleLookup(o.orderCode);
                }}
              >
                <Text style={styles.darkRecentChipText}>{o.orderCode}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Live Tracking Stage Output */}
        <View style={styles.darkResultBox}>
          {!tracked ? (
            <View style={styles.emptyTrackRow}>
              <ShieldCheck size={18} color={COLORS.calcGold} />
              <Text style={styles.darkMutedText}>{dict.concierge.trackEmptyHint}</Text>
            </View>
          ) : tracked.notFound ? (
            <Text style={[styles.darkMutedText, { color: '#fca5a5' }]}>
              {dict.concierge.trackNotFound}
            </Text>
          ) : (
            (() => {
              const order = tracked.order;
              const stageIdx = normalizeOrderStage(order.status);
              return (
                <View style={styles.liveOrderWrap}>
                  <View style={styles.liveOrderHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.darkOrderCode}>{order.orderCode || order.code}</Text>
                      <Text style={styles.darkOrderService}>
                        {order.service || dict.services.items.standart.title}
                      </Text>
                    </View>
                    <View style={[styles.darkStatusPill, styles.darkStatusSage]}>
                      <Text style={[styles.darkStatusText, { color: COLORS.calcSage }]}>
                        {order.status || stageLabels[0]}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepperGrid}>
                    {stageLabels.map((lbl, idx) => {
                      const done = idx < stageIdx;
                      const active = idx === stageIdx;
                      return (
                        <View
                          key={lbl}
                          style={[
                            styles.stageCard,
                            done && styles.stageCardDone,
                            active && styles.stageCardActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.stageNode,
                              done && styles.stageNodeDone,
                              active && styles.stageNodeActive,
                            ]}
                          >
                            {done ? (
                              <Check size={10} color={COLORS.calcBg} strokeWidth={3} />
                            ) : (
                              <Text
                                style={[
                                  styles.stageNumText,
                                  active && { color: COLORS.calcBg },
                                ]}
                              >
                                {idx + 1}
                              </Text>
                            )}
                          </View>
                          <Text
                            style={[
                              styles.stageCardLbl,
                              (done || active) && { color: '#ffffff' },
                            ]}
                            numberOfLines={1}
                          >
                            {lbl}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.orderMetaPills}>
                    <View style={styles.orderMetaChip}>
                      <MapPin size={12} color={COLORS.calcGold} />
                      <Text style={styles.orderMetaChipText}>{order.city || 'İzmir'}</Text>
                    </View>
                    <View style={styles.orderMetaChip}>
                      <Clock size={12} color={COLORS.calcGold} />
                      <Text style={styles.orderMetaChipText}>
                        {order.date || ''} {order.time || ''}
                      </Text>
                    </View>
                    {order.staff ? (
                      <View style={styles.orderMetaChip}>
                        <Users size={12} color={COLORS.calcSage} />
                        <Text style={styles.orderMetaChipText}>
                          {dict.concierge.teamPrefix}: {order.staff}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })()
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: 16,
    paddingBottom: 140,
    gap: 20,
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
  },

  sectionHead: { marginBottom: 2 },
  sectionNum: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 1.8,
    color: COLORS.gold,
    fontWeight: '700',
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: FONTS.display,
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '700',
    color: COLORS.ink,
  },
  sectionTitleEm: { fontStyle: 'italic', color: COLORS.gold },
  sectionLead: {
    fontFamily: FONTS.body,
    fontSize: 14.5,
    lineHeight: 21,
    color: COLORS.ink2,
    marginTop: 6,
    maxWidth: 660,
  },

  darkHeroCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#070b14',
    borderRadius: RADII.dash,
    borderWidth: 1.4,
    borderColor: COLORS.calcBorder,
    padding: 22,
    minHeight: 360,
    justifyContent: 'flex-end',
    gap: 16,
    ...SHADOWS.darkCard,
  },
  darkHeroBg: { ...StyleSheet.absoluteFillObject },
  darkHeroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  darkHeroTitleCol: { flex: 1, minWidth: 220, gap: 4 },
  darkLiveRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.calcSage },
  darkLiveTag: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.calcSage,
  },
  darkHeroTitle: {
    fontFamily: FONTS.display,
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
  },
  darkDateMono: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: COLORS.calcDim,
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.calcGoldSoft,
    borderWidth: 1,
    borderColor: COLORS.calcBorderStrong,
  },
  goldBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.calcGoldLight,
  },

  searchInputWrap: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  darkSearchInput: {
    flex: 1,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    color: '#ffffff',
    fontFamily: FONTS.mono,
    fontSize: 13.5,
  },
  goldSearchBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: COLORS.calcGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  goldSearchText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.calcBg,
  },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  darkRecentChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.calcBorderStrong,
  },
  darkRecentChipText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.calcGoldLight,
  },

  darkResultBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 15,
  },
  emptyTrackRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  darkMutedText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.calcMuted,
  },
  liveOrderWrap: { gap: 12 },
  liveOrderHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  darkOrderCode: {
    fontFamily: FONTS.mono,
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: COLORS.calcGold,
  },
  darkOrderService: {
    fontFamily: FONTS.body,
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 2,
  },
  darkStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  darkStatusSage: {
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  darkStatusText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  stepperGrid: { flexDirection: 'row', gap: 6 },
  stageCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    gap: 6,
  },
  stageCardDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.42)',
  },
  stageCardActive: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    borderColor: 'rgba(251, 191, 36, 0.72)',
  },
  stageNode: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageNodeDone: { backgroundColor: COLORS.calcSage },
  stageNodeActive: { backgroundColor: COLORS.calcGold },
  stageNumText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.calcDim,
  },
  stageCardLbl: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '600',
    color: COLORS.calcDim,
    textAlign: 'center',
  },
  orderMetaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orderMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  orderMetaChipText: {
    fontFamily: FONTS.body,
    fontSize: 12,
    color: COLORS.calcMuted,
  },
});
