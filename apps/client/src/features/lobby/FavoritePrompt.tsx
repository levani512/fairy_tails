import { Text } from '../../Storybook';
import React from 'react';
import { View, Modal } from 'react-native';
import { Button, styles as s } from '../../components';
import { colors as c } from '../../theme';

export function FavoritePrompt({
  prompt,
  favorite,
  onDismiss,
}: {
  prompt?: string;
  favorite: (id: string) => void;
  onDismiss: () => void;
}) {
  return (
    <Modal visible={!!prompt} transparent onRequestClose={() => onDismiss()}>
      <View
        style={{
          flex: 1,
          backgroundColor: '#432B1E80',
          justifyContent: 'center',
          padding: 30,
        }}
      >
        <View
          style={{
            backgroundColor: c.paper,
            borderRadius: 28,
            padding: 30,
            gap: 20,
            maxWidth: 500,
            alignSelf: 'center',
          }}
        >
          <Text style={s.title}>A happily ever after. ♥</Text>
          <Text style={s.body}>
            Did you enjoy this tale? Save it to your Favorites for another day.
          </Text>
          <Button
            onPress={() => {
              if (prompt) favorite(prompt);
              onDismiss();
            }}
          >
            Add to Favorites
          </Button>
          <Button quiet onPress={() => onDismiss()}>
            Not now
          </Button>
        </View>
      </View>
    </Modal>
  );
}
