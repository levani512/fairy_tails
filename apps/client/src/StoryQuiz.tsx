import { useReaderSettings } from './reader-settings';
import { useReaderDimensions } from './ReaderSafeArea';
import { StoryDesign, QuizDesign } from './StoryDesign';
import { Text, Paper, Icon } from './Storybook';
import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import type {
  Manifest,
  Language,
  QuizQuestion,
} from '../../../packages/shared/src/index';
import { Music } from './Music';
import { readerLayout } from './reader-layout';
import { QuizConfetti } from './QuizConfetti';
import { quizResultMessage } from './quiz-result';
import { styles } from './features/quiz/styles';
import { quizFeedback } from './features/quiz/navigation';
import { useQuizSession } from './features/quiz/useQuizSession';
import { useQuizThumbnail } from './features/quiz/useQuizThumbnail';

export function StoryQuiz({
  title,
  questions,
  onHome,
  aspect = 16 / 9,
  soundEnabled = true,
  coverUrl,
  music,
  musicEnabled = true,
  storyId,
  language,
}: {
  title: string;
  questions: QuizQuestion[];
  onHome: () => void;
  aspect?: number;
  soundEnabled?: boolean;
  coverUrl?: string;
  music?: Manifest['music'];
  musicEnabled?: boolean;
  storyId: string;
  language: Language;
}) {
  const thumbnailUrl = useQuizThumbnail(storyId, language);
  const { width, height } = useReaderDimensions();
  const layout = readerLayout(width, height, aspect);
  const {
    settings: readerSettings,
    ready: settingsReady,
    update: updateSettings,
  } = useReaderSettings();
  const quizMusic = settingsReady
    ? readerSettings.backgroundMusic
    : musicEnabled;
  const quizSound = settingsReady ? readerSettings.soundEffects : soundEnabled;
  const [questionBottom, setQuestionBottom] = useState(0);
  const [answersHeight, setAnswersHeight] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const correctSound = useAudioPlayer(require('../assets/quiz-correct.wav'));
  const wrongSound = useAudioPlayer(require('../assets/quiz-wrong.wav'));
  const winSound = useAudioPlayer(require('../assets/quiz-win.wav'));

  const {
    index,
    question,
    selected,
    feedback,
    finished,
    score,
    scoredCount,
    saveNotice,
    nextDisabled,
    nextLabel,
    appPaused,
    openEnded,
    exit,
    next,
    retry,
    selectAnswer,
  } = useQuizSession({
    title,
    questions,
    onHome,
    storyId,
    language,
    quizSound,
    correctSound,
    wrongSound,
    winSound,
    resetScroll: () => scroll.current?.scrollTo({ y: 0, animated: false }),
  });
  const frameWidth = layout.wide ? layout.imageWidth : width;
  const frameHeight = layout.wide
    ? layout.imageHeight
    : Math.max(120, Math.min(frameWidth / aspect, height - 184));
  const tabletNext = !finished && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nextLabel}
      disabled={nextDisabled}
      onPress={next}
      style={[styles.button, styles.next, nextDisabled && styles.nextDisabled]}
    >
      <Text style={[styles.buttonText, { fontSize: 24 }]}>{nextLabel} →</Text>
    </Pressable>
  );
  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
  if (Platform.OS === 'web')
    return (
      <StoryDesign
        quiz
        title={title}
        index={index}
        total={questions.length}
        paused={appPaused}
        disabled={false}
        autoNarration={false}
        music={quizMusic}
        effects={quizSound}
        rotate={false}
        onPrevious={() => {}}
        onNext={next}
        onPause={() => {}}
        onExit={exit}
        onNarration={() => {}}
        onMusic={() => updateSettings({ backgroundMusic: !quizMusic })}
        onEffects={() => updateSettings({ soundEffects: !quizSound })}
      >
        {() => (
          <>
            <Music
              config={music}
              paused={appPaused || !settingsReady || !quizMusic}
              duck={false}
            />
            <QuizDesign
              onHome={exit}
              title={title}
              coverUrl={coverUrl}
              thumbnailUrl={thumbnailUrl}
              index={index}
              total={questions.length}
              question={question}
              selected={selected}
              feedback={feedback}
              finished={finished}
              score={score}
              scoredCount={scoredCount}
              notice={saveNotice}
              nextDisabled={nextDisabled}
              nextLabel={nextLabel}

              onSelect={selectAnswer}
              onNext={next}
              onRetry={retry}
            />
          </>
        )}
      </StoryDesign>
    );
  return (
    <View
      style={[styles.screen, !layout.wide && { justifyContent: 'flex-start' }]}
    >
      <Paper />
      {!layout.wide && (
        <View style={styles.tabletHeader}>
          <View style={styles.tabletIdentity}>
            {coverUrl && (
              <Image
                source={coverUrl}
                contentFit="cover"
                accessibilityLabel={`${title} cover`}
                style={styles.tabletThumbnail}
              />
            )}
            <Text numberOfLines={2} style={styles.tabletTitle}>
              {title}
            </Text>
          </View>
          <View
            accessibilityLabel={
              finished
                ? 'Quiz complete'
                : `Question ${index + 1} of ${questions.length}`
            }
            style={styles.tabletProgress}
          >
            {questions.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  { width: 8, height: 8 },
                  i < index && styles.completedDot,
                  i === index && styles.currentDot,
                ]}
              />
            ))}
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exit quiz"
              onPress={exit}
              style={[styles.close, { marginTop: 0, marginRight: 0 }]}
            >
              <Icon name="close" size={26} />
            </Pressable>
          </View>
        </View>
      )}
      <View
        style={[
          styles.row,
          !layout.wide && {
            flexDirection: 'column',
            paddingHorizontal: 0,
            gap: 0,
          },
        ]}
      >
        <Music
          key={music?.asset.hash ?? 'silent'}
          config={music}
          paused={appPaused || !musicEnabled}
          duck={false}
        />
        <View
          style={[styles.frame, { width: frameWidth, height: frameHeight }]}
        >
          {coverUrl && (
            <Image
              source={coverUrl}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          )}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: 'transparent' },
            ]}
          />
          <ScrollView
            ref={scroll}
            testID="quiz-illustration-area"
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.content,
              layout.compact && { padding: 16, gap: 10 },
              !layout.wide && !finished && !openEnded && { paddingBottom: 96 },
            ]}
          >
            <View
              style={[
                styles.header,
                finished && { display: 'none' },
                openEnded && { position: 'absolute', top: 24, right: 24 },
              ]}
            >
              {!finished && (
                <Text
                  accessibilityLabel={`Question ${index + 1} of ${questions.length}`}
                  style={styles.counter}
                >
                  {index + 1}/{questions.length}
                </Text>
              )}
            </View>
            {finished ? (
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 20,
                }}
              >
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.question,
                    { fontSize: 32, marginBottom: 24, color: '#4f873d' },
                  ]}
                >
                  Quiz complete!
                </Text>
                <Text style={styles.question}>
                  {quizResultMessage(score, scoredCount)}
                </Text>
                <Text
                  accessibilityRole="alert"
                  style={[styles.question, { marginTop: 18 }]}
                >
                  {scoredCount > 0
                    ? `You got ${score} out of ${scoredCount} ${scoredCount < questions.length ? 'scored questions ' : ''}correct.`
                    : 'You’ve explored every question!'}
                </Text>
                {!!saveNotice && (
                  <Text style={[styles.caption, { marginTop: 32 }]}>
                    {saveNotice}
                  </Text>
                )}
                <View style={{ width: '30%' }}>
                  {button('Try again', retry)}
                </View>
              </View>
            ) : openEnded ? (
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  paddingVertical: 48,
                }}
              >
                <Text
                  accessibilityRole="header"
                  style={[styles.question, layout.compact && { fontSize: 20 }]}
                >
                  Talk about it · {question.question}
                </Text>
              </View>
            ) : (
              <>
                <Text
                  accessibilityRole="header"
                  onLayout={({ nativeEvent: { layout: bounds } }) =>
                    setQuestionBottom(bounds.y + bounds.height)
                  }
                  style={[styles.question, layout.compact && { fontSize: 20 }]}
                >
                  {question.question}
                </Text>
                <View
                  onLayout={({ nativeEvent: { layout: bounds } }) =>
                    setAnswersHeight(bounds.height)
                  }
                  style={[
                    styles.answers,
                    {
                      marginTop: Math.max(
                        16,
                        (frameHeight - answersHeight) / 2 -
                          questionBottom -
                          (layout.compact ? 10 : 16),
                      ),
                    },
                  ]}
                >
                  {question.answers.map((answer, i) => (
                    <Pressable
                      key={`${index}-${i}`}
                      accessibilityRole="radio"
                      accessibilityLabel={answer}
                      accessibilityState={{
                        checked: selected === i,
                        disabled: !!feedback,
                      }}
                      disabled={!!feedback}
                      onPress={() => selectAnswer(i)}
                      style={[
                        styles.answer,
                        layout.compact && { padding: 10 },
                        selected === i && styles.selected,
                        question.correctAnswer === i &&
                          feedback &&
                          styles.correct,
                        selected === i && feedback === 'wrong' && styles.wrong,
                      ]}
                    >
                      <Text style={styles.answerText}>
                        {String.fromCharCode(65 + i)}. {answer}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {feedback && (
                  <View accessibilityRole="alert">
                    <Text style={styles.caption}>
                      {quizFeedback(feedback, question)}
                    </Text>
                    {!!question.explanation && (
                      <Text style={styles.caption}>{question.explanation}</Text>
                    )}
                  </View>
                )}
              </>
            )}
          </ScrollView>
          {!layout.wide && !finished && (
            <View pointerEvents="box-none" style={styles.tabletFooter}>
              {tabletNext}
            </View>
          )}
          {finished && <QuizConfetti width={frameWidth} height={frameHeight} />}
        </View>
        {layout.wide && (
          <View style={[styles.controls, { height: frameHeight }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exit quiz"
              onPress={exit}
              style={styles.close}
            >
              <Icon name="close" size={26} />
            </Pressable>
            <ScrollView
              style={{ width: '100%', flex: 1 }}
              contentContainerStyle={[
                styles.storyCard,
                layout.compact && { gap: 12, paddingVertical: 8 },
              ]}
            >
              {coverUrl && (
                <Image
                  source={coverUrl}
                  contentFit="cover"
                  accessibilityLabel={`${title} cover`}
                  style={[styles.thumbnail, { maxHeight: frameHeight * 0.32 }]}
                />
              )}
              <Text
                style={[styles.storyTitle, layout.compact && { fontSize: 20 }]}
              >
                {title}
              </Text>
              <View
                accessibilityLabel={
                  finished
                    ? 'Quiz complete'
                    : `Question ${index + 1} of ${questions.length}`
                }
                style={styles.progress}
              >
                {questions.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.dot,
                      i < index && styles.completedDot,
                      i === index && styles.currentDot,
                    ]}
                  />
                ))}
              </View>
              {!finished && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={nextLabel}
                  disabled={nextDisabled}
                  onPress={next}
                  style={[
                    styles.button,
                    styles.next,
                    nextDisabled && styles.nextDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.buttonText,
                      { fontSize: layout.compact ? 20 : 24 },
                    ]}
                  >
                    {nextLabel} →
                  </Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
}
