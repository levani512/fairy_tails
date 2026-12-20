import { storyPageLayout } from '../../reader-layout';
import { DesignScene } from '../../StoryDesign';
import { useReaderDimensions } from '../../ReaderSafeArea';
import { ILLUSTRATION_ASPECT } from '../../../../../packages/shared/src/illustration';
import { Text } from '../../Storybook';
import React, { useEffect, useState } from 'react';
import { View, Animated, ScrollView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { VideoView } from 'expo-video';
import { styles as s } from '../../components';
import { reader } from './styles';
import { NarrationText, NarrationViewport } from './Narration';
import { usePlayback, type PlaybackOptions } from './usePlayback';

export function AnimatedPage({
  page,
  paused,
  onNarrating,
  navigation,
  endingActions,
  autoNarration,
  soundEffects,
  replayControl,
  onIllustrationAspect,
  design,
  onReplay,
  onAutoNext,
}: PlaybackOptions & {
  navigation: React.ReactNode;
  endingActions?: React.ReactNode;
  replayControl: React.ReactNode;
  onIllustrationAspect?: (aspect: number) => void;
  onReplay?: () => void;
}) {
  const { width, height } = useReaderDimensions();
  const [bounds, setBounds] = useState({ width, height });
  const aspect = ILLUSTRATION_ASPECT;
  useEffect(() => {
    onIllustrationAspect?.(aspect);
  }, [aspect, onIllustrationAspect]);
  const { stacked, wide, compact, imageWidth, imageHeight } = storyPageLayout(
    bounds.width,
    bounds.height,
    aspect,
  );

  const {
    narrationPosition,
    turning,
    finishTurn,
    fade,
    videoFailed,
    video,
    error,
    illustrationFailed,
    setIllustrationFailed,
  } = usePlayback({
    page,
    paused,
    onNarrating,
    autoNarration,
    soundEffects,
    design,
    onAutoNext,
  });
  if (Platform.OS === 'web' && design)
    return (
      <DesignScene
        {...design}
        page={page}
        position={narrationPosition}
        enabled={autoNarration && !turning}
        onTurnComplete={finishTurn}
        replay={onReplay ?? (() => {})}
        ending={endingActions}
        error={error}
        media={
          <Animated.View
            style={{
              width: '100%',
              height: '100%',
              opacity: page.transition === 'fade' ? fade : 1,
              transform:
                page.transition === 'slide'
                  ? [
                      {
                        translateX: fade.interpolate({
                          inputRange: [0, 1],
                          outputRange: [30, 0],
                        }),
                      },
                    ]
                  : [],
            }}
          >
            {page.video && !videoFailed ? (
              <VideoView
                player={video}
                crossOrigin="anonymous"
                style={[
                  reader.video,
                  width >= height && { backgroundColor: '#FFFDF8' },
                ]}
                contentFit={width >= height ? 'contain' : 'cover'}
                nativeControls={false}
                playsInline
                fullscreenOptions={{ enable: false }}
                allowsPictureInPicture={false}
              />
            ) : (
              <Image
                source={
                  illustrationFailed
                    ? require('../../../assets/story-design/story-illustration.png')
                    : (page.poster ?? page.illustration).url
                }
                onError={() => setIllustrationFailed(true)}
                style={{ width: '100%', height: '100%' }}
                contentFit={width >= height ? 'contain' : 'cover'}
              />
            )}
          </Animated.View>
        }
      />
    );
  if (stacked)
    return (
      <View
        style={{ flex: 1 }}
        onLayout={(event) => setBounds(event.nativeEvent.layout)}
      >
        <View style={{ height: 84 }}>{replayControl}</View>
        <Animated.View
          style={{
            flex: 1,
            minHeight: 0,
            opacity: page.transition === 'fade' ? fade : 1,
          }}
        >
          <View
            testID="illustration-frame"
            style={{
              width: imageWidth,
              height: imageHeight,
              alignSelf: 'center',
              overflow: 'hidden',
              backgroundColor: '#FFFFFF',
            }}
          >
            {page.video && !videoFailed ? (
              <VideoView
                player={video}
                style={reader.video}
                contentFit="contain"
                nativeControls={false}
                playsInline
                fullscreenOptions={{ enable: false }}
                allowsPictureInPicture={false}
              />
            ) : (
              <Image
                source={(page.poster ?? page.illustration).url}
                style={{ width: '100%', height: '100%' }}
                contentFit="contain"
              />
            )}
          </View>
          {endingActions ? (
            <View
              style={{
                flex: 1,
                minHeight: 0,
                justifyContent: 'center',
                paddingHorizontal: 24,
              }}
            >
              {endingActions}
            </View>
          ) : page.kind === 'cover' ? (
            <View style={{ flex: 1 }} />
          ) : (
            <NarrationViewport
              width={imageWidth}
              page={page}
              position={narrationPosition}
              enabled={autoNarration}
            />
          )}
          {error ? (
            <Text
              numberOfLines={2}
              style={[s.small, { paddingHorizontal: 24 }]}
            >
              {error} Tap Play if playback is blocked.
            </Text>
          ) : null}
          {navigation && (
            <View
              pointerEvents="box-none"
              style={{
                width: 340,
                maxWidth: '100%',
                alignSelf: 'center',
                flexShrink: 0,
                paddingBottom: 16,
              }}
            >
              {navigation}
            </View>
          )}
        </Animated.View>
      </View>
    );
  return (
    <Animated.View
      onLayout={(event) => setBounds(event.nativeEvent.layout)}
      style={{
        opacity: page.transition === 'fade' ? fade : 1,
        transform:
          page.transition === 'slide'
            ? [
                {
                  translateX: fade.interpolate({
                    inputRange: [0, 1],
                    outputRange: [30, 0],
                  }),
                },
              ]
            : [],
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'flex-start',
        paddingTop: compact ? 60 : 76,
        paddingBottom: 6,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'stretch',
          paddingLeft: 0,
          paddingRight: 24,
          gap: 6,
        }}
      >
        <View
          testID="illustration-frame"
          style={{
            width: imageWidth,
            height: imageHeight,
            backgroundColor: '#FFFFFF',
            overflow: 'hidden',
            borderRadius: 12,
          }}
        >
          {page.video && !videoFailed ? (
            <VideoView
              player={video}
              style={reader.video}
              contentFit="contain"
              nativeControls={false}
              playsInline
              fullscreenOptions={{ enable: false }}
              allowsPictureInPicture={false}
            />
          ) : (
            <Image
              source={(page.poster ?? page.illustration).url}
              style={{ width: '100%', height: '100%' }}
              contentFit="contain"
            />
          )}
        </View>
        {wide ? (
          <View
            style={[
              reader.panel,
              {
                flex: 1,
                height: imageHeight,
                paddingHorizontal: 0,
                paddingBottom: 0,
                paddingTop: 0,
              },
            ]}
          >
            {endingActions ? (
              <ScrollView
                contentContainerStyle={reader.textArea}
                style={{ flex: 1 }}
              >
                {endingActions}
              </ScrollView>
            ) : page.kind === 'cover' ? (
              <View style={{ flex: 1 }} />
            ) : (
              <NarrationViewport
                page={page}
                position={narrationPosition}
                enabled={autoNarration}
                width="100%"
                compact={compact}
                flush
              />
            )}
            {error ? (
              <Text style={s.small}>
                {error} Tap Play if playback is blocked.
              </Text>
            ) : null}
            {page.kind === 'cover' ? (
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: compact ? 12 : 24,
                  right: compact ? 12 : 24,
                  justifyContent: 'center',
                }}
              >
                {navigation}
              </View>
            ) : null}
          </View>
        ) : (
          <View
            style={{
              width: 64,
              height: imageHeight,
              paddingBottom: page.kind === 'cover' ? 0 : 12,
              justifyContent: page.kind === 'cover' ? 'center' : 'flex-end',
            }}
          >
            {navigation}
          </View>
        )}
      </View>
      {replayControl}
      {page.kind !== 'cover' && navigation && (
        <View
          style={{
            position: 'absolute',
            top: compact ? 6 : 7,
            width: Math.min(280, bounds.width - 300),
            alignSelf: 'center',
          }}
        >
          {navigation}
        </View>
      )}
      {!wide && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingVertical: 22,
            flexGrow: 1,
            justifyContent: 'flex-start',
          }}
        >
          {endingActions ?? (
            <NarrationText
              page={page}
              position={autoNarration ? narrationPosition : -1}
            />
          )}
          {error ? (
            <Text style={s.small}>
              {error} Tap Play if playback is blocked.
            </Text>
          ) : null}
        </ScrollView>
      )}
    </Animated.View>
  );
}
