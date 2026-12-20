import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, AccessibilityInfo } from 'react-native';
import type { Preview } from '../../../../../packages/shared/src/index';

export function useSheetAnimation(
  selected: Preview | null,
  onDismiss: () => void,
  clearError: () => void,
) {
  const popupScale = useRef(new Animated.Value(0.88)).current;
  const popupOpacity = useRef(new Animated.Value(0)).current;
  const popupClosing = useRef(false);
  const reducedPopupMotion = useRef(false);
  const closeStoryPopup = () => {
    if (popupClosing.current || !selected) return;
    popupClosing.current = true;
    popupScale.stopAnimation();
    popupOpacity.stopAnimation();
    Animated.parallel([
      Animated.timing(popupOpacity, {
        toValue: 0,
        duration: reducedPopupMotion.current ? 0 : 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(popupScale, {
        toValue: reducedPopupMotion.current ? 1 : 0.97,
        duration: reducedPopupMotion.current ? 0 : 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(({ finished }) => {
      if (finished) onDismiss();
    });
  };
  useEffect(() => {
    let active = true;
    popupClosing.current = false;
    popupScale.stopAnimation();
    popupOpacity.stopAnimation();
    popupScale.setValue(0.88);
    popupOpacity.setValue(0);
    if (selected) {
      clearError();
      void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
        if (!active || popupClosing.current) return;
        reducedPopupMotion.current = reduced;
        if (reduced) {
          popupScale.setValue(1);
          popupOpacity.setValue(1);
        } else
          Animated.parallel([
            Animated.timing(popupScale, {
              toValue: 1,
              duration: 250,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: Platform.OS !== 'web',
            }),
            Animated.timing(popupOpacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: Platform.OS !== 'web',
            }),
          ]).start();
      });
    }
    return () => {
      active = false;
      popupScale.stopAnimation();
      popupOpacity.stopAnimation();
    };
  }, [selected?.id, popupScale]);

  return { popupScale, popupOpacity, closeStoryPopup };
}
