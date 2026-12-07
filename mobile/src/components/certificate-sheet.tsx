import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import QRCode from 'qrcode';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Polygon, Stop, LinearGradient as SvgGradient, Text as SvgText } from 'react-native-svg';

/**
 * The certificate itself, drawn like the website's certificate-sheet.tsx and the Laravel verify page: ivory paper,
 * a dark outer line and a gold inner line with gold corner diamonds, a faint logo watermark, the serif title, the
 * name in deep red italic, then Bobby Singh's signature, the gold KAP seal, the date, the ID and a QR code to verify.
 * Always in English. A4 landscape; every size is a share of the width (u = 1% of it), like the web's cqw units.
 */
const GOLD = '#a8823a';
const INK = '#191714';
const RED = '#8f1a20';
const MUTED = '#6b665e';
const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

export type SheetProps = { name: string; course: string; batch: string | null; issuedAt: string; code: string; verifyUrl: string };

export function CertificateSheet({ name, course, batch, issuedAt, code, verifyUrl }: SheetProps) {
  const [w, setW] = useState(0);
  const u = w / 100;
  const issued = new Date(issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const nameSize = name.length > 30 ? 3.6 : name.length > 22 ? 4.4 : 5.4;

  return (
    <View accessibilityLabel={`Certificate of completion: ${name}, ${course}`} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={styles.paper}>
      <LinearGradient colors={['#fffdf8', '#fbf8f2', '#f3ede2']} locations={[0, 0.55, 1]} start={{ x: 0.5, y: 0.3 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {w > 0 ? (
        <>
          <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" style={{ position: 'absolute', left: 33 * u, top: 52 * 0.707 * u - 17 * u, width: 34 * u, height: 34 * u, opacity: 0.035 }} />
          <View style={[styles.abs, { top: 1.7 * u, left: 1.7 * u, right: 1.7 * u, bottom: 1.7 * u, borderWidth: Math.max(1, 0.14 * u), borderColor: INK }]} />
          <View style={[styles.abs, { top: 2.5 * u, left: 2.5 * u, right: 2.5 * u, bottom: 2.5 * u, borderWidth: Math.max(0.5, 0.07 * u), borderColor: GOLD }]} />
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
            <View
              key={c}
              style={[
                styles.abs,
                {
                  width: 0.9 * u,
                  height: 0.9 * u,
                  backgroundColor: GOLD,
                  transform: [{ rotate: '45deg' }],
                  [c[0] === 't' ? 'top' : 'bottom']: 2.5 * u - 0.45 * u,
                  [c[1] === 'l' ? 'left' : 'right']: 2.5 * u - 0.45 * u,
                },
              ]}
            />
          ))}
          <View style={[styles.abs, { top: 2.5 * u, left: 42 * u, width: 16 * u, height: 0.35 * u, backgroundColor: RED }]} />

          <View style={[styles.abs, { top: 4.6 * u, left: 7.5 * u, right: 7.5 * u, bottom: 4 * u, alignItems: 'center' }]}>
            <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: 8.6 * u, height: 7 * u }} accessibilityLabel="Red Bean Hospitality" />
            <Text style={{ marginTop: 1.2 * u, color: GOLD, fontSize: 1 * u, letterSpacing: 0.45 * u, fontWeight: '600' }}>KITCHEN AUTO PILOT · RED BEAN HOSPITALITY</Text>
            <Text style={{ marginTop: 0.9 * u, fontFamily: SERIF, fontSize: 6.2 * u, lineHeight: 6.6 * u, color: INK }}>Certificate</Text>
            <Text style={{ marginTop: 0.5 * u, color: MUTED, fontSize: 1.2 * u, letterSpacing: 0.75 * u, fontWeight: '500' }}>OF COMPLETION</Text>
            <View style={{ marginTop: 1 * u, flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}>
              <LinearGradient colors={['transparent', GOLD]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 8 * u, height: Math.max(0.5, 0.07 * u) }} />
              <View style={{ width: 0.7 * u, height: 0.7 * u, backgroundColor: GOLD, transform: [{ rotate: '45deg' }] }} />
              <LinearGradient colors={[GOLD, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 8 * u, height: Math.max(0.5, 0.07 * u) }} />
            </View>
            <Text style={{ marginTop: 1.4 * u, color: MUTED, fontSize: 1.4 * u }}>This certificate is proudly presented to</Text>
            <Text numberOfLines={1} style={{ marginTop: 0.5 * u, fontFamily: SERIF, fontStyle: 'italic', color: RED, fontSize: nameSize * u, lineHeight: nameSize * 1.2 * u }}>
              {name}
            </Text>
            <LinearGradient colors={['transparent', GOLD, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ marginTop: 0.6 * u, width: 42 * u, height: Math.max(0.5, 0.08 * u) }} />
            <Text style={{ marginTop: 1.3 * u, color: MUTED, fontSize: 1.4 * u }}>for successfully completing the course</Text>
            <Text style={{ marginTop: 0.4 * u, color: INK, fontSize: 2.3 * u, fontWeight: '600', textAlign: 'center' }}>{course}</Text>
            {batch ? <Text style={{ marginTop: 0.3 * u, color: MUTED, fontSize: 1.2 * u }}>{batch}</Text> : null}

            {/* Footer: signature · seal · date, ID and QR */}
            <View style={{ marginTop: 'auto', width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 3 * u }}>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 2.6 * u, color: INK }}>Bobby Singh</Text>
                <View style={{ marginTop: 0.6 * u, width: 20 * u, height: Math.max(0.5, 0.08 * u), backgroundColor: INK }} />
                <Text style={{ marginTop: 0.6 * u, fontSize: 1.15 * u, fontWeight: '600', color: INK }}>Bobby Singh</Text>
                <Text style={{ fontSize: 1 * u, color: MUTED }}>Managing Director, Red Bean Hospitality</Text>
              </View>
              <Seal width={10.5 * u} />
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1.4 * u }}>
                <View style={{ gap: 0.7 * u }}>
                  <View>
                    <Text style={{ fontSize: 0.85 * u, letterSpacing: 0.15 * u, color: MUTED }}>DATE OF ISSUE</Text>
                    <Text style={{ fontSize: 1.2 * u, fontWeight: '600', color: INK }}>{issued}</Text>
                  </View>
                  <View>
                    <Text style={{ fontSize: 0.85 * u, letterSpacing: 0.15 * u, color: MUTED }}>CERTIFICATE ID</Text>
                    <Text style={{ fontSize: 1.2 * u, fontWeight: '600', color: INK, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) }}>{code}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View style={{ width: 7.4 * u, height: 7.4 * u, padding: 0.4 * u, backgroundColor: '#fff', borderWidth: Math.max(0.5, 0.07 * u), borderColor: GOLD }}>
                    <Qr value={verifyUrl} />
                  </View>
                  <Text style={{ marginTop: 0.4 * u, fontSize: 0.75 * u, letterSpacing: 0.12 * u, color: MUTED }}>SCAN TO VERIFY</Text>
                </View>
              </View>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

/** QR code for the verify link, drawn as one SVG path from the qrcode package's module grid. */
function Qr({ value }: { value: string }) {
  const qr = useMemo(() => {
    try {
      const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
      let d = '';
      for (let r = 0; r < modules.size; r++) for (let c = 0; c < modules.size; c++) if (modules.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
      return { size: modules.size, d };
    } catch {
      return null;
    }
  }, [value]);
  if (!qr) return null;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${qr.size} ${qr.size}`}>
      <Path d={qr.d} fill={INK} />
    </Svg>
  );
}

/** Gold rosette seal with two ribbon tails (same drawing as the website). */
function Seal({ width }: { width: number }) {
  const teeth = 36;
  const pts = Array.from({ length: teeth * 2 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 46;
    const a = (Math.PI * 2 * i) / (teeth * 2) - Math.PI / 2;
    return `${(60 + r * Math.cos(a)).toFixed(2)},${(55 + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  return (
    <Svg width={width} height={width * 1.25} viewBox="0 0 120 150">
      <Defs>
        <SvgGradient id="seal-gold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#d9b866" />
          <Stop offset="0.5" stopColor="#b48a3c" />
          <Stop offset="1" stopColor="#8a6524" />
        </SvgGradient>
      </Defs>
      <Path d="M38 88 L26 146 L42 136 L52 150 L60 96 Z" fill={RED} />
      <Path d="M82 88 L94 146 L78 136 L68 150 L60 96 Z" fill="#6f1418" />
      <Polygon points={pts} fill="url(#seal-gold)" />
      <Circle cx="60" cy="55" r="39" fill="none" stroke="#fff6dc" strokeOpacity={0.7} strokeWidth={1.2} />
      <Circle cx="60" cy="55" r="34" fill="none" stroke="#fff6dc" strokeOpacity={0.45} strokeWidth={0.8} strokeDasharray="1.5 2.5" />
      <SvgText x="60" y="51" textAnchor="middle" fill="#fffaf0" fontFamily="Georgia, serif" fontSize="20" fontWeight="700" letterSpacing="1">
        KAP
      </SvgText>
      <SvgText x="60" y="66" textAnchor="middle" fill="#fffaf0" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="700" letterSpacing="2">
        CERTIFIED
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  paper: { width: '100%', aspectRatio: 297 / 210, overflow: 'hidden', backgroundColor: '#fbf8f2' },
  abs: { position: 'absolute' },
});
