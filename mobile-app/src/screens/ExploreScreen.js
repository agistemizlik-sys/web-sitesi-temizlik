import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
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
import { SERVICES, formatMoney } from '../data/pricing';
import { COUNTRIES, CITIES, COMPANY, formatCityEta, buildWhatsAppUrl } from '../data/cities';
import { copyToClipboard, openExternalUrl } from '../utils/api';

export default function ExploreScreen({
  lang,
  dict,
  activeCityId,
  currency,
  scrollTarget,
  onClearScrollTarget,
  onSelectService,
  onSelectPackage,
  onSelectCountry,
  onSelectCity,
  onGoCalculator,
  onOpenVip,
  onOpenLegal,
  onShowToast,
}) {
  const scrollRef = useRef(null);
  const heroVideoRef = useRef(null);
  const sectionY = useRef({});
  const [heroScrollPct, setHeroScrollPct] = useState(0);
  const [countryTab, setCountryTab] = useState(lang === 'pl' ? 'PL' : 'TR');
  const [openFaq, setOpenFaq] = useState(0);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    setCountryTab(lang === 'pl' ? 'PL' : 'TR');
  }, [lang]);

  useEffect(() => {
    if (!scrollTarget) return;
    if (scrollTarget === 'top') {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else if (sectionY.current[scrollTarget] !== undefined) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, sectionY.current[scrollTarget] - 12),
        animated: true,
      });
    }
    onClearScrollTarget?.();
  }, [scrollTarget, onClearScrollTarget]);

  const handleScroll = (e) => {
    const y = e?.nativeEvent?.contentOffset?.y || 0;
    const p = Math.max(0, Math.min(1, y / 340));
    const rounded = Math.round(p * 100);
    if (rounded !== heroScrollPct) setHeroScrollPct(rounded);
    const vid = heroVideoRef.current;
    if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
      const target = Math.min(Math.max(0, p * vid.duration), Math.max(0, vid.duration - 0.03));
      if (Math.abs((vid.currentTime || 0) - target) > 0.015) {
        try {
          vid.currentTime = target;
        } catch {
          // Safe ignore
        }
      }
    }
  };

  const handleCopy = async (key, text) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    onShowToast?.(`${text} — ${dict.booking.copiedToast}`, 'success');
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const filteredCities = CITIES.filter((c) => c.country === countryTab);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={16}
    >
      {/* 1. SCROLL-LINKED ARCHITECTURAL HERO VIDEO + MONUMENTAL RELAXAX WORDMARK */}
      <View style={styles.heroCard}>
        <View style={styles.heroImageWrap}>
          <Image
            source={MEDIA.heroScrollPoster}
            style={styles.heroImage}
            resizeMode="cover"
          />
          {Platform.OS === 'web'
            ? React.createElement('video', {
                ref: heroVideoRef,
                src:
                  typeof MEDIA.heroScrollVideo === 'string'
                    ? MEDIA.heroScrollVideo
                    : MEDIA.heroScrollVideo?.uri || MEDIA.heroScrollVideo?.default || '',
                poster:
                  typeof MEDIA.heroScrollPoster === 'string'
                    ? MEDIA.heroScrollPoster
                    : MEDIA.heroScrollPoster?.uri || MEDIA.heroScrollPoster?.default || '',
                muted: true,
                playsInline: true,
                preload: 'auto',
                style: {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  pointerEvents: 'none',
                },
              })
            : null}

          <LinearGradient
            colors={[
              'rgba(12, 10, 9, 0.56)',
              'rgba(12, 10, 9, 0.24)',
              'rgba(12, 10, 9, 0.34)',
              'rgba(12, 10, 9, 0.80)',
            ]}
            locations={[0, 0.35, 0.68, 1]}
            style={styles.heroOverlay}
          >
            <View style={styles.heroTopBar}>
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

            <View style={styles.heroCenterBrand}>
              <Text style={styles.heroWordmark}>RELAXAX</Text>
              <Text style={styles.heroSubtitle}>
                {dict.hero.stops.foyer.title}{' '}
                <Text style={styles.heroTitleEm}>{dict.hero.stops.foyer.titleEm}</Text>
              </Text>
            </View>

            <View style={styles.heroScrollFooter}>
              <View style={styles.heroScrollTrack}>
                <View
                  style={[
                    styles.heroScrollFill,
                    { width: `${Math.max(6, heroScrollPct)}%` },
                  ]}
                />
              </View>
              <Text style={styles.heroScrollCue}>
                {dict.hero.scrollCue || dict.hero.hint}
              </Text>
            </View>
          </LinearGradient>
        </View>

        <View style={styles.heroControlsPanel}>
          <View style={styles.heroCtaRow}>
            <TouchableOpacity
              style={styles.primaryInkBtn}
              onPress={onGoCalculator}
              activeOpacity={0.86}
            >
              <Text style={styles.primaryInkBtnText}>{dict.hero.ctaPrimary}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryLineBtn}
              onPress={() => {
                const y = sectionY.current.services ?? 520;
                scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
              }}
              activeOpacity={0.82}
            >
              <Text style={styles.secondaryLineBtnText}>{dict.hero.ctaSecondary}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 2. MANIFESTO STRIP */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionEyebrow}>{dict.manifesto.eyebrow}</Text>
        <View style={styles.manifestoStack}>
          {dict.manifesto.items.map((item) => (
            <View key={item.num} style={styles.manifestoCard}>
              <Text style={styles.manifestoNum}>{item.num}</Text>
              <View style={styles.manifestoTextCol}>
                <Text style={styles.manifestoTitle}>{item.title}</Text>
                <Text style={styles.mutedBody}>{item.desc}</Text>
              </View>
            </View>
          ))}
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
          <Text style={styles.sectionNum}>{dict.cities.num}</Text>
          <Text style={styles.sectionTitle}>
            {dict.cities.title} <Text style={styles.sectionTitleEm}>{dict.cities.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.cities.lead}</Text>
        </View>

        {/* 3 Country Selector Cards */}
        <View style={styles.countryCardsStack}>
          {COUNTRIES.map((country) => {
            const isSelected = country.active && country.id === countryTab;
            const cName = country.name[lang] || country.name.tr;
            const cHint = country.citiesHint[lang] || country.citiesHint.tr;
            const cStatus = country.status[lang] || country.status.tr;

            return (
              <TouchableOpacity
                key={country.id}
                disabled={!country.active}
                style={[
                  styles.countryCard,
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
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Cities Grid for Selected Country */}
        <View style={styles.citiesGrid}>
          {filteredCities.map((city, idx) => {
            const isSelected = city.id === activeCityId;
            const cityName = city.name[lang] || city.name.tr;
            const cityRegion = city.region[lang] || city.region.tr;
            const imgSrc = MEDIA[`city_${city.id}`] || MEDIA.city_Izmir;
            const isFullSpan = filteredCities.length === 3 && idx === 0;

            return (
              <TouchableOpacity
                key={city.id}
                style={[
                  styles.cityCard,
                  isFullSpan && styles.cityCardFull,
                  isSelected && styles.cityCardSelected,
                ]}
                onPress={() => onSelectCity(city.id)}
                activeOpacity={0.86}
              >
                <View style={[styles.cityMediaWrap, isFullSpan && { height: 148 }]}>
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
          <Text style={styles.sectionNum}>{dict.services.num}</Text>
          <Text style={styles.sectionTitle}>
            {dict.services.title} <Text style={styles.sectionTitleEm}>{dict.services.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.services.lead}</Text>
        </View>

        <View style={styles.servicesList}>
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
              <View key={svc.id} style={styles.svcCard}>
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

      {/* 4. 04 PACKAGES */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.packages = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>{dict.packages.num}</Text>
          <Text style={styles.sectionTitle}>
            {dict.packages.title} <Text style={styles.sectionTitleEm}>{dict.packages.titleEm}</Text>
          </Text>
          <Text style={styles.sectionLead}>{dict.packages.lead}</Text>
        </View>

        <View style={styles.packagesStack}>
          {dict.packages.items.map((pkg) => {
            const isRec = Boolean(pkg.recommended);
            return (
              <View key={pkg.name} style={[styles.pkgCard, isRec && styles.pkgCardRec]}>
                <View style={styles.pkgTopRow}>
                  <Text style={styles.pkgIndex}>{pkg.index}</Text>
                  <View style={styles.pkgBadges}>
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
                  style={isRec ? styles.primaryInkBtn : styles.secondaryLineBtn}
                  onPress={() => onSelectPackage(pkg.freq)}
                  activeOpacity={0.85}
                >
                  <Text style={isRec ? styles.primaryInkBtnText : styles.secondaryLineBtnText}>
                    {pkg.cta}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>

      {/* 6. 06 FAQ ACCORDION */}
      <View
        style={styles.sectionBlock}
        onLayout={(e) => {
          sectionY.current.faq = e.nativeEvent.layout.y;
        }}
      >
        <View style={styles.sectionHead}>
          <Text style={styles.sectionNum}>{dict.faq.num}</Text>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 112 },

  heroCard: {
    borderRadius: RADII.dash,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  heroImageWrap: {
    width: '100%',
    height: 410,
    position: 'relative',
    backgroundColor: '#0d0c0b',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    padding: 15,
  },
  heroTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  frostedBadge: {
    flexShrink: 1,
    backgroundColor: 'rgba(12, 10, 9, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.btn,
  },
  frostedBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#f7f4ee',
  },
  frostedStep: {
    backgroundColor: 'rgba(24, 22, 19, 0.72)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  frostedStepText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#fef3c7',
    letterSpacing: 0.7,
  },
  heroCenterBrand: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroWordmark: {
    fontFamily: FONTS.display,
    fontSize: 44,
    lineHeight: 48,
    fontWeight: '700',
    letterSpacing: 7,
    color: '#ffffff',
    textAlign: 'center',
  },
  heroSubtitle: {
    fontFamily: FONTS.display,
    fontSize: 17,
    lineHeight: 22,
    color: 'rgba(247, 244, 238, 0.94)',
    textAlign: 'center',
  },
  heroTitleEm: {
    fontStyle: 'italic',
    color: '#fde68a',
  },
  heroScrollFooter: {
    alignItems: 'center',
    gap: 7,
  },
  heroScrollTrack: {
    width: '62%',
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
    fontSize: 9,
    letterSpacing: 1.2,
    color: 'rgba(247, 244, 238, 0.85)',
    textAlign: 'center',
  },

  heroControlsPanel: {
    padding: 14,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  heroCtaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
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

  manifestoStack: { gap: 10 },
  manifestoCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADII.tile,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    ...SHADOWS.soft,
  },
  manifestoNum: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.gold,
    paddingTop: 3,
  },
  manifestoTextCol: { flex: 1, gap: 4 },
  manifestoTitle: {
    fontFamily: FONTS.display,
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.ink,
  },
  manifestoFoot: {
    marginTop: 10,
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
  svcBody: { padding: 14, gap: 8 },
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
    marginTop: 4,
    height: 40,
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

  packagesStack: { gap: 12 },
  pkgCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    gap: 10,
    ...SHADOWS.soft,
  },
  pkgCardRec: {
    borderColor: COLORS.gold,
    borderWidth: 1.6,
    backgroundColor: '#fffdf9',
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
    paddingVertical: 3,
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
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sageLine,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
  pkgFeatures: { gap: 7, marginVertical: 4 },
  pkgFeatureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pkgFeatureText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.ink,
  },

  countryCardsStack: {
    gap: 9,
    marginBottom: 14,
  },
  countryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line2,
    padding: 13,
    gap: 5,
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
    opacity: 0.62,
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
