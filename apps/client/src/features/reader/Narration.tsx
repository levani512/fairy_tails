import { useReaderDimensions } from '../../ReaderSafeArea';
import { Text } from '../../Storybook';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text as NativeText, ScrollView } from 'react-native';
import type { Page } from '../../../../../packages/shared/src/index';
import {
  activeWord,
  textSegments,
} from '../../../../../packages/story-player/src/index';
import { colors as c } from '../../theme';

export function NarrationText({
  page,
  position,
  activeWordRef,
}: {
  page: Page;
  position: number;
  activeWordRef?: React.Ref<React.ComponentRef<typeof NativeText>>;
}) {
  const { height } = useReaderDimensions();
  const segments = useMemo(() => textSegments(page.text, page.timings), [page]),
    index = activeWord(page.timings, position);
  return (
    <Text
      style={{
        fontSize: height < 500 ? 18 : 24,
        lineHeight: height < 500 ? 27 : 36,
        fontWeight: '600',
        color: '#654524',
        textAlign: 'center',
      }}
    >
      {segments.map((part, i) => (
        <NativeText
          key={i}
          ref={
            part.index >= 0 && part.index === index ? activeWordRef : undefined
          }
          style={
            part.index >= 0 && part.index === index
              ? { backgroundColor: '#F6D58C', color: '#263F36' }
              : undefined
          }
        >
          {part.text}
        </NativeText>
      ))}
    </Text>
  );
}

export function NarrationViewport({
  page,
  position,
  enabled,
  width,
  compact = false,
  flush = false,
}: {
  page: Page;
  position: number;
  enabled: boolean;
  width: number | '100%';
  compact?: boolean;
  flush?: boolean;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const content = useRef<React.ComponentRef<typeof View>>(null);
  const word = useRef<React.ComponentRef<typeof NativeText>>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = useState(0);
  const offset = useRef(0);
  const index = activeWord(page.timings, position);
  useEffect(() => {
    if (!enabled || index < 0 || !viewport.height) return;
    const frame = requestAnimationFrame(() => {
      if (!word.current || !content.current) return;
      word.current.measureLayout(
        content.current,
        (_x, y, _w, height) => {
          // Move only when the spoken line approaches the clipped edge.
          const top = offset.current + 12;
          const bottom = offset.current + viewport.height - 24;
          if (y < top || y + height > bottom) {
            const target = Math.max(
              0,
              Math.min(
                contentHeight - viewport.height,
                y - viewport.height * 0.25,
              ),
            );
            offset.current = target;
            scroll.current?.scrollTo({ y: target, animated: true });
          }
        },
        () => {},
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [index, enabled, viewport, contentHeight]);
  return (
    <View
      style={{
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        width,
        alignSelf: 'center',
        marginTop: flush ? 0 : 12,
        marginBottom: flush ? 0 : 4,
        borderRadius: compact ? 18 : 24,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: '#FFFCF5D9',
        boxShadow: '0px 2px 4px #62421D10',
      }}
    >
      <ScrollView
        ref={scroll}
        testID="narration-viewport"
        accessibilityLabel="Narration text"
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        scrollEnabled
        showsVerticalScrollIndicator
        onLayout={(event) => setViewport(event.nativeEvent.layout)}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
      >
        <View
          ref={content}
          onLayout={(event) =>
            setContentHeight(event.nativeEvent.layout.height)
          }
          style={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingHorizontal: compact ? 12 : 24,
            paddingVertical: 14,
          }}
        >
          <NarrationText
            page={page}
            position={enabled ? position : -1}
            activeWordRef={word}
          />
        </View>
      </ScrollView>
    </View>
  );
}
