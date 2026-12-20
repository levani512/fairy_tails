import { Text, Icon } from '../../Storybook';
import React, { useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { styles as s } from '../../components';
import { colors as c } from '../../theme';
import { enterStoryFullscreen } from '../../fullscreen';
import { reader } from './styles';

export function ReaderSettings({
  stacked,
  compact,
  height,
  settingsOpen,
  setSettingsOpen,
  leaving,
  leave,
  autoNarration,
  soundEffects,
  backgroundMusic,
  onNarration,
  onMusic,
  onEffects,
}: {
  stacked: boolean;
  compact: boolean;
  height: number;
  settingsOpen: boolean;
  setSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  leaving: boolean;
  leave: (complete: boolean) => void;
  autoNarration: boolean;
  soundEffects: boolean;
  backgroundMusic: boolean;
  onNarration: () => void;
  onMusic: () => void;
  onEffects: () => void;
}) {
  const [fullscreenHint, setFullscreenHint] = useState('');
  return (
    <>
      {settingsOpen && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss playback settings"
          onPress={() => setSettingsOpen(false)}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Playback settings"
        accessibilityState={{ expanded: settingsOpen }}
        onPress={() => setSettingsOpen((x) => !x)}
        style={[
          reader.settingsButton,
          { top: stacked ? 16 : compact ? 6 : 14, right: stacked ? 86 : 84 },
        ]}
      >
        <Icon name="settings" size={29} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close story"
        disabled={leaving}
        onPress={() => leave(false)}
        style={({ pressed }) => [
          reader.close,
          { top: stacked ? 16 : compact ? 7 : 15, right: stacked ? 24 : 30 },
          pressed && reader.pressed,
        ]}
      >
        <Icon name="close" size={28} />
      </Pressable>
      {settingsOpen && (
        <View
          style={[
            reader.settingsPopup,
            { top: stacked ? 74 : 64, right: stacked ? 16 : 30 },
          ]}
        >
          <ScrollView
            style={{
              maxHeight: Math.max(120, height - (stacked ? 74 : 64) - 52),
            }}
            contentContainerStyle={{ gap: 18 }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Full screen story"
              style={reader.settingRow}
              onPress={() => {
                void enterStoryFullscreen().then((entered) => {
                  setFullscreenHint(
                    entered
                      ? ''
                      : 'On iPhone, use Safari’s Share menu → Add to Home Screen → Open as Web App, then launch FairyTails from its icon.',
                  );
                  if (entered) setSettingsOpen(false);
                });
              }}
            >
              <Text style={reader.settingLabel}>Full screen</Text>
              <Icon name="fullscreen" size={26} />
            </Pressable>
            {!!fullscreenHint && <Text style={s.small}>{fullscreenHint}</Text>}
            {[
              {
                label: 'Auto Narration',
                enabled: autoNarration,
                toggle: onNarration,
                icon: 'check' as const,
              },
              {
                label: 'Sound Effects',
                enabled: soundEffects,
                toggle: onEffects,
                icon: 'sound' as const,
              },
              {
                label: 'Background Music',
                enabled: backgroundMusic,
                toggle: onMusic,
                icon: 'music' as const,
              },
            ].map((setting) => (
              <Pressable
                key={setting.label}
                accessibilityRole="switch"
                accessibilityLabel={setting.label}
                aria-checked={setting.enabled}
                accessibilityState={{ checked: setting.enabled }}
                onPress={setting.toggle}
                style={reader.settingRow}
              >
                <Text style={reader.settingLabel}>{setting.label}</Text>
                <View
                  style={{
                    borderRadius: 18,
                    padding: 8,
                    backgroundColor: setting.enabled ? c.light : '#EFE9E0',
                    opacity: setting.enabled ? 1 : 0.45,
                  }}
                >
                  <Icon
                    name={setting.icon}
                    size={26}
                    color={setting.enabled ? c.green : c.muted}
                  />
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}
