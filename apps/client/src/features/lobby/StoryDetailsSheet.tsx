import { Text, Paper, Icon } from '../../Storybook';
import React from 'react';
import {
  View,
  Modal,
  ScrollView,
  Pressable,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { StoryThumbnail } from '../../StoryThumbnail';
import type {
  Preview,
  Language,
} from '../../../../../packages/shared/src/index';
import { type Guest } from '../../storage';
import { IconButton, styles as s } from '../../components';
import { colors as c } from '../../theme';

import type { DownloadControls } from './useDownloads';
import { useQuizAvailability } from './useQuizAvailability';
import { useSheetAnimation } from './useSheetAnimation';

type Props = {
  selected: Preview | null;
  selectedStory: Preview | null;
  width: number;
  language: Language;
  guest?: Guest;
  favorite: (id: string) => void;
  controls: DownloadControls;
  downloadAlert: React.ReactNode;
  onDismiss: () => void;
  onLocked: () => void;
  play: (story: Preview, resume?: boolean, quiz?: boolean) => void;
};
export function StoryDetailsSheet({
  selected,
  selectedStory,
  width,
  language,
  guest,
  favorite,
  controls,
  downloadAlert,
  onDismiss,
  onLocked,
  play,
}: Props) {
  const { height } = useWindowDimensions();
  const compact = width > height && height <= 520;
  const narrow = width < 360;
  const {
    downloadStatus,
    downloadPercent,
    download,
    setDownloadError,
    removeDownload,
  } = controls;
  const hasQuiz = useQuizAvailability(
    selectedStory,
    language,
    selected ? downloadStatus(selected.id) : '',
  );
  const { popupScale, popupOpacity, closeStoryPopup } = useSheetAnimation(
    selected,
    onDismiss,
    () => setDownloadError(''),
  );
  return (
    <Modal
      visible={!!selected}
      transparent
      animationType="none"
      onRequestClose={closeStoryPopup}
    >
      <Animated.View
        style={{
          flex: 1,
          opacity: popupOpacity,
          backgroundColor: '#432B1E80',
          justifyContent: 'center',
          paddingHorizontal: compact ? 48 : narrow ? 12 : 24,
          paddingVertical: compact ? 12 : 24,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss story popup"
          onPress={closeStoryPopup}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          }}
        />
        <Animated.View
          style={{
            maxHeight: compact ? '100%' : '90%',
            maxWidth: compact ? 620 : 540,
            width: '100%',
            alignSelf: 'center',
            backgroundColor: c.paper,
            borderRadius: 28,
            overflow: 'hidden',
            transform: [{ scale: popupScale }],
          }}
        >
          <Paper />
          <ScrollView
            style={{ flexShrink: 1, minHeight: 0 }}
            contentContainerStyle={
              compact
                ? { padding: 18, paddingRight: 60, paddingBottom: 8, gap: 10 }
                : { padding: 24, gap: 16 }
            }
          >
            {selected && (
              <>
                <View
                  style={
                    compact
                      ? {
                          flexDirection: 'row',
                          gap: 16,
                          alignItems: 'flex-start',
                        }
                      : { gap: 16 }
                  }
                >
                  <StoryThumbnail
                    story={selectedStory ?? selected}
                    accessibilityLabel={selected.title + ' thumbnail'}
                    contentFit={compact ? 'contain' : 'cover'}
                    style={
                      compact
                        ? { width: '33%', aspectRatio: 1.65, borderRadius: 14 }
                        : { height: 220, borderRadius: 20 }
                    }
                  />
                  <View style={compact ? { flex: 1, gap: 6 } : { gap: 16 }}>
                    <Text
                      style={[
                        s.title,
                        { fontSize: compact ? 24 : width < 600 ? 30 : 36 },
                      ]}
                    >
                      {selected.title}
                    </Text>
                    <Text
                      style={[
                        s.body,
                        compact && { fontSize: 16, lineHeight: 22 },
                      ]}
                    >
                      {selected.description}
                    </Text>
                  </View>
                </View>
                {downloadAlert}
              </>
            )}
          </ScrollView>
          {selected && (
            <View
              style={{
                flexShrink: 0,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: narrow ? 9 : 16,
                  paddingVertical: compact ? 6 : 12,
                  gap: narrow ? 4 : 6,
                }}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={s.small}>
                    Ages {selected.minAge}–{selected.maxAge}
                  </Text>
                  <Text style={s.small}>
                    {selected.languages.join(' / ').toUpperCase()}
                  </Text>
                </View>
                <IconButton
                  label={
                    guest?.favorites.includes(selected.id)
                      ? 'Remove favorite'
                      : 'Save favorite'
                  }
                  icon="heart"
                  active={guest?.favorites.includes(selected.id)}
                  onPress={() => favorite(selected.id)}
                />
                <IconButton
                  label={
                    downloadStatus(selected.id) === 'downloaded'
                      ? 'Story downloaded — available offline'
                      : downloadStatus(selected.id) === 'downloading'
                        ? 'Downloading story'
                        : 'Download story'
                  }
                  icon={
                    downloadStatus(selected.id) === 'downloaded'
                      ? 'downloaded'
                      : 'download'
                  }
                  active={downloadStatus(selected.id) === 'downloaded'}
                  disabled={downloadStatus(selected.id) === 'downloaded'}
                  busy={downloadStatus(selected.id) === 'downloading'}
                  progress={downloadPercent(selected.id)}
                  onPress={() => void download(selectedStory ?? selected)}
                />
                <IconButton
                  label={
                    hasQuiz === false ? 'No quiz available' : 'Take a Quiz'
                  }
                  disabled={!hasQuiz}
                  icon="quiz"
                  onPress={() =>
                    selected.locked ? onLocked() : play(selected, false, true)
                  }
                />
                {downloadStatus(selected.id) === 'downloaded' && (
                  <IconButton
                    label="Remove download"
                    icon="trash"
                    onPress={() => removeDownload(selected.id)}
                  />
                )}
              </View>
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: c.line,
                  backgroundColor: c.paper,
                  paddingHorizontal: 20,
                  paddingVertical: compact ? 10 : 22,
                  alignItems: 'center',
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    selected.locked ? 'Premium · Ask a grown-up' : 'Let’s read'
                  }
                  onPress={() =>
                    selected.locked ? onLocked() : play(selected)
                  }
                  style={({ pressed }) => ({
                    width: 220,
                    maxWidth: '100%',
                    minHeight: compact ? 48 : 56,
                    paddingHorizontal: 20,
                    paddingVertical: compact ? 10 : 14,
                    borderRadius: 28,
                    backgroundColor: c.orange,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Text
                    style={{
                      fontSize: 18,
                      fontWeight: '700',
                      color: '#FFFFFF',
                      textAlign: 'center',
                    }}
                  >
                    {selected.locked ? '♜ Premium' : 'Let’s read →'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close story popup"
            onPress={closeStoryPopup}
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: c.paper,
              borderWidth: 1,
              borderColor: c.line,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="close" size={26} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
