import React, { useState } from 'react';
import {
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
  Sparkles,
  MessageCircle,
  Globe,
  Building2,
  ArrowRight,
  FileText,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { COMPANY, INSPECTION_ROOMS, buildWhatsAppUrl } from '../data/cities';
import {
  LEGAL_DOCS,
  EXTRA_UI_COPY,
  VOICE_RESPONSES,
  submitVipInquiry,
  openExternalUrl,
} from '../utils/api';
import BrandMark from './BrandMark';

const LANG_OPTIONS = [
  { code: 'tr', label: 'Türkçe', sub: 'TRY (₺) · 9 Şehir' },
  { code: 'en', label: 'English', sub: 'International · TR & PL' },
  { code: 'pl', label: 'Polski', sub: 'PLN (zł) · Warszawa' },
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
    { num: '02', label: dict.nav.services, action: () => onNavigate('explore', 'services') },
    { num: '03', label: dict.nav.concierge, action: () => onNavigate('track', 'top') },
    { num: '04', label: dict.nav.calc, action: () => onNavigate('calc', 'top') },
    { num: '05', label: dict.nav.packages, action: () => onNavigate('explore', 'packages') },
    { num: '06', label: dict.nav.cities, action: () => onNavigate('explore', 'cities') },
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

// 6. Quick Help / Assistant Sheet
export function AssistantModal({ visible, lang, dict, onClose, onApplyPromo }) {
  const replies = VOICE_RESPONSES[lang] || VOICE_RESPONSES.tr;
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;
  const [message, setMessage] = useState(replies.welcome);

  React.useEffect(() => {
    setMessage((VOICE_RESPONSES[lang] || VOICE_RESPONSES.tr).welcome);
  }, [lang, visible]);

  const topics = [
    { id: 'prices', label: dict.contact.voiceChipPrices },
    { id: 'promo', label: dict.contact.voiceChipPromo },
    { id: 'cities', label: dict.contact.voiceChipCities },
    { id: 'payment', label: dict.contact.voiceChipPayment },
  ];

  const handleTopic = (id) => {
    setMessage(replies[id] || replies.welcome);
    if (id === 'promo') {
      const code = lang === 'pl' ? 'WARSZAWA15' : 'RELAX10';
      onApplyPromo?.(code);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.sheetCard}>
          <View style={styles.modalHead}>
            <View style={styles.modalTitleRow}>
              <Sparkles size={16} color={COLORS.gold} />
              <Text style={styles.modalTitle}>{dict.contact.voiceTitle.replace('🎙️ ', '')}</Text>
            </View>
            <TouchableOpacity style={styles.iconCloseBtn} onPress={onClose}>
              <X size={18} color={COLORS.ink} />
            </TouchableOpacity>
          </View>

          <View style={styles.assistantBubble}>
            <Text style={styles.assistantBubbleText}>{message}</Text>
          </View>

          <View style={styles.chipsWrap}>
            {topics.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={styles.topicChip}
                onPress={() => handleTopic(t.id)}
                activeOpacity={0.78}
              >
                <Text style={styles.topicChipText}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.waBtn}
            onPress={() =>
              openExternalUrl(
                buildWhatsAppUrl(`Merhaba RELAXAX, mobil uygulamadan bilgi almak istiyorum.`),
              )
            }
            activeOpacity={0.85}
          >
            <MessageCircle size={16} color="#ffffff" />
            <Text style={styles.waBtnText}>{ui.waChatBtn}</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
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

  assistantBubble: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    borderRadius: RADII.tile,
    padding: 14,
    marginBottom: 12,
  },
  assistantBubbleText: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.ink,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  topicChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
  },
  topicChipText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.gold2,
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
});
