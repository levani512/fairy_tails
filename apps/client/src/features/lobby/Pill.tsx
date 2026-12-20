import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { Text } from '../../Storybook';
import { colors as c } from '../../theme';
export function Pill({
  children,
  active = false,
  onPress,
  label,
}: {
  children: React.ReactNode;
  active?: boolean;
  onPress: () => void;
  label?: string;
}) {
  const { width, height } = useWindowDimensions();
  const phone = width < 600 || height <= 520;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        l.pill,
        { minWidth: phone ? 42 : 80 },
        active && l.active,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          l.pillText,
          { fontSize: phone ? 14 : 17 },
          active && { color: '#FFF' },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}
const l = StyleSheet.create({
  pill: {
    minHeight: 44,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFAEF99',
  },
  active: {
    backgroundColor: c.green,
    borderColor: '#6E8B48',
    boxShadow: 'inset 0px 2px 5px #FFFFFF24',
  },
  pillText: { fontSize: 14, fontWeight: '600', color: c.ink },
});
