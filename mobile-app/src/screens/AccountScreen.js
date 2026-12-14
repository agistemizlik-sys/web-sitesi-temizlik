import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  User,
  LogOut,
  MapPin,
  Plus,
  Trash2,
  Building2,
  FileText,
  ShieldCheck,
  Globe,
} from 'lucide-react-native';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme';
import { EXTRA_UI_COPY, authenticateUser } from '../utils/api';

export default function AccountScreen({
  lang,
  dict,
  user,
  recentOrders,
  savedAddresses,
  onLoginSuccess,
  onLogout,
  onAddAddress,
  onRemoveAddress,
  onSelectAddress,
  onTrackOrder,
  onOpenLang,
  onOpenVip,
  onOpenCert,
  onOpenLegal,
  onShowToast,
}) {
  const ui = EXTRA_UI_COPY[lang] || EXTRA_UI_COPY.tr;
  const [authTab, setAuthTab] = useState(user ? 'profile' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (mode) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || password.length < 4) {
      onShowToast?.(dict.booking.validationRequired, 'error');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      onShowToast?.(dict.booking.validationRequired, 'error');
      return;
    }

    setLoading(true);
    const res = await authenticateUser(mode, {
      email: cleanEmail,
      password,
      name: name.trim(),
      phone: phone.trim(),
    });
    setLoading(false);

    if (res.ok || res.offline) {
      const safeUser = {
        name:
          (res.user?.name || name || cleanEmail.split('@')[0] || ui.memberDefault).trim(),
        email: cleanEmail,
        phone: (res.user?.phone || phone || '').trim(),
        token: res.token || '',
      };
      onLoginSuccess?.(safeUser);
      setPassword('');
      setAuthTab('profile');
      onShowToast?.(res.ok ? ui.loginSuccess : ui.offlineLoginOk, 'success');
    } else {
      onShowToast?.(res.error || dict.booking.validationRequired, 'error');
    }
  };

  const handleSaveAddr = () => {
    if (!newAddress.trim()) return;
    onAddAddress?.(newAddress.trim());
    setNewAddress('');
    onShowToast?.(ui.addressAdded, 'success');
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>RELAXAX</Text>
        <Text style={styles.title}>{dict.auth.title}</Text>
      </View>

      {/* SIGNED IN PROFILE OR LOGIN/REGISTER */}
      {user ? (
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <User size={22} color={COLORS.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{user.name || ui.memberDefault}</Text>
              <Text style={styles.profileEmail}>{user.email}</Text>
            </View>
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => {
                onLogout?.();
                setAuthTab('login');
                onShowToast?.(ui.logoutSuccess, 'info');
              }}
            >
              <LogOut size={14} color={COLORS.ember} />
              <Text style={styles.logoutText}>{dict.auth.logoutBtn}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabPill, authTab === 'login' && styles.tabPillActive]}
              onPress={() => setAuthTab('login')}
            >
              <Text style={[styles.tabText, authTab === 'login' && styles.tabTextActive]}>
                {dict.auth.tabLogin}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabPill, authTab === 'register' && styles.tabPillActive]}
              onPress={() => setAuthTab('register')}
            >
              <Text style={[styles.tabText, authTab === 'register' && styles.tabTextActive]}>
                {dict.auth.tabRegister}
              </Text>
            </TouchableOpacity>
          </View>

          {authTab === 'register' && (
            <>
              <Text style={styles.lbl}>{dict.auth.name}</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder={dict.booking.namePh}
                placeholderTextColor={COLORS.ink3}
              />
              <Text style={styles.lbl}>{dict.auth.phone}</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder={dict.booking.phonePh}
                placeholderTextColor={COLORS.ink3}
                keyboardType="phone-pad"
              />
            </>
          )}

          <Text style={styles.lbl}>{dict.auth.email}</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder={dict.booking.emailPh}
            placeholderTextColor={COLORS.ink3}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.lbl}>{dict.auth.password}</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={COLORS.ink3}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.inkBtn, loading && { opacity: 0.65 }]}
            onPress={() => handleAuth(authTab)}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.inkBtnText}>
              {authTab === 'login' ? dict.auth.loginBtn : dict.auth.registerBtn}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* RECENT BOOKINGS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{dict.auth.ordersTitle}</Text>
        {!recentOrders || recentOrders.length === 0 ? (
          <Text style={styles.mutedText}>{dict.auth.noOrders}</Text>
        ) : (
          <View style={styles.listStack}>
            {recentOrders.slice(0, 8).map((o) => (
              <View key={o.orderCode} style={styles.rowItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.codeMono}>{o.orderCode}</Text>
                  <Text style={styles.rowSub}>
                    {o.service} · {o.date} {o.time || ''}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.miniActionBtn}
                  onPress={() => onTrackOrder?.(o.orderCode)}
                >
                  <Text style={styles.miniActionText}>{ui.trackShort}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* SAVED ADDRESSES */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{dict.auth.addressesTitle}</Text>
        <View style={styles.addrAddRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={newAddress}
            onChangeText={setNewAddress}
            placeholder={dict.auth.addAddressPlaceholder}
            placeholderTextColor={COLORS.ink3}
          />
          <TouchableOpacity style={styles.addrAddBtn} onPress={handleSaveAddr}>
            <Plus size={15} color={COLORS.bg} />
            <Text style={styles.addrAddText}>{dict.auth.addAddressBtn}</Text>
          </TouchableOpacity>
        </View>

        {!savedAddresses || savedAddresses.length === 0 ? (
          <Text style={[styles.mutedText, { marginTop: 8 }]}>{ui.noSavedAddresses}</Text>
        ) : (
          <View style={[styles.listStack, { marginTop: 10 }]}>
            {savedAddresses.map((addr, idx) => (
              <View key={`${addr}-${idx}`} style={styles.rowItem}>
                <MapPin size={14} color={COLORS.gold} />
                <Text style={styles.addrText} numberOfLines={2}>
                  {addr}
                </Text>
                <TouchableOpacity
                  style={styles.miniActionBtn}
                  onPress={() => {
                    onSelectAddress?.(addr);
                    onShowToast?.(ui.addressSelected, 'success');
                  }}
                >
                  <Text style={styles.miniActionText}>{ui.selectShort}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => onRemoveAddress?.(idx)}
                >
                  <Trash2 size={14} color={COLORS.ember} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* QUICK PREFERENCES & TOOLS */}
      <View style={styles.card}>
        <TouchableOpacity style={styles.menuRow} onPress={onOpenLang}>
          <Globe size={16} color={COLORS.gold} />
          <Text style={styles.menuRowText}>
            Language / Dil ({String(lang).toUpperCase()})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuRow} onPress={onOpenCert}>
          <ShieldCheck size={16} color={COLORS.gold} />
          <Text style={styles.menuRowText}>{dict.concierge.certBtn}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuRow} onPress={onOpenVip}>
          <Building2 size={16} color={COLORS.gold} />
          <Text style={styles.menuRowText}>{dict.contact.vipBtn}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.menuRow, { borderBottomWidth: 0 }]} onPress={() => onOpenLegal('kvkk')}>
          <FileText size={16} color={COLORS.gold} />
          <Text style={styles.menuRowText}>{dict.footer.legalKvkk}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 112, gap: 14 },

  headerBlock: { gap: 3 },
  eyebrow: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 2,
    color: COLORS.gold,
  },
  title: { fontFamily: FONTS.display, fontSize: 27, fontWeight: '700', color: COLORS.ink },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.dash,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 15,
    ...SHADOWS.soft,
  },
  cardTitle: {
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 10,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '700', color: COLORS.ink },
  profileEmail: { fontFamily: FONTS.mono, fontSize: 11, color: COLORS.ink3, marginTop: 2 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: 'rgba(194, 65, 29, 0.35)',
    backgroundColor: 'rgba(194, 65, 29, 0.08)',
  },
  logoutText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.ember },

  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgAlt,
    borderRadius: RADII.tile,
    padding: 4,
    marginBottom: 8,
  },
  tabPill: { flex: 1, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tabPillActive: { backgroundColor: COLORS.ink },
  tabText: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', color: COLORS.ink2 },
  tabTextActive: { color: COLORS.bg },

  lbl: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: COLORS.ink3,
    marginTop: 10,
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  input: {
    height: 44,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontFamily: FONTS.body,
    fontSize: 14,
    color: COLORS.ink,
  },
  inkBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inkBtnText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.bg,
  },

  mutedText: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.ink2 },
  listStack: { gap: 8 },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: RADII.tile,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  codeMono: { fontFamily: FONTS.mono, fontSize: 13, fontWeight: '700', color: COLORS.gold2 },
  rowSub: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.ink2, marginTop: 2 },
  addrText: { flex: 1, fontFamily: FONTS.body, fontSize: 13, color: COLORS.ink },
  miniActionBtn: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: RADII.btn,
    borderWidth: 1,
    borderColor: COLORS.goldLine,
    backgroundColor: COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniActionText: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', color: COLORS.gold2 },
  delBtn: { padding: 6 },

  addrAddRow: { flexDirection: 'row', gap: 8 },
  addrAddBtn: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.btn,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addrAddText: { fontFamily: FONTS.mono, fontSize: 10.5, fontWeight: '700', color: COLORS.bg },

  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuRowText: { fontFamily: FONTS.body, fontSize: 14, fontWeight: '600', color: COLORS.ink },
});
