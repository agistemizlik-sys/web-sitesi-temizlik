import React, { useEffect, useState } from 'react';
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
  Sparkles,
  Radio,
  ArrowRight,
  Eye,
  Clock,
  Users,
  MapPin,
  CheckCircle2,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { MEDIA } from '../data/media';
import { INSPECTION_ROOMS } from '../data/cities';
import { lookupRemoteOrder } from '../utils/api';

const ROOM_MEDIA = {
  foyer: MEDIA.roomFoyer,
  living: MEDIA.roomLiving,
  bedroom: MEDIA.roomGallery,
  bathroom: MEDIA.roomTerrace,
};

const STEP_MEDIA = [
  MEDIA.svc_standart,
  MEDIA.city_Izmir,
  MEDIA.svc_detayli,
  MEDIA.roomLiving,
];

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
  onOpenCert,
}) {
  const { width: winW } = useWindowDimensions();
  const isWide = (winW || 390) >= 780;

  const [consoleStep, setConsoleStep] = useState(0);
  const [queryCode, setQueryCode] = useState('');
  const [tracked, setTracked] = useState(null);
  const [searching, setSearching] = useState(false);
  const [activeRoom, setActiveRoom] = useState(INSPECTION_ROOMS[0].id);

  const steps = dict.concierge.steps;
  const currentStep = steps[consoleStep] || steps[0];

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
      setTracked({ order: localMatch, isDemo: false });
    }

    const remote = await lookupRemoteOrder(code);
    setSearching(false);
    if (remote) {
      setTracked({ order: remote, isDemo: false });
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

  const handleDemoPreview = () => {
    const demoCode = 'RLX-DEMO-2026';
    setQueryCode(demoCode);
    setTracked({
      isDemo: true,
      order: {
        orderCode: demoCode,
        service: dict.concierge.demoService,
        city: dict.concierge.demoCity,
        date: dict.concierge.demoDate,
        time: '10:30',
        status: dict.concierge.demoStatus,
        staff: 'Zeliha K. & Emine D.',
      },
    });
  };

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

  const roomMeta = INSPECTION_ROOMS.find((r) => r.id === activeRoom) || INSPECTION_ROOMS[0];
  const roomCopy = dict.concierge.rooms[roomMeta.id] || dict.concierge.rooms.foyer;
  const stageLabels = dict.concierge.trackStages || ['Alındı', 'Yolda', 'Uygulama', 'Teslim'];

  const samuraiUri =
    typeof MEDIA.vid_samurai === 'string'
      ? MEDIA.vid_samurai
      : MEDIA.vid_samurai?.uri || MEDIA.vid_samurai?.default || '';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, isWide && { maxWidth: 1080 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* SECTION HEAD */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionNum}>01 · {dict.concierge.liveStreamTag}</Text>
        <Text style={[styles.sectionTitle, isWide && { fontSize: 36, lineHeight: 42 }]}>
          {dict.concierge.title}{' '}
          <Text style={styles.sectionTitleEm}>{dict.concierge.titleEm}</Text>
        </Text>
        <Text style={styles.sectionLead}>{dict.concierge.lead}</Text>
      </View>

      {/* 1. OBSIDIAN & GOLD LIVE ORDER COMMAND PANEL */}
      <View style={styles.darkHeroCard}>
        <View pointerEvents="none" style={styles.darkHeroBg}>
          <Image source={MEDIA.svc_kurumsal} style={StyleSheet.absoluteFill} resizeMode="cover" />
          {Platform.OS === 'web' && samuraiUri
            ? React.createElement('video', {
                src: samuraiUri,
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
                  opacity: 0.34,
                  pointerEvents: 'none',
                },
              })
            : null}
          <LinearGradient
            colors={['rgba(7, 11, 20, 0.72)', 'rgba(7, 11, 20, 0.88)', 'rgba(7, 11, 20, 0.96)']}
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

        {/* Search & Demo Row */}
        <View style={[styles.searchRow, isWide && { flexDirection: 'row', alignItems: 'center' }]}>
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

          <TouchableOpacity style={styles.glassDemoBtn} onPress={handleDemoPreview} activeOpacity={0.82}>
            <Eye size={14} color={COLORS.calcGoldLight} />
            <Text style={styles.glassDemoText}>{dict.concierge.trackDemoBtn}</Text>
          </TouchableOpacity>
        </View>

        {recentOrders && recentOrders.length > 0 && (
          <View style={styles.recentRow}>
            {recentOrders.slice(0, 3).map((o) => (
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
                    <View
                      style={[
                        styles.darkStatusPill,
                        tracked.isDemo ? styles.darkStatusGold : styles.darkStatusSage,
                      ]}
                    >
                      <Text
                        style={[
                          styles.darkStatusText,
                          { color: tracked.isDemo ? COLORS.calcGold : COLORS.calcSage },
                        ]}
                      >
                        {tracked.isDemo ? dict.concierge.demoBadge : order.status || stageLabels[0]}
                      </Text>
                    </View>
                  </View>

                  {/* 4-Stage Connected Visual Stepper */}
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

                  {tracked.isDemo && (
                    <Text style={styles.darkDemoNotice}>{dict.concierge.trackDemoNotice}</Text>
                  )}
                </View>
              );
            })()
          )}
        </View>

        {/* Integrated 4-Metric Luxury KPI Bar (Replaces ugly floating squiggle chart!) */}
        <View style={[styles.kpiStrip, isWide && styles.kpiStripWide]}>
          {dict.concierge.kpis.map((k, idx) => (
            <View key={idx} style={[styles.darkKpiTile, isWide && styles.darkKpiTileWide]}>
              <Text style={styles.darkKpiLbl}>{k.label}</Text>
              <Text style={styles.darkKpiVal}>{k.val}</Text>
              <Text style={styles.darkKpiSub}>{k.sub}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 2. LUXURY 4-STAGE OPERATIONS SHOWCASE (Photo-led — ZERO developer debug chat!) */}
      <View style={styles.showcaseCard}>
        <View style={styles.showcaseHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.goldEyebrow}>{dict.concierge.liveStreamTag}</Text>
            <Text style={styles.showcaseTitle}>{dict.concierge.consoleTitle}</Text>
          </View>
          <Text style={styles.stepCounterMono} numberOfLines={1}>
            {currentStep.stepLabel}
          </Text>
        </View>

        {/* 4 Step Tabs */}
        <View style={styles.stepTabsRow}>
          {steps.map((st, idx) => {
            const active = idx === consoleStep;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.stepTab, active && styles.stepTabActive]}
                onPress={() => setConsoleStep(idx)}
                activeOpacity={0.82}
              >
                <Text style={[styles.stepTabText, active && styles.stepTabTextActive]} numberOfLines={1}>
                  {st.tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${((consoleStep + 1) / steps.length) * 100}%` },
            ]}
          />
        </View>

        {/* Photo + Editorial Details Split */}
        <View style={[styles.stageSplit, isWide && styles.stageSplitWide]}>
          <View style={[styles.stagePhotoWrap, isWide && styles.stagePhotoWrapWide]}>
            <Image
              source={STEP_MEDIA[consoleStep] || MEDIA.svc_standart}
              style={styles.stagePhoto}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(12, 10, 9, 0.08)', 'rgba(12, 10, 9, 0.62)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.stagePhotoBadge}>
              <Text style={styles.stagePhotoBadgeText}>{currentStep.stepLabel}</Text>
            </View>
            <Text style={styles.stagePhotoCaption}>{currentStep.heading}</Text>
          </View>

          <View style={styles.stageInfoCol}>
            <Text style={styles.stageHeadline}>{currentStep.heading}</Text>
            <Text style={styles.stageDesc}>{currentStep.sub}</Text>

            {/* Clean Luxury Protocol Highlights (Human-readable — NO fn code strings!) */}
            <View style={styles.highlightsList}>
              {(currentStep.tools || []).map((item, i) => (
                <View key={i} style={styles.highlightRow}>
                  <CheckCircle2 size={15} color={COLORS.gold} />
                  <Text style={styles.highlightText}>{item.arg}</Text>
                </View>
              ))}
              {(currentStep.badges || []).map((b, i) => (
                <View key={`b-${i}`} style={styles.highlightRow}>
                  <ShieldCheck size={15} color={COLORS.sage} />
                  <Text style={styles.highlightText}>{b}</Text>
                </View>
              ))}
            </View>

            {/* Concierge Note Callout */}
            <View style={styles.conciergeQuoteBox}>
              <Text style={styles.conciergeQuoteText}>“{currentStep.agentMsg}”</Text>
            </View>

            <TouchableOpacity
              style={styles.nextStepBtn}
              onPress={() => setConsoleStep((c) => (c + 1) % steps.length)}
              activeOpacity={0.85}
            >
              <Text style={styles.nextStepBtnText}>
                {String(dict.concierge.nextStepBtn || '').replace(/\s*→\s*$/, '')}
              </Text>
              <ArrowRight size={14} color={COLORS.bg} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 3. 48-POINT ROOM-BY-ROOM PROTOCOL SHOWCASE */}
      <View style={styles.showcaseCard}>
        <View style={styles.protocolTopRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.protocolEyebrowRow}>
              <Sparkles size={14} color={COLORS.gold} />
              <Text style={styles.goldEyebrow}>{roomCopy.pointsLabel}</Text>
            </View>
            <Text style={styles.showcaseTitle}>{dict.concierge.inspectionTitle}</Text>
            <Text style={[styles.stageDesc, { marginTop: 4 }]}>{dict.concierge.inspectionSub}</Text>
          </View>
        </View>

        <View style={styles.roomTabsWrap}>
          {INSPECTION_ROOMS.map((r) => {
            const rCopy = dict.concierge.rooms[r.id];
            const active = r.id === activeRoom;
            return (
              <TouchableOpacity
                key={r.id}
                style={[styles.roomPill, active && styles.roomPillActive]}
                onPress={() => setActiveRoom(r.id)}
                activeOpacity={0.82}
              >
                <Text style={[styles.roomPillText, active && styles.roomPillTextActive]}>
                  {r.index} · {rCopy.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.stageSplit, isWide && styles.stageSplitWide]}>
          <View style={[styles.roomPhotoWrap, isWide && styles.stagePhotoWrapWide]}>
            <Image
              source={ROOM_MEDIA[roomMeta.id] || MEDIA.roomFoyer}
              style={styles.stagePhoto}
              resizeMode="cover"
            />
            <View style={styles.roomPointsTag}>
              <Text style={styles.roomPointsText}>{roomCopy.pointsLabel}</Text>
            </View>
          </View>

          <View style={styles.stageInfoCol}>
            <Text style={styles.stageHeadline}>{roomCopy.title}</Text>
            <View style={styles.checkList}>
              {roomCopy.items.map((item, idx) => (
                <View key={idx} style={styles.checkRow}>
                  <View style={styles.checkCircle}>
                    <Check size={11} color={COLORS.sage} strokeWidth={3} />
                  </View>
                  <Text style={styles.checkText}>{item}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.certCtaBtn} onPress={onOpenCert} activeOpacity={0.85}>
              <ShieldCheck size={16} color={COLORS.gold2} />
              <Text style={styles.certCtaText}>{dict.concierge.certBtn}</Text>
            </TouchableOpacity>
          </View>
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

  // 1. DARK OBSIDIAN & GOLD LIVE TRACKER CARD
  darkHeroCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0b1120',
    borderRadius: RADII.dash,
    borderWidth: 1.4,
    borderColor: COLORS.calcBorder,
    padding: 18,
    gap: 14,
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
    fontSize: 23,
    lineHeight: 28,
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
    gap: 5,
    backgroundColor: COLORS.calcGoldSoft,
    borderWidth: 1,
    borderColor: COLORS.calcBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  goldBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.calcGold,
  },

  searchRow: { gap: 10 },
  searchInputWrap: { flex: 1, flexDirection: 'row', gap: 8 },
  darkSearchInput: {
    flex: 1,
    height: 46,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.36)',
    backgroundColor: 'rgba(7, 11, 20, 0.92)',
    paddingHorizontal: 14,
    fontFamily: FONTS.mono,
    fontSize: 13,
    color: '#ffffff',
  },
  goldSearchBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: RADII.tile,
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
  glassDemoBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.44)',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  glassDemoText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: COLORS.calcGoldLight,
  },

  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  darkRecentChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.calcBorderSubtle,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
  },
  darkRecentChipText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.calcGoldLight,
  },

  darkResultBox: {
    backgroundColor: 'rgba(7, 11, 20, 0.78)',
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    padding: 14,
  },
  emptyTrackRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  darkOrderCode: {
    fontFamily: FONTS.mono,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.calcGold,
    letterSpacing: 0.8,
  },
  darkOrderService: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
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
  darkStatusGold: { backgroundColor: COLORS.calcGoldSoft, borderColor: COLORS.calcBorder },
  darkStatusSage: { backgroundColor: COLORS.calcSageSoft, borderColor: COLORS.calcSageLine },
  darkStatusText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },

  stepperGrid: { flexDirection: 'row', gap: 7 },
  stageCard: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
  },
  stageCardDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  stageCardActive: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    borderColor: COLORS.calcGold,
  },
  stageNode: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageNodeDone: { backgroundColor: COLORS.calcSage },
  stageNodeActive: { backgroundColor: COLORS.calcGold },
  stageNumText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.calcMuted },
  stageCardLbl: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.calcDim,
    textAlign: 'center',
  },

  orderMetaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orderMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  orderMetaChipText: { fontFamily: FONTS.body, fontSize: 12, fontWeight: '600', color: '#f8fafc' },
  darkDemoNotice: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.calcDim },

  kpiStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  kpiStripWide: { flexWrap: 'nowrap' },
  darkKpiTile: {
    width: '48.2%',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.22)',
    borderRadius: RADII.tile,
    padding: 12,
    gap: 3,
  },
  darkKpiTileWide: { flex: 1, width: undefined },
  darkKpiLbl: { fontFamily: FONTS.mono, fontSize: 9.5, color: COLORS.calcDim, letterSpacing: 0.7 },
  darkKpiVal: { fontFamily: FONTS.display, fontSize: 24, fontWeight: '700', color: COLORS.calcGold },
  darkKpiSub: { fontFamily: FONTS.body, fontSize: 11.5, fontWeight: '600', color: COLORS.calcSage },

  // 2. LUXURY VISUAL SHOWCASE CARDS
  showcaseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.dash,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 18,
    gap: 14,
    ...SHADOWS.soft,
  },
  showcaseHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 10,
  },
  goldEyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: COLORS.gold,
    marginBottom: 4,
  },
  showcaseTitle: {
    fontFamily: FONTS.display,
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '700',
    color: COLORS.ink,
  },
  stepCounterMono: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.gold2,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },

  stepTabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepTab: {
    flex: 1,
    minWidth: 105,
    height: 40,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  stepTabActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  stepTabText: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.ink2 },
  stepTabTextActive: { color: '#fde68a' },

  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.bgAlt,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.gold },

  stageSplit: { gap: 16 },
  stageSplitWide: { flexDirection: 'row', alignItems: 'stretch', gap: 22 },
  stagePhotoWrap: {
    width: '100%',
    height: 220,
    borderRadius: RADII.card,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#141210',
  },
  stagePhotoWrapWide: { width: '46%', height: undefined, minHeight: 280 },
  stagePhoto: { width: '100%', height: '100%' },
  stagePhotoBadge: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: 'rgba(12, 10, 9, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  stagePhotoBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#fde68a',
    letterSpacing: 1.1,
  },
  stagePhotoCaption: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    fontFamily: FONTS.display,
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
  },

  stageInfoCol: { flex: 1, gap: 12, justifyContent: 'space-between' },
  stageHeadline: {
    fontFamily: FONTS.display,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    color: COLORS.ink,
  },
  stageDesc: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.ink2,
  },

  highlightsList: { gap: 8 },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADII.tile,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  highlightText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.ink,
  },

  conciergeQuoteBox: {
    backgroundColor: '#fbf6ec',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.gold,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  conciergeQuoteText: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    fontStyle: 'italic',
    color: COLORS.ink2,
  },

  nextStepBtn: {
    height: 46,
    borderRadius: RADII.tile,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextStepBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.bg,
    textTransform: 'uppercase',
  },

  // 3. 48-POINT PROTOCOL
  protocolTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  protocolEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  roomTabsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roomPill: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.bg,
  },
  roomPillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  roomPillText: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.ink2 },
  roomPillTextActive: { color: '#fde68a' },

  roomPhotoWrap: {
    width: '100%',
    height: 210,
    borderRadius: RADII.card,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.bgAlt,
  },
  roomPointsTag: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: 'rgba(12, 10, 9, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  roomPointsText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#fde68a',
    letterSpacing: 1,
  },
  checkList: { gap: 9 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sageLine,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  certCtaBtn: {
    marginTop: 6,
    height: 48,
    borderRadius: RADII.tile,
    borderWidth: 1.2,
    borderColor: COLORS.goldLine,
    backgroundColor: COLORS.goldSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  certCtaText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.gold2,
  },
});
