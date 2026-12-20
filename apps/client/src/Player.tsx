import { shareApp } from './share-app';
import { useReaderSettings } from './reader-settings';
import { StoryDesign, DesignEnding } from './StoryDesign';
import { useReaderDimensions } from './ReaderSafeArea';
import { ILLUSTRATION_ASPECT } from '../../../packages/shared/src/illustration';
import { Text, Paper, Icon } from './Storybook';
import React, { useEffect, useReducer, useState } from 'react';
import { View, AppState, Pressable, Platform } from 'react-native';
import { needsPhoneRotation, readerLayout } from './reader-layout';
import { playbackPause } from '../../../packages/story-player/src/index';
import { StoryQuiz } from './StoryQuiz';
import { Music } from './Music';
import { AnimatedPage } from './features/reader/AnimatedPage';
import {
  usePageTurn,
  type StoryPlayerProps,
} from './features/reader/usePageTurn';
import { ReaderSettings } from './features/reader/ReaderSettings';
import { reader } from './features/reader/styles';

export { NarrationText } from './features/reader/Narration';
export { AnimatedPage };
export function StoryPlayer(props: StoryPlayerProps) {
  const { manifest, index, setIndex, onComplete } = props;
  const { width, height } = useReaderDimensions();
  const { stacked, wide, compact } = readerLayout(width, height, 16 / 9);
  const {
    settings: preferences,
    ready: settingsReady,
    update: updatePreferences,
  } = useReaderSettings();
  const { autoNarration, soundEffects, backgroundMusic } = preferences;
  const rotateForWatch = preferences.watch && needsPhoneRotation(width, height);

  const toggles = {
    onNarration: () => updatePreferences({ autoNarration: !autoNarration }),
    onMusic: () => updatePreferences({ backgroundMusic: !backgroundMusic }),
    onEffects: () => updatePreferences({ soundEffects: !soundEffects }),
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [illustrationAspect, setIllustrationAspect] =
    useState(ILLUSTRATION_ASPECT);
  const [pause, dispatchPause] = useReducer(playbackPause, {
    manual: false,
    inactive:
      AppState.currentState != null && AppState.currentState !== 'active',
  });
  const [narrating, setNarrating] = useState(false);
  const paused = pause.manual || pause.inactive;

  const {
    replay,
    turn,
    preparingPage,
    leaving,
    page,
    music,
    leave,
    changePage,
    advancePage,
    replayPage,
  } = usePageTurn(props, () => dispatchPause('replay'));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      dispatchPause(state === 'active' ? 'foreground' : 'background');
    });
    return () => sub.remove();
  }, []);
  if (quizOpen && manifest.quiz?.length)
    return (
      <StoryQuiz
        storyId={manifest.id}
        language={manifest.language}
        title={manifest.title}
        questions={manifest.quiz}
        coverUrl={manifest.cover?.url ?? manifest.pages[0]?.illustration.url}
        aspect={illustrationAspect}
        soundEnabled={soundEffects}
        music={manifest.music}
        musicEnabled={backgroundMusic}
        onHome={onComplete}
      />
    );
  if (Platform.OS === 'web')
    return (
      <StoryDesign
        title={manifest.title}
        isEnding={page.kind === 'end'}
        index={index}
        total={manifest.pages.length}
        paused={paused}
        disabled={leaving || preparingPage}
        rotate={rotateForWatch}
        autoNarration={autoNarration}
        music={backgroundMusic}
        effects={soundEffects}
        onPrevious={() => {
          void changePage(index - 1);
        }}
        onNext={() => {
          void changePage(index + 1);
        }}
        onPause={() => dispatchPause('toggle')}
        onExit={() => leave(false)}

        {...toggles}
      >
        {(design) => (
          <>
            <Music
              key={music?.asset.hash ?? 'silent'}
              config={music}
              paused={
                paused || rotateForWatch || !backgroundMusic || !settingsReady
              }
              duck={narrating && autoNarration}
              fadingOut={leaving}
            />
            <AnimatedPage
              key={`${page.id}-${replay}`}
              page={page}
              paused={paused || rotateForWatch || leaving || !settingsReady}
              onAutoNext={
                index < manifest.pages.length - 1 ? advancePage : undefined
              }
              onNarrating={setNarrating}
              autoNarration={autoNarration}
              soundEffects={soundEffects}
              navigation={null}
              replayControl={null}
              design={{ ...design, ...turn, description: manifest.description }}

              onReplay={replayPage}
              onIllustrationAspect={setIllustrationAspect}
              endingActions={
                page.kind === 'end' ? (
                  <DesignEnding
                    storyId={manifest.id}
                    language={manifest.language}
                    disabled={leaving}
                    hasQuiz={!!manifest.quiz?.length}
                    onShare={() => {
                      void shareApp();
                    }}
                    onReplay={() => {
                      replayPage();
                      setIndex(0);
                    }}
                    onQuiz={() => setQuizOpen(true)}
                  />
                ) : undefined
              }
            />
          </>
        )}
      </StoryDesign>
    );
  return (
    <View style={reader.root}>
      <Paper />
      <View style={{ flex: 1 }}>
        <Music
          key={music?.asset.hash ?? 'silent'}
          config={music}
          paused={paused || !backgroundMusic || !settingsReady}
          duck={narrating && autoNarration}
          fadingOut={leaving}
        />
        <AnimatedPage
          key={`${page.id}-${replay}`}
          page={page}
          paused={paused || leaving || !settingsReady}
          onAutoNext={
            index < manifest.pages.length - 1 ? advancePage : undefined
          }
          onNarrating={setNarrating}
          autoNarration={autoNarration}
          soundEffects={soundEffects}
          endingActions={
            page.kind === 'end' ? (
              <View
                style={[
                  reader.endingActions,
                  stacked && reader.endingActionsStacked,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Replay story"
                  disabled={leaving}
                  onPress={() => {
                    setQuizOpen(false);
                    setSettingsOpen(false);

                    replayPage();
                    setNarrating(false);
                    setIndex(0);
                  }}
                  style={({ pressed }) => [
                    reader.endingButton,
                    reader.endingReplay,
                    pressed && reader.pressed,
                  ]}
                >
                  <Text style={[reader.endingButtonText, { color: '#ffffff' }]}>
                    ↻ Replay
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Take a Quiz"
                  disabled={leaving || !manifest.quiz?.length}
                  onPress={() => {
                    setSettingsOpen(false);
                    setQuizOpen(true);
                  }}
                  style={({ pressed }) => [
                    reader.endingButton,
                    !manifest.quiz?.length && reader.disabled,
                    pressed && reader.pressed,
                  ]}
                >
                  <Text style={reader.endingButtonText}>✓ Take a Quiz</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share app"
                  disabled={leaving}
                  onPress={() => {
                    void shareApp();
                  }}
                  style={({ pressed }) => [
                    reader.endingButton,
                    reader.endingShare,
                    pressed && reader.pressed,
                  ]}
                >
                  <Text style={[reader.endingButtonText, { color: '#ffffff' }]}>
                    Share
                  </Text>
                </Pressable>
                {!manifest.quiz?.length && (
                  <Text style={reader.quizNotice}>
                    No quiz has been added to this story yet.
                  </Text>
                )}
              </View>
            ) : undefined
          }
          replayControl={null}
          onIllustrationAspect={setIllustrationAspect}
          navigation={
            page.kind === 'end' ? null : (
              <View
                style={[
                  reader.navigation,
                  wide && { paddingTop: 0 },
                  page.kind === 'cover' && { paddingTop: 0 },
                ]}
              >
                <View
                  style={[
                    reader.arrows,
                    !wide &&
                      !stacked && {
                        flexDirection: 'column',
                        gap: compact ? 4 : 8,
                      },
                  ]}
                >
                  {page.kind !== 'cover' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Previous page"
                      disabled={index === 0 || leaving}
                      onPress={() => setIndex(index - 1)}
                      style={({ pressed }) => [
                        reader.arrow,
                        compact && {
                          width: wide ? 48 : 44,
                          height: wide ? 48 : 44,
                          borderRadius: 24,
                        },
                        (index === 0 || leaving) && reader.disabled,
                        pressed && reader.pressed,
                      ]}
                    >
                      <Icon
                        name="back"
                        size={compact ? 28 : 34}
                        color="#FFF9EF"
                      />
                    </Pressable>
                  )}
                  {!page.kind && (
                    <Text
                      accessibilityLabel={`Page ${index + 1 - (manifest.pages[0]?.kind === 'cover' ? 1 : 0)} of ${manifest.pages.filter((p) => !p.kind).length}`}
                      style={reader.pageNumber}
                    >
                      {index +
                        1 -
                        (manifest.pages[0]?.kind === 'cover' ? 1 : 0)}
                    </Text>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      index === manifest.pages.length - 1 ? 'Home' : 'Next page'
                    }
                    disabled={leaving}
                    onPress={() =>
                      index === manifest.pages.length - 1
                        ? leave(true)
                        : setIndex(index + 1)
                    }
                    style={({ pressed }) => [
                      reader.arrow,
                      compact && {
                        width: wide ? 48 : 44,
                        height: wide ? 48 : 44,
                        borderRadius: 24,
                      },
                      leaving && reader.disabled,
                      pressed && reader.pressed,
                    ]}
                  >
                    <Icon
                      name="next"
                      size={compact ? 28 : 34}
                      color="#FFF9EF"
                    />
                  </Pressable>
                </View>
              </View>
            )
          }
        />

        <ReaderSettings
          stacked={stacked}
          compact={compact}
          height={height}
          settingsOpen={settingsOpen}
          setSettingsOpen={setSettingsOpen}
          leaving={leaving}
          leave={leave}
          autoNarration={autoNarration}
          soundEffects={soundEffects}
          backgroundMusic={backgroundMusic}
          {...toggles}
        />
      </View>
    </View>
  );
}
