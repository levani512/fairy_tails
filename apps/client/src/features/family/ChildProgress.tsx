import { Text } from '../../Storybook';
import React from 'react';
import { View } from 'react-native';
import {
  childStats,
  attemptScore,
  type Child,
  type Family,
} from '../../../../../packages/shared/src/family';
import { s } from './styles';
import { languages } from './languageOptions';

export function ChildProgress({
  viewed,
  family,
}: {
  viewed: Child;
  family: Family;
}) {
  const attempts = family.attempts
    .filter((a) => a.childId === viewed?.id)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const stats = childStats(attempts);

  return (
    <View style={s.card}>
      <Text style={s.heading}>
        {viewed.icon} {viewed.name}’s progress
      </Text>
      <Text style={s.muted}>
        Age {viewed.age} ·{' '}
        {viewed.interests.join(', ') || 'No interests selected'}
      </Text>
      <View style={s.row}>
        {[
          [stats.quizzes, 'Quizzes completed'],
          [stats.stories, 'Stories explored'],
          [
            stats.accuracy === null ? '—' : `${stats.accuracy}%`,
            'Answer accuracy',
          ],
        ].map(([value, label]) => (
          <View key={label} style={s.stat}>
            <Text style={s.statValue}>{value}</Text>
            <Text style={s.muted}>{label}</Text>
          </View>
        ))}
      </View>
      <Text style={s.muted}>
        Accuracy uses multiple-choice answers only. Open-ended questions
        encourage discussion and are not scored. Every completed retry is a
        separate attempt.
      </Text>
      {!attempts.length ? (
        <Text style={s.body}>
          No completed quizzes yet. Select this profile, then take a story quiz
          to see progress here.
        </Text>
      ) : (
        <>
          <Text style={s.label}>Results by story</Text>
          {[...new Set(attempts.map((a) => a.storyId))].map((id) => {
            const list = attempts.filter((a) => a.storyId === id),
              scored = list.map(attemptScore),
              latest = scored[0],
              first = scored[scored.length - 1];
            const percentages = scored
              .map((s) => s.percent)
              .filter((p): p is number => p !== null);
            return (
              <View key={id} style={s.result}>
                <Text style={s.label}>{list[0].storyTitle}</Text>
                <Text style={s.body}>
                  {list.length} attempt
                  {list.length === 1 ? '' : 's'} · Latest:{' '}
                  {latest.percent === null
                    ? 'Open-ended'
                    : `${latest.correct}/${latest.total}`}{' '}
                  · Best:{' '}
                  {percentages.length ? `${Math.max(...percentages)}%` : '—'}
                </Text>
                {first.percent !== null &&
                  latest.percent !== null &&
                  list.length > 1 && (
                    <Text style={s.muted}>
                      First {first.percent}% → Latest {latest.percent}%
                    </Text>
                  )}
                <View style={s.track}>
                  <View
                    style={[s.fill, { width: `${latest.percent ?? 0}%` }]}
                  />
                </View>
              </View>
            );
          })}
          <Text style={s.label}>Recent quizzes</Text>
          {attempts.slice(0, 10).map((attempt) => {
            const score = attemptScore(attempt);
            return (
              <View key={attempt.id} style={s.result}>
                <Text style={s.label}>{attempt.storyTitle}</Text>
                <Text style={s.muted}>
                  {new Date(attempt.completedAt).toLocaleString()} ·{' '}
                  {languages[attempt.language]} ·{' '}
                  {score.total
                    ? `${score.correct}/${score.total} correct`
                    : 'Open-ended discussion'}
                </Text>
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}
