import React from 'react';
import Svg, { Rect, Path, Line, Circle } from 'react-native-svg';
import { COLORS } from '../theme';

export default function BrandMark({ size = 22, dark = false }) {
  const stroke = dark ? COLORS.calcGold : COLORS.gold;
  const ink = dark ? COLORS.calcInk : COLORS.ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Rect x={1.5} y={1.5} width={25} height={25} rx={6} stroke={stroke} strokeWidth={1.6} />
      <Path
        d="M8.5 20V8.5H15.2C17.4 8.5 18.8 9.8 18.8 11.9C18.8 13.7 17.6 15 15.6 15.3L19.5 20"
        stroke={ink}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1={8.5} y1={15.2} x2={15.2} y2={15.2} stroke={ink} strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={20.2} cy={7.8} r={1.8} fill={stroke} />
    </Svg>
  );
}
