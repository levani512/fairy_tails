import { Text, TextInput } from '../../Storybook';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../components';
import { s } from './styles';

export function ParentGate({ onUnlock }: { onUnlock: () => void }) {
  const [challenge] = useState(() => ({
    a: 3 + Math.floor(Math.random() * 7),
    b: 3 + Math.floor(Math.random() * 7),
  }));
  const [answer, setAnswer] = useState(''),
    [gateError, setGateError] = useState('');

  function checkAnswer() {
    if (Number(answer) === challenge.a * challenge.b) onUnlock();
    else setGateError('Try that calculation again.');
  }
  return (
    <View style={s.card}>
      <Text style={s.heading}>A moment for grown-ups</Text>
      <Text style={s.body}>
        What is {challenge.a} × {challenge.b}?
      </Text>
      <TextInput
        accessibilityLabel="Parent gate answer"
        keyboardType="number-pad"
        value={answer}
        onChangeText={setAnswer}
        style={s.input}

        onSubmitEditing={checkAnswer}
      />
      {!!gateError && <Text style={s.error}>{gateError}</Text>}

      <Button onPress={checkAnswer}>Continue</Button>
    </View>
  );
}
