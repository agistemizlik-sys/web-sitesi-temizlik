import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Image,
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
} from 'react-native';
import {
  X,
  Check,
  ShieldCheck,
  MessageCircle,
  Globe,
  Building2,
  ArrowRight,
  FileText,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { MEDIA } from '../data/media';
import { COMPANY, INSPECTION_ROOMS, buildWhatsAppUrl } from '../data/cities';
import {
  LEGAL_DOCS,
  EXTRA_UI_COPY,
  submitVipInquiry,
  openExternalUrl,
} from '../utils/api';
import BrandMark from './BrandMark';

const LANG_OPTIONS = [
  { code: 'tr', label: 'Türkçe', sub: 'TRY (₺) · İzmir · Gaziantep · Kocaeli' },
  { code: 'en', label: 'English', sub: 'International · TR & PL' },
  { code: 'pl', label: 'Polski', sub: 'PLN (zł) · Warszawa · Kraków' },
  { code: 'de', label: 'Deutsch', sub: 'International · TR & PL' },
];

// 1. Editorial Full-Screen Alabaster Navigation Drawer
export function DrawerModal({
  visible,
  lang,
  dict,
  onClose,
  onNavigate,
  onSelectLang,
  onOpenVip,
  onOpenCert,
}) {
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;

  const links = [
    { num: '01', label: dict.nav.tour, action: () => onNavigate('explore', 'top') },
    { num: '02', label: dict.nav.cities, action: () => onNavigate('explore', 'cities') },
    { num: '03', label: dict.nav.services, action: () => onNavigate('explore', 'services') },
    { num: '04', label: dict.nav.concierge, action: () => onNavigate('track', 'top') },
    { num: '05', label: dict.nav.calc, action: () => onNavigate('calc', 'top') },
    { num: '06', label: dict.nav.packages, action: () => onNavigate('explore', 'packages') },
    { num: '07', label: dict.nav.faq, action: () => onNavigate('explore', 'faq') },
    { num: '08', label: dict.nav.contact, action: () => onNavigate('explore', 'contact') },
  ];

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View style={styles.drawerScreen}>
        <View style={styles.drawerHeader}>
          <View style={styles.brandRow}>
            <BrandMark size={22} />
            <Text style={styles.brandWord}>RELAXAX</Text>
          </View>
          <TouchableOpacity style={styles.closeInkBtn} onPress={onClose} activeOpacity={0.8}>
            <X size={14} color={COLORS.bg} />
            <Text style={styles.closeInkText}>{dict.nav.close}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.drawerBody} showsVerticalScrollIndicator={false}>
          <Text style={styles.monoEyebrow}>{ui.drawerTitle}</Text>
          {links.map((item) => (
            <TouchableOpacity
              key={item.num}
              style={styles.drawerLinkRow}
              onPress={() => {
                onClose();
                item.action();
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.drawerLinkNum}>{item.num}</Text>
              <Text style={styles.drawerLinkTitle}>{item.label}</Text>
              <ArrowRight size={17} color={COLORS.gold} />
            </TouchableOpacity>
          ))}

          <View style={styles.drawerLangRow}>
            {LANG_OPTIONS.map((opt) => {
              const active = opt.code === lang;
              return (
                <TouchableOpacity
                  key={opt.code}
                  style={[styles.drawerLangPill, active && styles.drawerLangPillActive]}
                  onPress={() => onSelectLang(opt.code)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.drawerLangText, active && styles.drawerLangTextActive]}>
                    {opt.code.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.drawerFooterActions}>
            <TouchableOpacity
              style={styles.primaryInkBtn}
              onPress={() => {
                onClose();
                onNavigate('calc', 'top');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryInkBtnText}>{dict.nav.cta}</Text>
            </TouchableOpacity>

            <View style={styles.drawerQuickGrid}>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => {
                  onClose();
                  onOpenCert();
                }}
                activeOpacity={0.8}
              >
                <ShieldCheck size={14} color={COLORS.gold} />
                <Text style={styles.outlineBtnText}>48-PT</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => {
                  onClose();
                  onOpenVip();
                }}
                activeOpacity={0.8}
              >
                <Building2 size={14} color={COLORS.gold} />
                <Text style={styles.outlineBtnText}>VIP</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.waBtn}
              onPress={() => {
                onClose();
                openExternalUrl(
                  buildWhatsAppUrl('Merhaba RELAXAX, canlı destek almak istiyorum.'),
                );
              }}
              activeOpacity={0.85}
            >
              <MessageCircle size={15} color="#ffffff" />
              <Text style={styles.waBtnText}>{dict.contact.liveSupport}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// 2. Language Picker Modal
export function LanguageModal({ visible, lang, onSelect, onClose }) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.sheetCard}>
          <View style={styles.modalHead}>
            <View style={styles.modalTitleRow}>
              <Globe size={17} color={COLORS.gold} />
              <Text style={styles.modalTitle}>Language / Dil</Text>
            </View>
            <TouchableOpacity style={styles.iconCloseBtn} onPress={onClose}>
              <X size={18} color={COLORS.ink} />
            </TouchableOpacity>
          </View>
          {LANG_OPTIONS.map((opt) => {
            const active = opt.code === lang;
            return (
              <TouchableOpacity
                key={opt.code}
                style={[styles.langItem, active && styles.langItemActive]}
                onPress={() => {
                  onSelect(opt.code);
                  onClose();
                }}
                activeOpacity={0.8}
              >
                <View>
                  <Text style={styles.langLabel}>{opt.label}</Text>
                  <Text style={styles.langSub}>{opt.sub}</Text>
                </View>
                <View style={styles.langRight}>
                  <Text style={[styles.langCode, active && { color: COLORS.gold }]}>
                    {opt.code.toUpperCase()}
                  </Text>
                  {active && <Check size={16} color={COLORS.gold} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// 3. 48-Point Digital Hygiene Certificate Modal (Symmetrical 2x2 Room Grid!)
export function CertificateModal({ visible, lang, dict, onClose }) {
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheetCard, { maxHeight: '88%' }]}>
          <View style={styles.modalHead}>
            <View style={styles.certBadgePill}>
              <ShieldCheck size={13} color={COLORS.sage} />
              <Text style={styles.certBadgeText}>{ui.certBadge}</Text>
            </View>
            <TouchableOpacity style={styles.iconCloseBtn} onPress={onClose}>
              <X size={18} color={COLORS.ink} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.certDisplayTitle}>{ui.certTitle}</Text>

            <View style={styles.certMetaGrid}>
              <View style={styles.certMetaBox}>
                <Text style={styles.certMetaLbl}>{ui.certNoLabel}</Text>
                <Text style={styles.certMetaVal}>#HYG-2026-8412</Text>
              </View>
              <View style={styles.certMetaBox}>
                <Text style={styles.certMetaLbl}>{ui.certScoreLabel}</Text>
                <Text style={[styles.certMetaVal, { color: COLORS.sage }]}>%99,8 · 48/48</Text>
              </View>
              <View style={styles.certMetaBox}>
                <Text style={styles.certMetaLbl}>{ui.certTeamLabel}</Text>
                <Text style={styles.certMetaVal}>Zeliha K. & Emine D.</Text>
              </View>
              <View style={styles.certMetaBox}>
                <Text style={styles.certMetaLbl}>{ui.certTechLabel}</Text>
                <Text style={styles.certMetaVal}>{ui.certTechVal}</Text>
              </View>
            </View>

            {/* Symmetrical 2x2 Room Checklist Grid */}
            <View style={styles.certRoomGrid}>
              {INSPECTION_ROOMS.map((room) => {
                const roomCopy = dict.concierge.rooms[room.id];
                return (
                  <View key={room.id} style={styles.certRoomCard}>
                    <View style={styles.certRoomTop}>
                      <Text style={styles.certRoomNum}>{room.index}</Text>
                      <Text style={styles.certRoomPts}>{roomCopy.pointsLabel}</Text>
                    </View>
                    <Text style={styles.certRoomTitle}>{roomCopy.title}</Text>
                    {roomCopy.items.slice(0, 3).map((line, idx) => (
                      <View key={idx} style={styles.certCheckRow}>
                        <Check size={11} color={COLORS.sage} style={{ marginTop: 2 }} />
                        <Text style={styles.certCheckText} numberOfLines={2}>
                          {line}
                        </Text>
                      </View>
                    ))}
                    <View style={styles.certVerifiedTag}>
                      <Text style={styles.certVerifiedText}>✓ {ui.certVerified}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <TouchableOpacity style={[styles.primaryInkBtn, { marginTop: 14 }]} onPress={onClose}>
              <Text style={styles.primaryInkBtnText}>{ui.closeBtn}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// 4. VIP & Corporate Inquiry Modal
export function VipModal({ visible, lang, dict, onClose, onShowToast }) {
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || phone.trim().length < 7) {
      onShowToast?.(dict.booking.validationRequired, 'error');
      return;
    }
    setSending(true);
    await submitVipInquiry({
      type: 'vip_corporate',
      name: name.trim(),
      phone: phone.trim(),
      company: company.trim(),
      message: notes.trim(),
      lang,
      source: 'mobile_app',
    });
    setSending(false);
    setName('');
    setPhone('');
    setCompany('');
    setNotes('');
    onShowToast?.(ui.vipSuccess, 'success');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetCard}>
          <View style={styles.modalHead}>
            <View style={styles.modalTitleRow}>
              <Building2 size={17} color={COLORS.gold} />
              <Text style={styles.modalTitle}>{ui.vipTitle}</Text>
            </View>
            <TouchableOpacity style={styles.iconCloseBtn} onPress={onClose}>
              <X size={18} color={COLORS.ink} />
            </TouchableOpacity>
          </View>
          <Text style={styles.modalLead}>{ui.vipLead}</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.inputLabel}>{dict.booking.nameLabel}</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={dict.booking.namePh}
              placeholderTextColor={COLORS.ink3}
            />

            <Text style={styles.inputLabel}>{dict.booking.phoneLabel}</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder={dict.booking.phonePh}
              placeholderTextColor={COLORS.ink3}
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>{dict.booking.companyNameLabel}</Text>
            <TextInput
              style={styles.input}
              value={company}
              onChangeText={setCompany}
              placeholder="RELAXAX Residence / Plaza"
              placeholderTextColor={COLORS.ink3}
            />

            <Text style={styles.inputLabel}>{dict.booking.notesLabel}</Text>
            <TextInput
              style={[styles.input, { height: 76, textAlignVertical: 'top', paddingTop: 10 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder={dict.booking.notesPh}
              placeholderTextColor={COLORS.ink3}
              multiline
            />

            <TouchableOpacity
              style={[styles.primaryInkBtn, { marginTop: 14, opacity: sending ? 0.65 : 1 }]}
              onPress={handleSubmit}
              disabled={sending}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryInkBtnText}>
                {sending ? dict.booking.submittingBtn : ui.vipBtn}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// 5. 4-Tab Legal Modal
export function LegalModal({ visible, lang, initialTab = 'terms', onClose }) {
  const doc = LEGAL_DOCS[lang] || LEGAL_DOCS.tr;
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;
  const [activeTab, setActiveTab] = useState(initialTab);

  React.useEffect(() => {
    if (visible && initialTab) setActiveTab(initialTab);
  }, [visible, initialTab]);

  const current = doc.tabs.find((t) => t.id === activeTab) || doc.tabs[0];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetCard}>
          <View style={styles.modalHead}>
            <View style={styles.modalTitleRow}>
              <FileText size={17} color={COLORS.gold} />
              <Text style={styles.modalTitle}>{doc.title}</Text>
            </View>
            <TouchableOpacity style={styles.iconCloseBtn} onPress={onClose}>
              <X size={18} color={COLORS.ink} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.legalTabsRow}
          >
            {doc.tabs.map((tab) => {
              const isAct = tab.id === current.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.legalTabPill, isAct && styles.legalTabPillActive]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text style={[styles.legalTabText, isAct && styles.legalTabTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.legalBodyBox}>
            <Text style={styles.legalHeading}>{current.label}</Text>
            <Text style={styles.legalParagraph}>{current.body}</Text>
            <Text style={styles.legalMeta}>
              {COMPANY.brand} · {COMPANY.email} · {COMPANY.phoneDisplay}
            </Text>
          </View>

          <TouchableOpacity style={[styles.primaryInkBtn, { marginTop: 14 }]} onPress={onClose}>
            <Text style={styles.primaryInkBtnText}>{ui.closeBtn}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// 6. Dismissible Entry Promo Ad Video Overlay (9:16 Commercial Pop-up)
const INTRO_SOUND_COPY = {
  tr: { unmute: 'SESİ AÇ', mute: 'SESİ KAPAT', skip: 'SİTEYE GEÇ' },
  en: { unmute: 'UNMUTE', mute: 'MUTE', skip: 'ENTER SITE' },
  pl: { unmute: 'WŁĄCZ DŹWIĘK', mute: 'WYCISZ', skip: 'POMIŃ' },
  de: { unmute: 'TON AN', mute: 'TON AUS', skip: 'ÜBERSPRINGEN' },
};

function formatIntroCountdown(remainingSec) {
  const secs = Math.max(0, Math.ceil(remainingSec));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function IntroVideoModal({ visible, lang = 'tr', onClose }) {
  const [muted, setMuted] = useState(true);
  const [needsTapPlay, setNeedsTapPlay] = useState(false);
  const [timerLabel, setTimerLabel] = useState('0:17');
  const [progressPct, setProgressPct] = useState(0);
  const videoRef = useRef(null);
  const soundCopy = INTRO_SOUND_COPY[lang] || INTRO_SOUND_COPY.tr;

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return undefined;
    const v = videoRef.current;
    if (!v) return undefined;

    let rafId = 0;
    let active = true;

    const ensurePlay = () => {
      if (!active || !v) return;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      if (v.muted) v.setAttribute('muted', '');
      const p = v.play?.();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (active) setNeedsTapPlay(false);
        }).catch(() => {
          v.muted = true;
          v.setAttribute('muted', '');
          if (active) setMuted(true);
          const retry = v.play?.();
          if (retry && typeof retry.then === 'function') {
            retry
              .then(() => {
                if (active) setNeedsTapPlay(false);
              })
              .catch(() => {
                if (active) setNeedsTapPlay(true);
              });
          }
        });
      }
    };

    const tick = () => {
      if (!active || !v) return;
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 17.125;
      const cur = v.currentTime || 0;
      setProgressPct(Math.min(100, Math.max(0, (cur / dur) * 100)));
      setTimerLabel(formatIntroCountdown(Math.max(0, dur - cur)));
      rafId = window.requestAnimationFrame(tick);
    };

    const onPlaying = () => {
      if (active) setNeedsTapPlay(false);
    };

    v.muted = true;
    v.defaultMuted = true;
    v.addEventListener('playing', onPlaying);
    v.addEventListener('loadedmetadata', ensurePlay);
    v.addEventListener('canplay', ensurePlay);
    ensurePlay();
    if (v.readyState === 0) v.load?.();
    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      v.removeEventListener('playing', onPlaying);
      v.removeEventListener('loadedmetadata', ensurePlay);
      v.removeEventListener('canplay', ensurePlay);
    };
  }, [visible]);

  const handleClose = () => {
    if (videoRef.current && typeof videoRef.current.pause === 'function') {
      try {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      } catch {
        // Safe ignore
      }
    }
    onClose?.();
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
        if (!next) {
          videoRef.current.removeAttribute?.('muted');
        } else {
          videoRef.current.setAttribute?.('muted', '');
        }
        videoRef.current.play?.().catch?.(() => {});
      }
      setNeedsTapPlay(false);
      return next;
    });
  };

  const handleFallbackPlay = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.removeAttribute?.('muted');
    setMuted(false);
    v.play?.().catch?.(() => {
      v.muted = true;
      setMuted(true);
      v.play?.().catch?.(() => {});
    });
    setNeedsTapPlay(false);
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={handleClose}>
      <View style={styles.introBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={handleClose}
          accessibilityLabel="Close intro video"
        />
        <View style={styles.introFrame}>
          <Image
            source={MEDIA.introPoster}
            style={styles.introMedia}
            resizeMode="cover"
          />
          {Platform.OS === 'web'
            ? React.createElement('video', {
                ref: videoRef,
                src:
                  typeof MEDIA.introVideo === 'string'
                    ? MEDIA.introVideo
                    : MEDIA.introVideo?.uri || MEDIA.introVideo?.default || '',
                poster:
                  typeof MEDIA.introPoster === 'string'
                    ? MEDIA.introPoster
                    : MEDIA.introPoster?.uri || MEDIA.introPoster?.default || '',
                autoPlay: true,
                muted,
                loop: true,
                playsInline: true,
                preload: 'auto',
                onClick: toggleMute,
                style: {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  cursor: 'pointer',
                },
              })
            : null}

          <View style={styles.introTopBar}>
            <View style={styles.introBrandPill}>
              <View style={styles.introLiveDot} />
              <Text style={styles.introBrandText}>RELAXAX</Text>
              <Text style={styles.introTimerText}>{timerLabel}</Text>
            </View>
            <TouchableOpacity
              style={styles.introCloseBtn}
              onPress={handleClose}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
            >
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {Platform.OS === 'web' && needsTapPlay && (
            <TouchableOpacity
              style={styles.introPlayFallback}
              onPress={handleFallbackPlay}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Videoyu Oynat"
            >
              <Text style={styles.introPlayFallbackIcon}>▶</Text>
            </TouchableOpacity>
          )}

          {Platform.OS === 'web' && (
            <View style={styles.introBottomBar}>
              <TouchableOpacity
                style={[styles.introMuteBtn, muted && styles.introMuteBtnMuted]}
                onPress={toggleMute}
                activeOpacity={0.85}
              >
                {muted ? (
                  <VolumeX size={14} color="#fde68a" />
                ) : (
                  <Volume2 size={14} color="#fde68a" />
                )}
                <Text style={styles.introMuteText}>
                  {muted ? soundCopy.unmute : soundCopy.mute}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.introSkipBtn}
                onPress={handleClose}
                activeOpacity={0.85}
              >
                <Text style={styles.introSkipText}>{soundCopy.skip} ›</Text>
              </TouchableOpacity>
            </View>
          )}

          {Platform.OS === 'web' && (
            <View style={styles.introProgressTrack} pointerEvents="none">
              <View style={[styles.introProgressFill, { width: `${progressPct.toFixed(2)}%` }]} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  drawerScreen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  drawerHeader: {
    height: 62,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandWord: {
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2.4,
    color: COLORS.ink,
  },
  closeInkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.ink,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: RADII.btn,
  },
  closeInkText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.bg,
  },
  drawerBody: {
    padding: 20,
    paddingBottom: 38,
  },
  monoEyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    letterSpacing: 2.2,
    color: COLORS.gold,
    marginBottom: 12,
  },
  drawerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    gap: 14,
  },
  drawerLinkNum: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.gold,
    width: 24,
  },
  drawerLinkTitle: {
    flex: 1,
    fontFamily: FONTS.display,
    fontSize: 23,
    color: COLORS.ink,
  },
  drawerLangRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 22,
  },
  drawerLangPill: {
    flex: 1,
    height: 38,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLangPillActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  drawerLangText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  drawerLangTextActive: { color: COLORS.bg },
  drawerFooterActions: {
    marginTop: 18,
    gap: 10,
  },
  drawerQuickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 22, 19, 0.56)',
    justifyContent: 'flex-end',
    padding: 12,
  },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.dash,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOWS.card,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modalTitle: {
    fontFamily: FONTS.display,
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.ink,
  },
  modalLead: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.ink2,
    marginBottom: 12,
  },
  iconCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.bgAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.bg,
    marginBottom: 8,
  },
  langItemActive: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldSoft,
  },
  langLabel: { fontFamily: FONTS.body, fontSize: 15, fontWeight: '700', color: COLORS.ink },
  langSub: { fontFamily: FONTS.mono, fontSize: 10.5, color: COLORS.ink3, marginTop: 2 },
  langRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  langCode: { fontFamily: FONTS.mono, fontSize: 12, fontWeight: '700', color: COLORS.ink2 },

  certBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sageLine,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 1,
  },
  certBadgeText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.sage,
    letterSpacing: 0.7,
  },
  certDisplayTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 12,
  },
  certMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  certMetaBox: {
    width: '48.5%',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADII.tile,
    padding: 10,
  },
  certMetaLbl: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    letterSpacing: 1,
    color: COLORS.ink3,
  },
  certMetaVal: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 4,
  },
  certRoomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  certRoomCard: {
    width: '48.5%',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADII.tile,
    padding: 10,
  },
  certRoomTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  certRoomNum: { fontFamily: FONTS.mono, fontSize: 10, color: COLORS.gold, fontWeight: '700' },
  certRoomPts: { fontFamily: FONTS.mono, fontSize: 9, color: COLORS.sage, fontWeight: '700' },
  certRoomTitle: {
    fontFamily: FONTS.display,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 6,
  },
  certCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginBottom: 4,
  },
  certCheckText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.ink2,
  },
  certVerifiedTag: {
    marginTop: 6,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  certVerifiedText: {
    fontFamily: FONTS.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.sage,
  },

  inputLabel: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1.1,
    color: COLORS.ink3,
    marginBottom: 5,
    marginTop: 9,
    textTransform: 'uppercase',
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.line2,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontFamily: FONTS.body,
    fontSize: 14,
    color: COLORS.ink,
  },
  primaryInkBtn: {
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryInkBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.bg,
  },
  outlineBtn: {
    flex: 1,
    height: 42,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.ink,
  },

  legalTabsRow: { gap: 8, paddingBottom: 12 },
  legalTabPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.bgAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  legalTabPillActive: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  legalTabText: { fontFamily: FONTS.mono, fontSize: 11, color: COLORS.ink2 },
  legalTabTextActive: { color: COLORS.bg, fontWeight: '700' },
  legalBodyBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.tile,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
  },
  legalHeading: {
    fontFamily: FONTS.display,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 8,
  },
  legalParagraph: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.ink2,
  },
  legalMeta: {
    marginTop: 12,
    fontFamily: FONTS.mono,
    fontSize: 10,
    color: COLORS.ink3,
  },
  waBtn: {
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: '#15803d',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  waBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#ffffff',
  },

  introBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  introFrame: {
    width: '90%',
    maxWidth: 380,
    maxHeight: '84%',
    aspectRatio: 9 / 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#070b14',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.58)',
    position: 'relative',
    ...SHADOWS.darkCard,
  },
  introMedia: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  introTopBar: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  introBrandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(7, 11, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.48)',
  },
  introLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fbbf24',
  },
  introBrandText: {
    fontFamily: FONTS.display,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#fde68a',
  },
  introTimerText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.88)',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.24)',
    paddingLeft: 7,
  },
  introCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(7, 11, 20, 0.88)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introPlayFallback: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 72,
    height: 72,
    marginLeft: -36,
    marginTop: -36,
    borderRadius: 36,
    backgroundColor: 'rgba(7, 11, 20, 0.84)',
    borderWidth: 2,
    borderColor: 'rgba(251, 191, 36, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  introPlayFallbackIcon: {
    fontSize: 26,
    color: '#fde68a',
    marginLeft: 4,
  },
  introBottomBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  introMuteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(7, 11, 20, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
  },
  introMuteBtnMuted: {
    borderColor: 'rgba(251, 191, 36, 0.85)',
  },
  introMuteText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#ffffff',
  },
  introSkipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(7, 11, 20, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
  },
  introSkipText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: 'rgba(255, 255, 255, 0.94)',
  },
  introProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    zIndex: 5,
  },
  introProgressFill: {
    height: '100%',
    backgroundColor: '#fbbf24',
  },
});
