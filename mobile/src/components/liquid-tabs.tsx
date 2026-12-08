import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Frost } from '@/components/glass';
import { brand, font } from '@/lib/brand';
import { useReduceMotion } from '@/lib/motion';

type Option<T extends string> = { value: T; label: string; count?: number };
type Box = { x: number; w: number };

/**
 * Liquid-glass tab switch (Dec 8, user: "the same effect as the bottom menu" for All courses / My courses / More
 * courses and Overview / My notes / Questions / Files). A frosted track with one clear glass bubble behind the open
 * tab. On a change the bubble springs to the new tab and fits its width; on the way it stretches wide and a little
 * flat, then wobbles back into shape (the same squash-and-stretch as the bottom menu), and the words it passes grow
 * slightly, like a lens. `equal` = tabs share the width (Segmented); otherwise they size to their words and the row
 * scrolls sideways (Tabs). Layout values run on the JS driver (one small view); reduced motion jumps straight there.
 */
export function LiquidTabs<T extends string>({ value, options, onChange, equal }: { value: T; options: Option<T>[]; onChange: (v: T) => void; equal?: boolean }) {
  const reduce = useReduceMotion();
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const left = useState(() => new Animated.Value(0))[0];
  const width = useState(() => new Animated.Value(0))[0];
  const stretch = useState(() => new Animated.Value(0))[0];
  const placed = useRef(false);
  const lastIndex = useRef(-1);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const index = options.findIndex((o) => o.value === value);
  const target = boxes[value];

  useEffect(() => {
    if (!target) return;
    const from = lastIndex.current;
    lastIndex.current = index;
    // First placement (and reduced motion): no travel, just be there
    if (!placed.current || reduce) {
      placed.current = true;
      left.setValue(target.x);
      width.setValue(target.w);
      return;
    }
    const dist = Math.max(1, Math.abs(index - from));
    left.stopAnimation();
    width.stopAnimation();
    stretch.stopAnimation();
    Animated.parallel([
      Animated.spring(left, { toValue: target.x, damping: 14, stiffness: 150, mass: 0.9, useNativeDriver: false }),
      Animated.spring(width, { toValue: target.w, damping: 16, stiffness: 160, mass: 0.9, useNativeDriver: false }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: Math.min(1, 0.55 + dist * 0.18), duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.spring(stretch, { toValue: 0, damping: 5, stiffness: 160, mass: 0.7, useNativeDriver: false }),
      ]),
    ]).start();
    // Keep the open tab in view when the row scrolls
    if (!equal) scroller.current?.scrollTo({ x: Math.max(0, target.x - 24), animated: !reduce });
  }, [index, target?.x, target?.w, reduce, left, width, stretch, equal]); // eslint-disable-line react-hooks/exhaustive-deps

  const center = Animated.add(left, Animated.multiply(width, 0.5));
  const ready = !!target;

  const row = (
    <View style={[styles.row, equal && { flex: 1 }]}>
      {/* The glass bubble, under the words */}
      {ready ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bubbleSlot,
            {
              left,
              width,
              transform: [
                { scale: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
                { scaleX: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) },
                { scaleY: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) },
              ],
            },
          ]}
        >
          <View style={styles.bubble}>
            <LinearGradient colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']} locations={[0, 0.4, 0.7]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.7)']} style={styles.bubbleRim} />
            <View style={styles.bubbleGlint} />
          </View>
        </Animated.View>
      ) : null}

      {options.map((o) => {
        const on = o.value === value;
        const b = boxes[o.value];
        // Lens: the word grows while the bubble's middle passes over it
        const lens = b && ready ? center.interpolate({ inputRange: [b.x - b.w * 0.6, b.x + b.w / 2, b.x + b.w * 1.6], outputRange: [1, 1.07, 1], extrapolate: 'clamp' }) : 1;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            onLayout={(e) => {
              const { x, width: w } = e.nativeEvent.layout;
              setBoxes((prev) => (prev[o.value]?.x === x && prev[o.value]?.w === w ? prev : { ...prev, [o.value]: { x, w } }));
            }}
            style={[styles.item, equal && styles.itemEqual]}
          >
            <Animated.Text style={[styles.text, on && styles.textOn, { transform: [{ scale: lens }] }]} numberOfLines={1}>
              {o.label}
              {o.count !== undefined ? <Text style={[styles.count, on && { color: brand.accent }]}>{`  ${o.count}`}</Text> : null}
            </Animated.Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Frost style={styles.track}>
      <View style={styles.trackShine} pointerEvents="none" />
      {equal ? (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
          {row}
        </View>
      ) : (
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist">
          {row}
        </ScrollView>
      )}
    </Frost>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: 20, padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.9), 0px 8px 20px -12px rgba(90,30,20,0.25)' },
  trackShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%', backgroundColor: 'rgba(255,255,255,0.18)' },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 2 },
  item: { minHeight: 42, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  // Equal tabs share the width, so they keep only a little side room (else "More courses 1" gets cut)
  itemEqual: { flex: 1, paddingHorizontal: 4 },
  text: { fontFamily: font.medium, fontSize: 15, color: brand.muted },
  textOn: { fontFamily: font.bold, color: brand.ink },
  count: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  bubbleSlot: { position: 'absolute', top: 0, bottom: 0 },
  bubble: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,1)',
    boxShadow: 'inset 0px 0px 10px rgba(255,255,255,0.8), inset 0px -3px 8px rgba(227,38,47,0.10), 0px 6px 14px -6px rgba(227,38,47,0.45), 0px 2px 5px rgba(80,30,20,0.10)',
  },
  bubbleRim: { position: 'absolute', left: 6, right: 6, bottom: 0, height: '40%' },
  bubbleGlint: { position: 'absolute', top: 4, left: 10, width: 14, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.95)', transform: [{ rotate: '-12deg' }] },
});

