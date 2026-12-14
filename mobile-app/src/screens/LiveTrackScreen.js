import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import {
  Search,
  Check,
  ShieldCheck,
  Sparkles,
  Radio,
  ArrowRight,
  Eye,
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

function normalizeOrderStage(statusStr) {
  const s = String(statusStr || '').toLowerCase();
  if (s.includes('tamam') || s.includes('complet') || s.includes('done')) return 3;
  if (s.includes('temiz') || s.includes('progress') || s.includes('aktif')) return 2;
  if (s.includes('yol') || s.includes('onay') || s.includes('confirm') || s.includes('enroute')) {
    return 1;
  }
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
  const [consoleStep, setConsoleStep] = useState(0);
  const [queryCode, setQueryCode] = useState('');
  const [tracked, setTracked] = useState(null); // { order, isDemo } | { notFound: true } | null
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* SECTION HEAD */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionNum}>{dict.concierge.num}</Text>
        <Text style={styles.sectionTitle}>
          {dict.concierge.title}{' '}
          <Text style={styles.sectionTitleEm}>{dict.concierge.titleEm}</Text>
        </Text>
        <Text style={styles.sectionLead}>{dict.concierge.lead}</Text>
      </View>

      {/* 1. LIVE ORDER TRACKER PANEL */}
      <View style={styles.panelCard}>
        <View style={styles.panelTopRow}>
          <View style={styles.panelTitleCol}>
            <Text style={styles.panelTitle}>{dict.concierge.dashTitle}</Text>
            <Text style={styles.dateMono}>{todayFormatted}</Text>
          </View>
          <View style={styles.liveBadge}>
            <Radio size={10} color={COLORS.sage} />
            <Text style={styles.liveBadgeText}>{dict.concierge.dashBadge}</Text>
          </View>
        </View>

        <View style={styles.trackInputRow}>
          <TextInput
            style={styles.trackInput}
            value={queryCode}
            onChangeText={setQueryCode}
            placeholder={dict.concierge.trackPlaceholder}
            placeholderTextColor={COLORS.ink3}
            autoCapitalize="characters"
            returnKeyType="search"
            onSubmitEditing={() => handleLookup(queryCode)}
          />
          <TouchableOpacity
            style={styles.trackSearchBtn}
            onPress={() => handleLookup(queryCode)}
            disabled={searching}
            activeOpacity={0.85}
          >
            <Search size={14} color={COLORS.bg} />
            <Text style={styles.trackSearchText}>{dict.concierge.trackBtn}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.trackHelperRow}>
          <TouchableOpacity style={styles.demoBtn} onPress={handleDemoPreview} activeOpacity={0.8}>
            <Eye size={13} color={COLORS.gold2} />
            <Text style={styles.demoBtnText}>{dict.concierge.trackDemoBtn}</Text>
          </TouchableOpacity>

          {recentOrders &&
            recentOrders.slice(0, 3).map((o) => (
              <TouchableOpacity
                key={o.orderCode}
                style={styles.recentChip}
                onPress={() => {
                  setQueryCode(o.orderCode);
                  handleLookup(o.orderCode);
                }}
              >
                <Text style={styles.recentChipText}>{o.orderCode}</Text>
              </TouchableOpacity>
            ))}
        </View>

        {/* Track Result Box */}
        <View style={styles.trackResultBox}>
          {!tracked ? (
            <Text style={styles.mutedText}>{dict.concierge.trackEmptyHint}</Text>
          ) : tracked.notFound ? (
            <Text style={[styles.mutedText, { color: COLORS.ember }]}>
              {dict.concierge.trackNotFound}
            </Text>
          ) : (
            (() => {
              const order = tracked.order;
              const stageIdx = normalizeOrderStage(order.status);
              const stageLabels = dict.concierge.trackStages || [
                'Alındı',
                'Yolda',
                'Uygulama',
                'Teslim',
              ];
              return (
                <View style={styles.liveOrderWrap}>
                  <View style={styles.liveOrderHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderCodeMono}>{order.orderCode || order.code}</Text>
                      <Text style={styles.orderSub}>
                        {order.service || dict.services.items.standart.title} ·{' '}
                        {order.city || 'İzmir'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        tracked.isDemo ? styles.statusPillGold : styles.statusPillSage,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: tracked.isDemo ? COLORS.gold2 : COLORS.sage },
                        ]}
                      >
                        {tracked.isDemo ? dict.concierge.demoBadge : order.status || stageLabels[0]}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stageRow}>
                    {stageLabels.map((lbl, idx) => {
                      const done = idx < stageIdx;
                      const active = idx === stageIdx;
                      return (
                        <View
                          key={lbl}
                          style={[
                            styles.stagePill,
                            done && styles.stagePillDone,
                            active && styles.stagePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.stageText,
                              (done || active) && styles.stageTextActive,
                            ]}
                            numberOfLines={1}
                          >
                            {lbl}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <Text style={styles.orderMetaLine}>
                    {order.date || ''} {order.time || ''}
                    {order.staff ? ` · ${dict.concierge.teamPrefix}: ${order.staff}` : ''}
                  </Text>
                  {tracked.isDemo && (
                    <Text style={styles.demoNotice}>{dict.concierge.trackDemoNotice}</Text>
                  )}
                </View>
              );
            })()
          )}
        </View>
      </View>

      {/* 2. 2x2 KPI GRID + SVG SPARKLINE */}
      <View style={styles.kpiGrid}>
        {dict.concierge.kpis.map((k, idx) => (
          <View key={idx} style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{k.label}</Text>
            <Text style={styles.kpiVal}>{k.val}</Text>
            <Text style={styles.kpiSub}>{k.sub}</Text>
          </View>
        ))}
      </View>

      <View style={styles.sparkCard}>
        <View style={styles.sparkHeader}>
          <Text style={styles.sparkTitle}>{dict.concierge.chartLabel}</Text>
          <Text style={styles.sparkVal}>99.8%</Text>
        </View>
        <Svg width="100%" height={78} viewBox="0 0 320 78">
          <Defs>
            <SvgGrad id="goldFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={COLORS.gold} stopOpacity="0.24" />
              <Stop offset="1" stopColor={COLORS.gold} stopOpacity="0.01" />
            </SvgGrad>
          </Defs>
          <Path
            d="M 8 56 C 46 50, 72 34, 112 38 C 152 42, 186 22, 224 24 C 260 26, 286 14, 312 10 L 312 74 L 8 74 Z"
            fill="url(#goldFill)"
          />
          <Path
            d="M 8 56 C 46 50, 72 34, 112 38 C 152 42, 186 22, 224 24 C 260 26, 286 14, 312 10"
            fill="none"
            stroke={COLORS.gold}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <Circle cx={112} cy={38} r={3.5} fill={COLORS.surface} stroke={COLORS.gold} strokeWidth={2} />
          <Circle cx={224} cy={24} r={3.5} fill={COLORS.surface} stroke={COLORS.gold} strokeWidth={2} />
          <Circle cx={312} cy={10} r={4.5} fill={COLORS.gold} />
        </Svg>
      </View>

      {/* 3. INTERACTIVE 4-STEP CONCIERGE CONSOLE */}
      <View style={styles.panelCard}>
        <View style={styles.consoleHead}>
          <View>
            <Text style={styles.consoleBrand}>{dict.concierge.consoleTitle}</Text>
            <Text style={styles.consoleSub}>{dict.concierge.consoleSub}</Text>
          </View>
          <View style={styles.onlinePill}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>{dict.concierge.consoleStatus}</Text>
          </View>
        </View>

        <View style={styles.stepTabsRow}>
          {steps.map((st, idx) => {
            const active = idx === consoleStep;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.consoleTab, active && styles.consoleTabActive]}
                onPress={() => setConsoleStep(idx)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.consoleTabText, active && styles.consoleTabTextActive]}
                  numberOfLines={1}
                >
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

        <View style={styles.consoleStepHeader}>
          <Text style={styles.stepMono}>{currentStep.stepLabel}</Text>
          <Text style={styles.consoleHeading}>{currentStep.heading}</Text>
          <Text style={styles.mutedText}>{currentStep.sub}</Text>
        </View>

        {/* Customer Bubble */}
        <View style={styles.msgCust}>
          <Text style={styles.msgMeta}>{currentStep.custTime}</Text>
          <Text style={styles.msgBody}>{currentStep.custMsg}</Text>
        </View>

        {/* Tool Chips */}
        <View style={styles.toolsStack}>
          {currentStep.tools.map((tool, i) => (
            <View key={i} style={styles.toolChip}>
              <Text style={styles.toolFn}>↳ {tool.fn}</Text>
              <Text style={styles.toolArg}>{tool.arg}</Text>
            </View>
          ))}
        </View>

        {/* Concierge Bubble */}
        <View style={styles.msgAgent}>
          <Text style={[styles.msgMeta, { color: COLORS.gold2 }]}>{currentStep.agentTime}</Text>
          <Text style={styles.msgBody}>{currentStep.agentMsg}</Text>
        </View>

        {/* Badges */}
        <View style={styles.consoleBadgesRow}>
          {currentStep.badges.map((b, i) => (
            <View
              key={i}
              style={[
                styles.consoleBadge,
                i === 0 ? styles.consoleBadgeSage : styles.consoleBadgeGold,
              ]}
            >
              <Text
                style={[
                  styles.consoleBadgeText,
                  { color: i === 0 ? COLORS.sage : COLORS.gold2 },
                ]}
              >
                {b}
              </Text>
            </View>
          ))}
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

      {/* 4. 48-POINT ROOM PROTOCOL */}
      <View style={styles.panelCard}>
        <View style={styles.protocolHead}>
          <Sparkles size={15} color={COLORS.gold} />
          <Text style={styles.panelTitle}>{dict.concierge.inspectionTitle}</Text>
        </View>
        <Text style={[styles.mutedText, { marginBottom: 12 }]}>
          {dict.concierge.inspectionSub}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.roomTabsScroll}
        >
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
        </ScrollView>

        <View style={styles.roomCardPreview}>
          <Image
            source={ROOM_MEDIA[roomMeta.id] || MEDIA.roomFoyer}
            style={styles.roomPhoto}
            resizeMode="cover"
          />
          <View style={styles.roomPointsTag}>
            <Text style={styles.roomPointsText}>{roomCopy.pointsLabel}</Text>
          </View>
        </View>

        <View style={styles.checkList}>
          {roomCopy.items.map((item, idx) => (
            <View key={idx} style={styles.checkRow}>
              <Check size={14} color={COLORS.sage} style={{ marginTop: 2 }} />
              <Text style={styles.checkText}>{item}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.certCtaBtn} onPress={onOpenCert} activeOpacity={0.85}>
          <ShieldCheck size={16} color={COLORS.gold2} />
          <Text style={styles.certCtaText}>{dict.concierge.certBtn}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16, width: '100%', maxWidth: 760, alignSelf: 'center' },

  sectionHead: { marginBottom: 2 },
  sectionNum: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    letterSpacing: 2,
    color: COLORS.gold,
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: FONTS.display,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: '700',
    color: COLORS.ink,
  },
  sectionTitleEm: { fontStyle: 'italic', color: COLORS.gold },
  sectionLead: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink2,
    marginTop: 6,
  },

  panelCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.dash,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 15,
    ...SHADOWS.soft,
  },
  panelTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  panelTitleCol: {
    flex: 1,
    flexShrink: 1,
    paddingRight: 4,
  },
  panelTitle: {
    fontFamily: FONTS.display,
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.ink,
    lineHeight: 21,
  },
  dateMono: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: COLORS.ink3,
    marginTop: 3,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sageLine,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    flexShrink: 0,
  },
  liveBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: COLORS.sage,
  },

  trackInputRow: { flexDirection: 'row', gap: 8 },
  trackInput: {
    flex: 1,
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    color: COLORS.ink,
  },
  trackSearchBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trackSearchText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.bg,
    letterSpacing: 0.8,
  },
  trackHelperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 32,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    backgroundColor: COLORS.goldSoft,
  },
  demoBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.gold2,
  },
  recentChip: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
  },
  recentChipText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.ink,
  },

  trackResultBox: {
    marginTop: 12,
    padding: 13,
    borderRadius: RADII.tile,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  mutedText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.ink2,
  },
  liveOrderWrap: { gap: 10 },
  liveOrderHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  orderCodeMono: {
    fontFamily: FONTS.mono,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.gold2,
  },
  orderSub: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.ink, marginTop: 2 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.btn,
    borderWidth: 1,
  },
  statusPillGold: { backgroundColor: COLORS.goldSoft, borderColor: COLORS.goldLine },
  statusPillSage: { backgroundColor: COLORS.sageSoft, borderColor: COLORS.sageLine },
  statusPillText: { fontFamily: FONTS.mono, fontSize: 9.5, fontWeight: '700' },
  stageRow: { flexDirection: 'row', gap: 5 },
  stagePill: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  stagePillDone: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sageLine,
  },
  stagePillActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  stageText: { fontFamily: FONTS.mono, fontSize: 9.5, fontWeight: '700', color: COLORS.ink3 },
  stageTextActive: { color: COLORS.gold },
  orderMetaLine: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.ink2 },
  demoNotice: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.ink3 },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    gap: 4,
    ...SHADOWS.soft,
  },
  kpiLabel: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.ink3, letterSpacing: 0.7 },
  kpiVal: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '700', color: COLORS.ink },
  kpiSub: { fontFamily: FONTS.body, fontSize: 11.5, color: COLORS.sage },

  sparkCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOWS.soft,
  },
  sparkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sparkTitle: { fontFamily: FONTS.mono, fontSize: 10.5, color: COLORS.ink2, fontWeight: '700' },
  sparkVal: { fontFamily: FONTS.mono, fontSize: 12, color: COLORS.gold2, fontWeight: '700' },

  consoleHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  consoleBrand: { fontFamily: FONTS.display, fontSize: 17, fontWeight: '700', color: COLORS.ink },
  consoleSub: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.ink3, marginTop: 2 },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.sage },
  onlineText: { fontFamily: FONTS.mono, fontSize: 8.5, fontWeight: '700', color: COLORS.sage },

  stepTabsRow: { flexDirection: 'row', gap: 5, marginBottom: 10 },
  consoleTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
  },
  consoleTabActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  consoleTabText: { fontFamily: FONTS.mono, fontSize: 9.5, fontWeight: '700', color: COLORS.ink2 },
  consoleTabTextActive: { color: COLORS.bg },

  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.bgAlt,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: { height: '100%', backgroundColor: COLORS.gold },
  consoleStepHeader: { marginBottom: 12, gap: 3 },
  stepMono: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.gold },
  consoleHeading: { fontFamily: FONTS.display, fontSize: 19, fontWeight: '700', color: COLORS.ink },

  msgCust: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    marginBottom: 8,
  },
  msgAgent: {
    backgroundColor: '#fffdf8',
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    padding: 12,
    marginTop: 8,
    marginBottom: 10,
  },
  msgMeta: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.ink3,
    marginBottom: 4,
  },
  msgBody: { fontFamily: FONTS.body, fontSize: 13.5, lineHeight: 19, color: COLORS.ink },
  toolsStack: { gap: 6 },
  toolChip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgAlt,
    borderRadius: RADII.btn,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  toolFn: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.ink },
  toolArg: { fontFamily: FONTS.mono, fontSize: 10.5, color: COLORS.gold2, flexShrink: 1 },

  consoleBadgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  consoleBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.btn,
    borderWidth: 1,
  },
  consoleBadgeSage: { backgroundColor: COLORS.sageSoft, borderColor: COLORS.sageLine },
  consoleBadgeGold: { backgroundColor: COLORS.goldSoft, borderColor: COLORS.goldLine },
  consoleBadgeText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700' },

  nextStepBtn: {
    height: 42,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  nextStepBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bg,
    letterSpacing: 1,
  },

  protocolHead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  roomTabsScroll: { gap: 7, paddingBottom: 12 },
  roomPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  roomPillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  roomPillText: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.ink2 },
  roomPillTextActive: { color: COLORS.bg },

  roomCardPreview: {
    width: '100%',
    height: 164,
    borderRadius: RADII.tile,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 12,
  },
  roomPhoto: { width: '100%', height: '100%' },
  roomPointsTag: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(24, 22, 19, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  roomPointsText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#fde68a',
  },
  checkList: { gap: 8, marginBottom: 14 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  checkText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.ink,
  },
  certCtaBtn: {
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    backgroundColor: COLORS.goldSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  certCtaText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.gold2,
  },
});
