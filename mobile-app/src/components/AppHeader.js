import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronDown, Menu, X } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../theme';
import BrandMark from './BrandMark';

export default function AppHeader({
  lang,
  dict,
  drawerOpen,
  darkMode = false,
  overHero = false,
  onPressBrand,
  onPressLang,
  onToggleDrawer,
}) {
  const isDarkUi = darkMode || overHero;
  const bg = overHero
    ? 'rgba(12, 10, 9, 0.42)'
    : darkMode
      ? 'rgba(7, 11, 20, 0.97)'
      : 'rgba(247, 244, 238, 0.98)';
  const border = overHero
    ? 'rgba(255, 255, 255, 0.16)'
    : darkMode
      ? 'rgba(251, 191, 36, 0.24)'
      : COLORS.line;
  const ink = isDarkUi ? '#ffffff' : COLORS.ink;
  const subPillBg = overHero
    ? 'rgba(12, 10, 9, 0.45)'
    : darkMode
      ? 'rgba(15, 23, 42, 0.92)'
      : COLORS.surface;
  const subPillBorder = overHero
    ? 'rgba(255, 255, 255, 0.26)'
    : darkMode
      ? 'rgba(251, 191, 36, 0.34)'
      : COLORS.line2;
  const menuBg = isDarkUi ? COLORS.calcGold : COLORS.ink;
  const menuText = isDarkUi ? COLORS.calcBg : COLORS.bg;

  return (
    <View
      style={[
        styles.header,
        overHero && styles.headerFloating,
        { backgroundColor: bg, borderBottomColor: border },
      ]}
    >
      <TouchableOpacity style={styles.brand} onPress={onPressBrand} activeOpacity={0.8}>
        <BrandMark size={22} dark={isDarkUi} />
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
          <ChevronDown size={13} color={isDarkUi ? COLORS.calcGold : COLORS.ink2} />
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
  headerFloating: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2.3,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: RADII.btn,
    borderWidth: 1,
  },
  pillText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  menuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: RADII.btn,
  },
  menuText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
});
