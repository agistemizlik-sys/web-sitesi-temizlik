import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Check,
  MapPin,
  Copy,
  MessageCircle,
  Building2,
  Clock,
  Mail,
  Phone,
  Lock,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { MEDIA } from '../data/media';
import { HERO_FRAMES } from '../data/heroFrames';
import { SERVICES, formatMoney } from '../data/pricing';
import { COUNTRIES, CITIES, COMPANY, formatCityEta, buildWhatsAppUrl } from '../data/cities';
import { copyToClipboard, openExternalUrl } from '../utils/api';

const HERO_FRAME_COUNT = HERO_FRAMES.length;
const HERO_VIDEO_END_P = 0.8;

function resolveAssetUri(asset) {
  if (!asset) return '';
  if (typeof asset === 'string') return asset;
  return asset.uri || asset.default || '';
}

export default function ExploreScreen({
  lang,
  dict,
  activeCityId,
  currency,
  scrollTarget,
  onClearScrollTarget,
  onHeroPresenceChange,
  onSelectService,
  onSelectPackage,
  onSelectCountry,
  onSelectCity,
  onGoCalculator,
  onOpenVip,
  onOpenLegal,
  onShowToast,
}) {
  const { width: winW, height: winH } = useWindowDimensions();
  const stageH = Math.max(520, Math.round(winH || 800));
  const heroTrackH = Math.round(stageH * 2.85);
  const heroScrollable = Math.max(1, heroTrackH - stageH);

  const scrollRef = useRef(null);
  const heroCanvasRef = useRef(null);
  const loadedFramesRef = useRef(new Array(HERO_FRAME_COUNT).fill(null));
  const targetPRef = useRef(0);
  const currentPRef = useRef(0);
  const lastFrameRef = useRef(-1);
  const rafRef = useRef(null);
  const lastInHeroRef = useRef(true);
  const sectionY = useRef({});

  const [heroScrollPct, setHeroScrollPct] = useState(0);
  const [heroExitP, setHeroExitP] = useState(0);
  const [nativeFrameIdx, setNativeFrameIdx] = useState(0);
  const [countryTab, setCountryTab] = useState(lang === 'pl' ? 'PL' : 'TR');
  const [openFaq, setOpenFaq] = useState(0);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    setCountryTab(lang === 'pl' ? 'PL' : 'TR');
  }, [lang]);

  // Draw crisp HiDPI cover-cropped WebP frame on Web Canvas
  const drawFrameOnCanvas = (idx) => {
    if (Platform.OS !== 'web') return;
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const list = loadedFramesRef.current;
    let img = list[idx];
    if (!img) {
      for (let off = 1; off < HERO_FRAME_COUNT; off += 1) {
        if (idx - off >= 0 && list[idx - off]) {
          img = list[idx - off];
          break;
        }
        if (idx + off < HERO_FRAME_COUNT && list[idx + off]) {
          img = list[idx + off];
          break;
        }
      }
    }
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round((canvas.clientWidth || winW || 390) * dpr));
    const ch = Math.max(1, Math.round((canvas.clientHeight || stageH || 800) * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  };

  // Preload all 50 WebP frames progressively on Web (frame 0 + keyframes first)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    let alive = true;

    const loadIdx = (i) => {
      if (loadedFramesRef.current[i]) return;
      const uri = resolveAssetUri(HERO_FRAMES[i]);
      if (!uri) return;
      const img = new window.Image();
      img.decoding = 'async';
      img.onload = () => {
        if (!alive) return;
        loadedFramesRef.current[i] = img;
        const desired = Math.min(
          HERO_FRAME_COUNT - 1,
          Math.max(0, Math.round(Math.min(1, currentPRef.current / HERO_VIDEO_END_P) * (HERO_FRAME_COUNT - 1))),
        );
        if (i === 0 || Math.abs(i - desired) <= 1) {
          drawFrameOnCanvas(desired);
        }
      };
      img.src = uri;
    };

    loadIdx(0);
    for (let i = 4; i < HERO_FRAME_COUNT; i += 4) loadIdx(i);
    for (let i = 1; i < HERO_FRAME_COUNT; i += 1) {
      if (i % 4 !== 0) loadIdx(i);
    }

    return () => {
      alive = false;
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-paint active frame cleanly when viewport resizes
  useEffect(() => {
    if (Platform.OS === 'web') {
      drawFrameOnCanvas(Math.max(0, lastFrameRef.current));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winW, stageH]);

  useEffect(() => {
    if (!scrollTarget) return;
    if (scrollTarget === 'top') {
      lastInHeroRef.current = true;
      onHeroPresenceChange?.(true);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else if (sectionY.current[scrollTarget] !== undefined) {
      lastInHeroRef.current = false;
      onHeroPresenceChange?.(false);
      const baseOffset = scrollTarget === 'manifesto' ? 0 : sectionY.current.manifesto ?? heroTrackH;
      scrollRef.current?.scrollTo({
        y: Math.max(0, baseOffset + sectionY.current[scrollTarget] - 62),
        animated: true,
      });
    }
    onClearScrollTarget?.();
  }, [scrollTarget, onClearScrollTarget, heroTrackH, onHeroPresenceChange]);

  const applyProgress = (p) => {
    const videoP = Math.max(0, Math.min(1, p / HERO_VIDEO_END_P));
    const rawExit = Math.max(0, Math.min(1, (p - HERO_VIDEO_END_P) / (1 - HERO_VIDEO_END_P)));
    const easedExit = rawExit * rawExit * (3 - 2 * rawExit);

    const pct = Math.round(videoP * 100);
    setHeroScrollPct((prev) => (prev === pct ? prev : pct));
    setHeroExitP((prev) => (Math.abs(prev - easedExit) < 0.01 ? prev : easedExit));

    const frameIdx = Math.min(HERO_FRAME_COUNT - 1, Math.max(0, Math.round(videoP * (HERO_FRAME_COUNT - 1))));
    if (frameIdx !== lastFrameRef.current) {
      lastFrameRef.current = frameIdx;
      if (Platform.OS === 'web') {
        drawFrameOnCanvas(frameIdx);
      } else {
        setNativeFrameIdx(frameIdx);
      }
    }
  };

  const handleScroll = (e) => {
    const y = e?.nativeEvent?.contentOffset?.y || 0;
    const inHeroNow = y < Math.max(200, heroTrackH - stageH * 0.28);
    if (inHeroNow !== lastInHeroRef.current) {
      lastInHeroRef.current = inHeroNow;
      onHeroPresenceChange?.(inHeroNow);
    }

    const p = Math.max(0, Math.min(1, y / heroScrollable));
    targetPRef.current = p;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (!rafRef.current) {
        const step = () => {
          const diff = targetPRef.current - currentPRef.current;
          if (Math.abs(diff) < 0.001) {
            currentPRef.current = targetPRef.current;
            applyProgress(currentPRef.current);
            rafRef.current = null;
            return;
          }
          currentPRef.current += diff * 0.22;
          applyProgress(currentPRef.current);
          rafRef.current = window.requestAnimationFrame(step);
        };
        rafRef.current = window.requestAnimationFrame(step);
      }
    } else {
      currentPRef.current = p;
      applyProgress(p);
    }
  };

  const scrollPastHero = () => {
    const dest = sectionY.current.manifesto ?? Math.max(heroTrackH - 36, stageH);
    scrollRef.current?.scrollTo({ y: Math.max(0, dest - 56), animated: true });
  };

  const handleCopy = async (key, text) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    onShowToast?.(`${text} — ${dict.booking.copiedToast}`, 'success');
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const filteredCities = CITIES.filter((c) => c.country === countryTab);
  const isWide = (winW || 390) >= 700;
  const wordmarkSize = Math.min(116, Math.max(46, Math.round((winW || 390) * 0.125)));

  const heroStageInner = (
    <View
      style={[
        styles.heroFullStage,
        {
          height: stageH,
          borderRadius: Math.round(heroExitP * 34),
          opacity: Math.max(0.45, 1 - heroExitP * 0.45),
          transform: [
            { translateY: -heroExitP * 34 },
            { scale: 1 - heroExitP * 0.065 },
          ],
        },
      ]}
    >
      {/* Frame 0 Poster (Instant LCP, zero black flash ever) */}
      <Image
        source={HERO_FRAMES[Platform.OS === 'web' ? 0 : nativeFrameIdx]}
        style={styles.heroFullMedia}
        resizeMode="cover"
      />

      {/* 60fps 50-Frame HD WebP Scrubbing Canvas on Web */}
      {Platform.OS === 'web'
        ? React.createElement('canvas', {
            ref: heroCanvasRef,
            style: {
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              display: 'block',
              pointerEvents: 'none',
            },
          })
        : null}

      <LinearGradient
        colors={[
          'rgba(12, 10, 9, 0.56)',
          'rgba(12, 10, 9, 0.14)',
          'rgba(12, 10, 9, 0.24)',
          'rgba(12, 10, 9, 0.80)',
        ]}
        locations={[0, 0.28, 0.68, 1]}
        style={[styles.heroOverlay, { paddingBottom: isWide ? 88 : 138 }]}
      >
        {/* Top Meta Strip (below floating header) */}
        <View style={[styles.heroTopBar, { opacity: Math.max(0, 1 - heroExitP * 1.2) }]}>
          <View style={styles.frostedBadge}>
            <Text style={styles.frostedBadgeText} numberOfLines={1}>
              {dict.hero.eyebrow}
            </Text>
          </View>
          <View style={styles.frostedStep}>
            <Text style={styles.frostedStepText}>
              {String(heroScrollPct).padStart(2, '0')}%
            </Text>
          </View>
        </View>

        {/* Centered Monumental RELAXAX Wordmark */}
        <View
          style={[
            styles.heroCenterBrand,
            {
              opacity: Math.max(0, 1 - heroExitP * 1.35),
              transform: [
                { translateY: -(heroScrollPct / 100) * 14 - heroExitP * 46 },
                { scale: 1 + (heroScrollPct / 100) * 0.055 - heroExitP * 0.08 },
              ],
            },
          ]}
        >
          <Text style={[styles.heroWordmark, { fontSize: wordmarkSize, lineHeight: Math.round(wordmarkSize * 1.04) }]}>
            RELAXAX
          </Text>
          <Text style={styles.heroSubtitle}>
            {dict.hero.stops.foyer.title}{' '}
            <Text style={styles.heroTitleEm}>{dict.hero.stops.foyer.titleEm}</Text>
          </Text>
        </View>

        {/* Bottom CTAs + Golden Scroll Track + Downward Transition Cue */}
        <View
          style={[
            styles.heroBottomStack,
            {
              opacity: Math.max(0, 1 - heroExitP * 1.4),
              transform: [{ translateY: heroExitP * 24 }],
            },
          ]}
        >
          <View style={styles.heroCtaRow}>
            <TouchableOpacity
              style={styles.heroGoldBtn}
              onPress={onGoCalculator}
              activeOpacity={0.86}
            >
              <Text style={styles.heroGoldBtnText}>{dict.hero.ctaPrimary}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.heroGlassBtn}
              onPress={() => {
                const base = sectionY.current.manifesto ?? heroTrackH;
                const y = base + (sectionY.current.services ?? 300);
                scrollRef.current?.scrollTo({ y: Math.max(0, y - 62), animated: true });
              }}
              activeOpacity={0.82}
            >
              <Text style={styles.heroGlassBtnText}>{dict.hero.ctaSecondary}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroScrollTrack}>
            <View
              style={[
                styles.heroScrollFill,
                { width: `${Math.max(4, heroScrollPct)}%` },
              ]}
            />
          </View>

          <TouchableOpacity onPress={scrollPastHero} activeOpacity={0.8}>
            <Text style={styles.heroScrollCue}>
              {dict.hero.scrollCue || dict.hero.hint}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cinematic Downward Transition Pill (Reveals as video completes 100%) */}
        {heroExitP > 0.04 && (
          <TouchableOpacity
            style={[
              styles.heroExitPill,
              {
                opacity: Math.min(1, heroExitP * 1.25),
                transform: [{ translateY: (1 - heroExitP) * 26 }],
              },
            ]}
            onPress={scrollPastHero}
            activeOpacity={0.85}
          >
            <View style={styles.heroExitBeam} />
            <ChevronDown size={18} color="#fde68a" />
            <ChevronDown size={14} color="rgba(253, 230, 138, 0.65)" style={{ marginTop: -10 }} />
          </TouchableOpacity>
        )}
      </LinearGradient>
    </View>
  );

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={16}
    >
      {/* 1. FULL-SCREEN 100VH STICKY SCROLL-SCRUB HERO TRACK */}
      <View style={[styles.heroTrack, { height: heroTrackH }]}>
        {Platform.OS === 'web'
          ? React.createElement(
              'div',
              {
                style: {
                  position: 'sticky',
                  top: 0,
                  width: '100%',
                  height: `${stageH}px`,
                  overflow: 'hidden',
                  backgroundColor: '#0d0c0b',
                },
              },
              heroStageInner,
            )
          : heroStageInner}
      </View>

      {/* RISING ALABASTER CURTAIN SHEET (Cinematic Downward Transition Landing) */}
      <View
        style={[
          styles.sectionsSheet,
          {
            transform: [{ translateY: (1 - heroExitP) * 20 }],
          },
        ]}
        onLayout={(e) => {
          sectionY.current.manifesto = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sheetTopHandle} />
        <View style={[styles.sectionsInner, isWide && { maxWidth: 1080 }]}>
          {/* 2. MANIFESTO STRIP (with archived luxury interior visuals) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionEyebrow}>{dict.manifesto.eyebrow}</Text>
            <View style={[styles.manifestoStack, isWide && styles.threeColRow]}>
              {dict.manifesto.items.map((item, idx) => {
                const manifestoMedia = [
                  MEDIA.svc_detayli,
                  MEDIA.roomLiving,
                  MEDIA.svc_dezenfeksiyon,
                ];
                return (
                  <View key={item.num} style={[styles.manifestoCard, isWide && styles.threeColItem]}>
                    <View style={styles.manifestoMediaWrap}>
                      <Image
                        source={manifestoMedia[idx] || MEDIA.svc_detayli}
                        style={styles.manifestoImg}
                        resizeMode="cover"
                      />
                      <View style={styles.manifestoNumPill}>
                        <Text style={styles.manifestoNumText}>{item.num}</Text>
                      </View>
                    </View>
                    <View style={styles.manifestoBody}>
                      <Text style={styles.manifestoTitle}>{item.title}</Text>
                      <Text style={styles.mutedBody}>{item.desc}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={styles.manifestoFoot}>{dict.manifesto.foot}</Text>
          </View>

      {/* 2B. 01 COUNTRY & ACTIVE CITIES (TR: Izmir, Gaziantep, Kocaeli | PL: Warsaw, Krakow | DE: Inactive) */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.cities = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>01</Text>
          <Text style={styles.sectionTitle}>
            {dict.cities.title} <Text style={styles.sectionTitleEm}>{dict.cities.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.cities.lead}</Text>
        </View>

        {/* 3 Country Selector Cards (with scenic visuals & archived HD flags) */}
        <View style={[styles.countryCardsStack, isWide && styles.threeColRow]}>
          {COUNTRIES.map((country) => {
            const isSelected = country.active && country.id === countryTab;
            const cName = country.name[lang] || country.name.tr;
            const cHint = country.citiesHint[lang] || country.citiesHint.tr;
            const cStatus = country.status[lang] || country.status.tr;
            const countryBg =
              country.id === 'TR'
                ? MEDIA.city_Izmir
                : country.id === 'PL'
                  ? MEDIA.city_Warszawa
                  : MEDIA.banner_DE_soon;
            const countryFlag =
              country.id === 'TR'
                ? MEDIA.country_TR
                : country.id === 'PL'
                  ? MEDIA.country_PL
                  : null;

            return (
              <TouchableOpacity
                key={country.id}
                disabled={!country.active}
                style={[
                  styles.countryCard,
                  isWide && styles.threeColItem,
                  isSelected && styles.countryCardActive,
                  !country.active && styles.countryCardInactive,
                ]}
                onPress={() => {
                  if (!country.active) return;
                  setCountryTab(country.id);
                  onSelectCountry?.(country.id);
                }}
                activeOpacity={0.82}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected, disabled: !country.active }}
              >
                <View style={styles.countryMediaWrap}>
                  <Image
                    source={countryBg}
                    style={[styles.countryBgImg, !country.active && { opacity: 0.45 }]}
                    resizeMode="cover"
                  />
                  <LinearGradient
                    colors={['rgba(12, 10, 9, 0.12)', 'rgba(12, 10, 9, 0.56)']}
                    style={StyleSheet.absoluteFill}
                  />
                  {countryFlag && (
                    <View style={styles.countryFlagWrap}>
                      <Image source={countryFlag} style={styles.countryFlagImg} resizeMode="cover" />
                    </View>
                  )}
                </View>

                <View style={styles.countryCardBody}>
                  <View style={styles.countryCardTop}>
                    <View
                      style={[
                        styles.countryCodePill,
                        !country.active && styles.countryCodePillMuted,
                      ]}
                    >
                      <Text
                        style={[
                          styles.countryCodeText,
                          !country.active && styles.countryCodeTextMuted,
                        ]}
                      >
                        {country.code}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.countryStatusPill,
                        country.active ? styles.countryStatusActive : styles.countryStatusMuted,
                      ]}
                    >
                      {!country.active && <Lock size={10} color={COLORS.ink3} />}
                      <Text
                        style={[
                          styles.countryStatusText,
                          { color: country.active ? COLORS.sage : COLORS.ink3 },
                        ]}
                      >
                        {cStatus}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.countryCardName,
                      !country.active && { color: COLORS.ink3 },
                    ]}
                  >
                    {cName}
                  </Text>
                  <Text style={styles.countryCardHint}>{cHint}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Cities Grid for Selected Country (3 symmetric cols on desktop, 2+1 full-span on mobile) */}
        <View style={styles.citiesGrid}>
          {filteredCities.map((city, idx) => {
            const isSelected = city.id === activeCityId;
            const cityName = city.name[lang] || city.name.tr;
            const cityRegion = city.region[lang] || city.region.tr;
            const imgSrc = MEDIA[`city_${city.id}`] || MEDIA.city_Izmir;
            const isFullSpan = !isWide && filteredCities.length === 3 && idx === 0;
            const desktopColStyle = isWide
              ? filteredCities.length === 3
                ? styles.threeColItem
                : { width: '48.8%' }
              : null;

            return (
              <TouchableOpacity
                key={city.id}
                style={[
                  styles.cityCard,
                  isFullSpan && styles.cityCardFull,
                  desktopColStyle,
                  isSelected && styles.cityCardSelected,
                ]}
                onPress={() => onSelectCity(city.id)}
                activeOpacity={0.86}
              >
                <View style={[styles.cityMediaWrap, (isFullSpan || isWide) && { height: 152 }]}>
                  <Image source={imgSrc} style={styles.cityImg} resizeMode="cover" />
                  <View style={styles.cityEtaPill}>
                    <Text style={styles.cityEtaText}>{formatCityEta(city, lang)}</Text>
                  </View>
                  {isSelected && (
                    <View style={styles.cityActivePill}>
                      <Text style={styles.cityActiveText}>{dict.cities.activeLabel}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.cityBody}>
                  <Text style={styles.cityName}>{cityName}</Text>
                  <View style={styles.cityRegionRow}>
                    <MapPin size={11} color={COLORS.gold} />
                    <Text style={styles.cityRegion} numberOfLines={1}>
                      {cityRegion}
                    </Text>
                  </View>
                  <Text style={styles.cityDistrictCount}>
                    {city.districts.slice(0, 3).join(' · ')}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 3. 02 SERVICES */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.services = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>02</Text>
          <Text style={styles.sectionTitle}>
            {dict.services.title} <Text style={styles.sectionTitleEm}>{dict.services.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.services.lead}</Text>
        </View>

        <View style={[styles.servicesList, isWide && styles.threeColRow]}>
          {Object.values(SERVICES).map((svc) => {
            const copy = dict.services.items[svc.id];
            const tags = svc.tags[lang] || svc.tags.tr;
            const startPrice = formatMoney(svc.base[currency], currency);
            const imgSrc = MEDIA[`svc_${svc.id}`] || MEDIA.svc_standart;
            const svcVideoMap = {
              standart: MEDIA.vid_monalisa,
              detayli: MEDIA.vid_astronaut,
              tasinma: MEDIA.vid_victorian,
              insaat: MEDIA.vid_knight,
              kurumsal: MEDIA.vid_roman,
              dezenfeksiyon: MEDIA.vid_samurai,
            };
            const vidAsset = svcVideoMap[svc.id];
            const vidUri =
              typeof vidAsset === 'string'
                ? vidAsset
                : vidAsset?.uri || vidAsset?.default || '';
            const posterUri =
              typeof imgSrc === 'string'
                ? imgSrc
                : imgSrc?.uri || imgSrc?.default || '';

            return (
              <View key={svc.id} style={[styles.svcCard, isWide && styles.threeColItem]}>
                <View style={styles.svcMediaWrap}>
                  <Image source={imgSrc} style={styles.svcImage} resizeMode="cover" />
                  {Platform.OS === 'web' && vidUri
                    ? React.createElement('video', {
                        src: vidUri,
                        poster: posterUri,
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
                          objectPosition: 'center 22%',
                          pointerEvents: 'none',
                        },
                      })
                    : null}
                  <View style={styles.svcPriceBadge}>
                    <Text style={styles.svcPriceText}>
                      {dict.services.fromLabel} {startPrice}
                    </Text>
                  </View>
                </View>

                <View style={styles.svcBody}>
                  <View style={styles.svcTitleRow}>
                    <Text style={styles.svcIndex}>{svc.index}</Text>
                    <Text style={styles.svcTitle}>{copy.title}</Text>
                  </View>
                  <Text style={styles.mutedBody}>{copy.desc}</Text>

                  <View style={styles.tagsRow}>
                    {tags.map((tg) => (
                      <View key={tg} style={styles.tagPill}>
                        <Text style={styles.tagPillText}>{tg}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity
                    style={styles.svcActionBtn}
                    onPress={() => onSelectService(svc.id)}
                    activeOpacity={0.82}
                  >
                    <Text style={styles.svcActionText}>{dict.services.ctaCard}</Text>
                    <ArrowUpRight size={14} color={COLORS.gold2} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* 4. 03 PACKAGES (with archived luxury visual headers + fixed full-height CTA buttons!) */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.packages = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>03</Text>
          <Text style={styles.sectionTitle}>
            {dict.packages.title} <Text style={styles.sectionTitleEm}>{dict.packages.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.packages.lead}</Text>
        </View>

        <View style={[styles.packagesStack, isWide && styles.threeColRow]}>
          {dict.packages.items.map((pkg, pkgIdx) => {
            const isRec = Boolean(pkg.recommended);
            const pkgMedia = [MEDIA.svc_standart, MEDIA.roomFoyer, MEDIA.svc_kurumsal];
            return (
              <View
                key={pkg.name}
                style={[styles.pkgCard, isWide && styles.threeColItem, isRec && styles.pkgCardRec]}
              >
                <View style={styles.pkgMediaWrap}>
                  <Image
                    source={pkgMedia[pkgIdx] || MEDIA.svc_standart}
                    style={styles.pkgMediaImg}
                    resizeMode="cover"
                  />
                  <LinearGradient
                    colors={['rgba(12, 10, 9, 0.08)', 'rgba(12, 10, 9, 0.50)']}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.pkgMediaBadges}>
                    {isRec && (
                      <View style={styles.recBadge}>
                        <Text style={styles.recBadgeText}>{dict.packages.recBadge}</Text>
                      </View>
                    )}
                    <View style={styles.discBadge}>
                      <Text style={styles.discBadgeText}>{pkg.discount}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.pkgCardBody}>
                  <View style={styles.pkgTopRow}>
                    <Text style={styles.pkgIndex}>{pkg.index}</Text>
                  </View>

                  <Text style={styles.pkgName}>{pkg.name}</Text>
                  <Text style={styles.mutedBody}>{pkg.desc}</Text>

                  <View style={styles.pkgFeatures}>
                    {pkg.features.map((feat, idx) => (
                      <View key={idx} style={styles.pkgFeatureRow}>
                        <Check size={14} color={COLORS.sage} style={{ marginTop: 2 }} />
                        <Text style={styles.pkgFeatureText}>{feat}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity
                    style={isRec ? styles.pkgCtaPrimary : styles.pkgCtaSecondary}
                    onPress={() => onSelectPackage(pkg.freq)}
                    activeOpacity={0.85}
                  >
                    <Text style={isRec ? styles.primaryInkBtnText : styles.secondaryLineBtnText}>
                      {pkg.cta}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* 5. 04 FAQ ACCORDION */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.faq = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>04</Text>
          <Text style={styles.sectionTitle}>
            {dict.faq.title} <Text style={styles.sectionTitleEm}>{dict.faq.titleEm}</Text>
          </Text>
        </View>

        <View style={styles.faqList}>
          {dict.faq.items.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.faqCard, expanded && styles.faqCardOpen]}
                onPress={() => setOpenFaq(expanded ? -1 : idx)}
                activeOpacity={0.82}
              >
                <View style={styles.faqHeadRow}>
                  <Text style={styles.faqQ}>{item.q}</Text>
                  {expanded ? (
                    <ChevronUp size={18} color={COLORS.gold} />
                  ) : (
                    <ChevronDown size={18} color={COLORS.ink3} />
                  )}
                </View>
                {expanded && <Text style={styles.faqA}>{item.a}</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 7. DIRECT CONTACT & OVERSIZED EDITORIAL FOOTER */}
      <View
        style={styles.contactCard}
        onLayout={(e) => {
          sectionY.current.contact = e.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.sectionTitle}>
          {dict.contact.title} <Text style={styles.sectionTitleEm}>{dict.contact.titleEm}</Text>
        </Text>
        <Text style={[styles.sectionLead, { marginTop: 6 }]}>{dict.contact.lead}</Text>

        <View style={styles.contactRows}>
          <View style={styles.contactRow}>
            <View style={styles.contactInfo}>
              <View style={styles.contactLblRow}>
                <Mail size={12} color={COLORS.gold} />
                <Text style={styles.contactLbl}>{dict.contact.emailLabel}</Text>
              </View>
              <Text style={styles.contactVal}>{COMPANY.email}</Text>
            </View>
            <TouchableOpacity
              style={styles.copyChip}
              onPress={() => handleCopy('email', COMPANY.email)}
            >
              <Copy size={12} color={COLORS.ink} />
              <Text style={styles.copyChipText}>
                {copiedKey === 'email' ? dict.contact.copiedBtn : dict.contact.copyBtn}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.contactRow}>
            <View style={styles.contactInfo}>
              <View style={styles.contactLblRow}>
                <Phone size={12} color={COLORS.gold} />
                <Text style={styles.contactLbl}>{dict.contact.phoneLabel}</Text>
              </View>
              <Text style={styles.contactVal}>{COMPANY.phoneDisplay}</Text>
            </View>
            <TouchableOpacity
              style={styles.copyChip}
              onPress={() => handleCopy('phone', COMPANY.phoneDisplay)}
            >
              <Copy size={12} color={COLORS.ink} />
              <Text style={styles.copyChipText}>
                {copiedKey === 'phone' ? dict.contact.copiedBtn : dict.contact.copyBtn}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.contactRow}>
            <View style={styles.contactInfo}>
              <View style={styles.contactLblRow}>
                <Clock size={12} color={COLORS.sage} />
                <Text style={styles.contactLbl}>{dict.contact.hoursLabel}</Text>
              </View>
              <Text style={styles.contactVal}>{COMPANY.workingHours}</Text>
            </View>
            <View style={styles.activeDotPill}>
              <View style={styles.sageDot} />
              <Text style={styles.activeDotText}>{dict.contact.activeStatus}</Text>
            </View>
          </View>
        </View>

        <View style={styles.contactBtnStack}>
          <TouchableOpacity
            style={styles.waSolidBtn}
            onPress={() =>
              openExternalUrl(
                buildWhatsAppUrl(`Merhaba RELAXAX, temizlik randevusu hakkında bilgi almak istiyorum.`),
              )
            }
            activeOpacity={0.85}
          >
            <MessageCircle size={16} color="#ffffff" />
            <Text style={styles.waSolidBtnText}>{dict.contact.whatsappDirect}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.vipOutlineBtn} onPress={onOpenVip} activeOpacity={0.82}>
            <Building2 size={15} color={COLORS.gold2} />
            <Text style={styles.vipOutlineBtnText}>{dict.contact.vipBtn}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* CINEMATIC EDITORIAL FOOTER (Batman Cat Rooftop Video) */}
      <View style={styles.footer}>
        <Image
          source={MEDIA.footerCatPoster}
          style={styles.footerBgMedia}
          resizeMode="cover"
        />
        {Platform.OS === 'web'
          ? React.createElement('video', {
              src:
                typeof MEDIA.footerCatVideo === 'string'
                  ? MEDIA.footerCatVideo
                  : MEDIA.footerCatVideo?.uri || MEDIA.footerCatVideo?.default || '',
              poster:
                typeof MEDIA.footerCatPoster === 'string'
                  ? MEDIA.footerCatPoster
                  : MEDIA.footerCatPoster?.uri || MEDIA.footerCatPoster?.default || '',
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
                objectPosition: '28% 82%',
                pointerEvents: 'none',
              },
            })
          : null}
        <LinearGradient
          colors={[
            'rgba(7, 11, 20, 0.80)',
            'rgba(7, 11, 20, 0.28)',
            'rgba(7, 11, 20, 0.45)',
            'rgba(7, 11, 20, 0.90)',
          ]}
          locations={[0, 0.42, 0.72, 1]}
          style={styles.footerScrim}
        >
          <View style={styles.footerUpper}>
            <Text style={styles.footerWordmark}>RELAXAX</Text>
            <Text style={styles.footerClaim}>{dict.footer.claim}</Text>
          </View>

          <View style={styles.footerLower}>
            <View style={styles.legalLinksWrap}>
              <TouchableOpacity onPress={() => onOpenLegal('terms')}>
                <Text style={styles.legalLink}>{dict.footer.legalTerms}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onOpenLegal('kvkk')}>
                <Text style={styles.legalLink}>{dict.footer.legalKvkk}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onOpenLegal('cancel')}>
                <Text style={styles.legalLink}>{dict.footer.legalCancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onOpenLegal('distance')}>
                <Text style={styles.legalLink}>{dict.footer.legalDistance}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.footerAddress}>
              TR: {COMPANY.addressTR}
              {'\n'}PL: {COMPANY.addressPL}
            </Text>
            <Text style={styles.footerCopy}>{dict.footer.copyright}</Text>
          </View>
        </LinearGradient>
      </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0d0c0b' },
  content: { padding: 0, paddingBottom: 112, backgroundColor: COLORS.bg },

  heroTrack: {
    width: '100%',
    backgroundColor: '#0d0c0b',
    overflow: 'visible',
  },
  heroFullStage: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0d0c0b',
  },
  heroFullMedia: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingTop: 72,
    paddingHorizontal: 18,
    paddingBottom: 88,
  },
  heroTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  frostedBadge: {
    flexShrink: 1,
    backgroundColor: 'rgba(12, 10, 9, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.btn,
  },
  frostedBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#f7f4ee',
  },
  frostedStep: {
    backgroundColor: 'rgba(24, 22, 19, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  frostedStepText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#fef3c7',
    letterSpacing: 0.7,
  },
  heroCenterBrand: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  heroWordmark: {
    fontFamily: FONTS.display,
    fontWeight: '700',
    letterSpacing: 10,
    color: '#ffffff',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 6 },
    textShadowRadius: 24,
  },
  heroSubtitle: {
    fontFamily: FONTS.display,
    fontSize: 19,
    lineHeight: 24,
    color: 'rgba(247, 244, 238, 0.94)',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  heroTitleEm: {
    fontStyle: 'italic',
    color: '#fde68a',
  },
  heroBottomStack: {
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  heroGoldBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.calcGold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  heroGoldBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.calcBg,
  },
  heroGlassBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  heroGlassBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: '#ffffff',
  },
  heroScrollTrack: {
    width: '68%',
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    overflow: 'hidden',
  },
  heroScrollFill: {
    height: '100%',
    backgroundColor: '#fbbf24',
  },
  heroScrollCue: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    letterSpacing: 1.2,
    color: 'rgba(247, 244, 238, 0.9)',
    textAlign: 'center',
  },
  heroExitPill: {
    position: 'absolute',
    bottom: 84,
    alignSelf: 'center',
    backgroundColor: 'rgba(12, 10, 9, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.58)',
    borderRadius: RADII.pill,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroExitBeam: {
    width: 2,
    height: 16,
    backgroundColor: '#fbbf24',
    marginBottom: 4,
  },

  sectionsSheet: {
    backgroundColor: COLORS.bg,
    marginTop: -38,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderTopWidth: 1,
    borderTopColor: 'rgba(212, 165, 86, 0.45)',
    paddingTop: 12,
    ...SHADOWS.card,
  },
  sheetTopHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(155, 112, 36, 0.35)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sectionsInner: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 14,
  },
  heroCtaRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  primaryInkBtn: {
    flex: 1,
    height: 45,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  primaryInkBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.bg,
  },
  secondaryLineBtn: {
    flex: 1,
    height: 45,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryLineBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.ink,
  },

  sectionBlock: {
    marginTop: 28,
  },
  sectionEyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 2,
    color: COLORS.gold,
    fontWeight: '700',
    marginBottom: 10,
  },
  sectionHead: {
    marginBottom: 14,
  },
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
  sectionTitleEm: {
    fontStyle: 'italic',
    color: COLORS.gold,
  },
  sectionLead: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink2,
    marginTop: 6,
  },

  threeColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 14,
  },
  threeColItem: {
    width: '31.6%',
  },

  manifestoStack: { gap: 12 },
  manifestoCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADII.card,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  manifestoMediaWrap: {
    width: '100%',
    height: 136,
    position: 'relative',
    backgroundColor: '#141210',
  },
  manifestoImg: { width: '100%', height: '100%' },
  manifestoNumPill: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(12, 10, 9, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.52)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  manifestoNumText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#fde68a',
  },
  manifestoBody: {
    padding: 15,
    gap: 6,
  },
  manifestoTitle: {
    fontFamily: FONTS.display,
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
  },
  manifestoFoot: {
    marginTop: 12,
    fontFamily: FONTS.display,
    fontStyle: 'italic',
    fontSize: 15,
    color: COLORS.gold2,
    textAlign: 'right',
  },
  mutedBody: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.ink2,
  },

  servicesList: { gap: 14 },
  svcCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  svcMediaWrap: {
    width: '100%',
    height: 172,
    position: 'relative',
    backgroundColor: COLORS.bgAlt,
  },
  svcImage: { width: '100%', height: '100%' },
  svcPriceBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(247, 244, 238, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
  },
  svcPriceText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  svcBody: { padding: 14, gap: 8, flex: 1 },
  svcTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  svcIndex: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', color: COLORS.gold },
  svcTitle: {
    flex: 1,
    fontFamily: FONTS.display,
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.ink,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  tagPill: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.btn,
  },
  tagPillText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: COLORS.ink2,
  },
  svcActionBtn: {
    marginTop: 'auto',
    height: 42,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    backgroundColor: COLORS.goldSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  svcActionText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.gold2,
  },

  packagesStack: { gap: 14 },
  pkgCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  pkgCardRec: {
    borderColor: COLORS.gold,
    borderWidth: 1.6,
    backgroundColor: '#fffdf9',
  },
  pkgMediaWrap: {
    width: '100%',
    height: 132,
    position: 'relative',
    backgroundColor: '#141210',
  },
  pkgMediaImg: { width: '100%', height: '100%' },
  pkgMediaBadges: {
    position: 'absolute',
    right: 10,
    top: 10,
    flexDirection: 'row',
    gap: 6,
  },
  pkgCardBody: {
    padding: 16,
    gap: 10,
    flex: 1,
  },
  pkgTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pkgIndex: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.ink3,
    letterSpacing: 1,
  },
  pkgBadges: { flexDirection: 'row', gap: 6 },
  recBadge: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.btn,
  },
  recBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: '#fde68a',
    letterSpacing: 0.8,
  },
  discBadge: {
    backgroundColor: 'rgba(247, 244, 238, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.sageLine,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.btn,
  },
  discBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.sage,
  },
  pkgName: {
    fontFamily: FONTS.display,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
  },
  pkgFeatures: { gap: 7, marginVertical: 4, flex: 1 },
  pkgFeatureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pkgFeatureText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.ink,
  },
  pkgCtaPrimary: {
    width: '100%',
    height: 46,
    minHeight: 46,
    marginTop: 6,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  pkgCtaSecondary: {
    width: '100%',
    height: 46,
    minHeight: 46,
    marginTop: 6,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },

  countryCardsStack: {
    gap: 10,
    marginBottom: 16,
  },
  countryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.line2,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  countryCardActive: {
    borderColor: COLORS.gold,
    borderWidth: 1.6,
    backgroundColor: '#fffdf8',
  },
  countryCardInactive: {
    backgroundColor: COLORS.bgAlt,
    borderStyle: 'dashed',
    borderColor: COLORS.line,
    opacity: 0.72,
  },
  countryMediaWrap: {
    width: '100%',
    height: 104,
    position: 'relative',
    backgroundColor: '#141210',
  },
  countryBgImg: { width: '100%', height: '100%' },
  countryFlagWrap: {
    position: 'absolute',
    left: 12,
    bottom: 10,
    width: 34,
    height: 22,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.75)',
  },
  countryFlagImg: { width: '100%', height: '100%' },
  countryCardBody: {
    padding: 13,
    gap: 5,
  },
  countryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countryCodePill: {
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.btn,
  },
  countryCodePillMuted: {
    backgroundColor: 'rgba(24, 22, 19, 0.07)',
  },
  countryCodeText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.gold2,
  },
  countryCodeTextMuted: {
    color: COLORS.ink3,
  },
  countryStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  countryStatusActive: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sageLine,
  },
  countryStatusMuted: {
    backgroundColor: 'rgba(24, 22, 19, 0.05)',
    borderColor: COLORS.line,
  },
  countryStatusText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  countryCardName: {
    fontFamily: FONTS.display,
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 2,
  },
  countryCardHint: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    color: COLORS.ink2,
  },

  citiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  cityCard: {
    width: '48.3%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  cityCardFull: {
    width: '100%',
  },
  cityCardSelected: {
    borderColor: COLORS.gold,
    borderWidth: 1.8,
  },
  cityMediaWrap: {
    width: '100%',
    height: 112,
    position: 'relative',
    backgroundColor: COLORS.bgAlt,
  },
  cityImg: { width: '100%', height: '100%' },
  cityEtaPill: {
    position: 'absolute',
    right: 7,
    bottom: 7,
    backgroundColor: 'rgba(24, 22, 19, 0.78)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.btn,
  },
  cityEtaText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  cityActivePill: {
    position: 'absolute',
    left: 7,
    top: 7,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.btn,
  },
  cityActiveText: {
    fontFamily: FONTS.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  cityBody: { padding: 10, gap: 3 },
  cityName: {
    fontFamily: FONTS.display,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  cityRegionRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cityRegion: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.ink3, flex: 1 },
  cityDistrictCount: { fontFamily: FONTS.body, fontSize: 11, color: COLORS.ink2, marginTop: 2 },

  faqList: { gap: 8 },
  faqCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
  },
  faqCardOpen: {
    borderColor: COLORS.goldLine,
  },
  faqHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQ: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
    lineHeight: 20,
  },
  faqA: {
    marginTop: 9,
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.ink2,
  },

  contactCard: {
    marginTop: 28,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.dash,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 18,
    ...SHADOWS.card,
  },
  contactRows: { marginTop: 14, gap: 10 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    gap: 8,
  },
  contactInfo: { flex: 1 },
  contactLblRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 },
  contactLbl: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    letterSpacing: 1,
    color: COLORS.ink3,
    fontWeight: '700',
  },
  contactVal: { fontFamily: FONTS.body, fontSize: 14, fontWeight: '700', color: COLORS.ink },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  copyChipText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.ink,
  },
  activeDotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sageLine,
  },
  sageDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.sage },
  activeDotText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.sage,
  },
  contactBtnStack: { marginTop: 16, gap: 10 },
  waSolidBtn: {
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: '#15803d',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  waSolidBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#ffffff',
  },
  vipOutlineBtn: {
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
  vipOutlineBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.gold2,
  },

  footer: {
    marginTop: 28,
    borderRadius: RADII.dash,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.36)',
    backgroundColor: '#070b14',
    minHeight: 420,
    position: 'relative',
    ...SHADOWS.darkCard,
  },
  footerBgMedia: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  footerScrim: {
    flex: 1,
    minHeight: 420,
    padding: 20,
    justifyContent: 'space-between',
    gap: 110,
  },
  footerUpper: {
    alignItems: 'center',
    gap: 8,
  },
  footerLower: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  footerWordmark: {
    fontFamily: FONTS.display,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: 6,
    color: '#ffffff',
  },
  footerClaim: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(247, 244, 238, 0.88)',
    textAlign: 'center',
    maxWidth: 320,
  },
  legalLinksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  legalLink: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: '#fde68a',
    textDecorationLine: 'underline',
  },
  footerAddress: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    lineHeight: 16,
    color: 'rgba(226, 232, 240, 0.84)',
    textAlign: 'center',
    marginTop: 2,
  },
  footerCopy: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1.4,
    color: 'rgba(253, 230, 138, 0.82)',
    marginTop: 2,
  },
});
