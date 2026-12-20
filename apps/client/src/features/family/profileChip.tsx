import { Text } from '../../Storybook';
import React from 'react';
import { Pressable } from 'react-native';
import { colors as c } from '../../theme';
import { s } from './styles';

export const chip = (label: string, selected: boolean, onPress: () => void) => (
  <Pressable
    key={label}
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={onPress}
    style={[s.chip, selected && s.selected]}
  >
    <Text style={{ color: selected ? '#FFF' : c.ink, fontWeight: '600' }}>
      {label}
    </Text>
  </Pressable>
);
