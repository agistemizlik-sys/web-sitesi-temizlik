import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronDown, Menu, X, User } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../theme';
import BrandMark from './BrandMark';

export default function AppHeader({
  lang,
  dict,
  user,
  drawerOpen,
  darkMode = false,
  onPressBrand,
  onPressLang,
  onPressAccount,
  onToggleDrawer,
}) {
  const bg = darkMode ? 'rgba(7, 11, 20, 0.94)' : 'rgba(247, 244, 238, 0.94)';
  const border = darkMode ? 'rgba(251, 191, 36, 0.22)' : COLORS.line;
  const ink = darkMode ? COLORS.calcInk : COLORS.ink;
  const subPillBg = darkMode ? 'rgba(15, 23, 42, 0.92)' : COLORS.surface;
  const subPillBorder = darkMode ? 'rgba(251, 191, 36, 0.34)' : COLORS.line2;
  const menuBg = darkMode ? COLORS.calcGold : COLORS.ink;
  const menuText = darkMode ? COLORS.calcBg : COLORS.bg;

  const firstName = user?.name ? user.name.trim().split(' ')[0] : null;

  return (
    <View style={[styles.header, { backgroundColor: bg, borderBottomColor: border }]}>
      <TouchableOpacity style={styles.brand} onPress={onPressBrand} activeOpacity={0.8}>
        <BrandMark size={22} dark={darkMode} />
        <Text style={[styles.brandText, { color: ink }]}>RELAXAX</Text>
      </TouchableOpacity>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.pillBtn, { backgroundColor: subPillBg, borderColor: subPillBorder }]}
          onPress={onPressLang}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Language"
        >
          <Text style={[styles.pillText, { color: ink }]}>{String(lang || 'tr').toUpperCase()}</Text>
          <ChevronDown size={13} color={darkMode ? COLORS.calcGold : COLORS.ink2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, { backgroundColor: subPillBg, borderColor: subPillBorder }]}
          onPress={onPressAccount}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={dict.nav.account}
        >
          <User size={13} color={darkMode ? COLORS.calcGold : COLORS.gold} />
          <Text style={[styles.accountText, { color: ink }]} numberOfLines={1}>
            {firstName || dict.nav.account}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.menuBtn, { backgroundColor: menuBg }]}
          onPress={onToggleDrawer}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel={drawerOpen ? dict.nav.close : dict.nav.menu}
        >
          {drawerOpen ? <X size={13} color={menuText} /> : <Menu size={13} color={menuText} />}
          <Text style={[styles.menuText, { color: menuText }]}>
            {drawerOpen ? dict.nav.close : dict.nav.menu}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 58,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 50,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontFamily: FONTS.display,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 2.2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 32,
    borderRadius: RADII.btn,
    borderWidth: 1,
  },
  pillText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  accountText: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    fontWeight: '600',
    maxWidth: 68,
  },
  menuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: RADII.btn,
  },
  menuText: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
});
