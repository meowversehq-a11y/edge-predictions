import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useApp } from '../state';
import { useTheme } from '../ui/theme';

const BITS = ['🎉', '✨', '⭐', '🎊', '✨', '🎉', '⭐', '✨'];
export default function Intro() {
  const t = useTheme();
  const { update } = useApp();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 1400, useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 1400, useNativeDriver: true })])).start(); }, [a]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: t.bg }}>
      {BITS.map((b, i) => <Text key={i} style={{ position: 'absolute', fontSize: 22, left: `${(i * 37) % 90}%`, top: `${8 + ((i * 23) % 40)}%`, opacity: 0.8 }}>{b}</Text>)}
      <View style={{ position: 'absolute', width: 340, height: 340, borderRadius: 170, backgroundColor: t.accent, opacity: 0.07 }} />
      <Animated.Text style={{ fontSize: 110, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [6, -10] }) }] }}>🏆</Animated.Text>
      <Text style={{ color: t.text, fontSize: 32, fontWeight: '900', textAlign: 'center', marginTop: 18 }}>Your Prediction{'\n'}is Ready!</Text>
      <Text style={{ color: t.dim, textAlign: 'center', marginTop: 10, fontSize: 16 }}>Make smarter decisions with Football <Text style={{ color: t.accent, fontWeight: '900' }}>AI</Text></Text>
      <Pressable onPress={() => update({ seenIntro: true })} style={{ backgroundColor: t.accent, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 40, marginTop: 36 }}>
        <Text style={{ color: t.on, fontWeight: '900', fontSize: 17 }}>Start Exploring →</Text>
      </Pressable>
    </View>
  );
}
