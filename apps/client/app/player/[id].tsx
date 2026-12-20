import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ReaderSafeArea } from '../../src/ReaderSafeArea';
import { StoryPlayer } from '../../src/Player';
import { StoryQuiz } from '../../src/StoryQuiz';
import { StoryLoadingScreen, Button, styles } from '../../src/components';
import { sendToUnity } from '../../../../integrations/unity/bridge';
import { leaveStoryFullscreen } from '../../src/fullscreen';
import { useReadingProgress } from '../../src/features/reader/useReadingProgress';
import {
  useStoryLoading,
  type StoryParams,
} from '../../src/features/reader/useStoryLoading';

export default function PlayerRoute() {
  useEffect(
    () => () => {
      void leaveStoryFullscreen();
    },
    [],
  );
  const {
      id,
      language = 'en',
      resume,
      quiz,
    } = useLocalSearchParams<StoryParams>(),
    router = useRouter();

  const { manifest, index, setIndex, error, retry, progress } = useStoryLoading(
    { id, language, resume, quiz },
  );
  const finishReading = useReadingProgress({
    id,
    language,
    manifest,
    index,
    quiz,
  });
  async function exit(finished: boolean) {
    const complete = await finishReading(finished);
    sendToUnity({
      version: 1,
      type: complete ? 'STORY_COMPLETED' : 'RETURN_TO_UNITY',
      storyId: id,
    });
    router.replace(
      complete ? { pathname: '/', params: { completed: id } } : '/',
    );
  }
  return (
    <ReaderSafeArea illustrationOnlyInLandscape>
      <View style={{ flex: 1 }}>
        {error ? (
          <View style={{ gap: 20, padding: 30 }}>
            <Text style={styles.title}>This tale needs a moment.</Text>
            <Text style={styles.body}>{error}</Text>
            <Button onPress={retry}>Try again</Button>
            <Button quiet onPress={() => router.replace('/')}>
              Back to stories
            </Button>
          </View>
        ) : manifest && quiz === '1' ? (
          manifest.quiz?.length ? (
            <StoryQuiz
              storyId={manifest.id}
              language={manifest.language}
              title={manifest.title}
              questions={manifest.quiz}
              music={manifest.music}
              coverUrl={
                manifest.cover?.url ?? manifest.pages[0]?.illustration.url
              }
              onHome={() => router.replace('/')}
            />
          ) : (
            <View style={{ gap: 20, padding: 30 }}>
              <Text style={styles.title}>
                This story doesn’t have a quiz yet.
              </Text>
              <Button onPress={() => router.replace('/')}>
                Back to stories
              </Button>
            </View>
          )
        ) : manifest ? (
          <StoryPlayer
            manifest={manifest}
            index={index}
            setIndex={setIndex}
            onExit={() => void exit(false)}
            onComplete={() => void exit(true)}
          />
        ) : (
          <StoryLoadingScreen
            progress={progress}
            onCancel={() => router.replace('/')}
          />
        )}
      </View>
    </ReaderSafeArea>
  );
}
