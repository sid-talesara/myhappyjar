/**
 * An instant camera hanging over the dark table. Press its button and a blank print slides
 * out, the camera is pulled away, and the photo comes up on the print, where another film can
 * be laid over it. Everything happens on the phone, and nothing is kept until the user says so.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Image, Keyboard, Linking, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Button, IconButton, SketchBox, Text, colors } from '@myhappyjar/ui';
import { useScreenSize } from '../../hooks/useScreenSize';
import { showSlip } from '../../components/Slip';
import { ExpoHaptics, touch } from '../../services/haptics';
import { deleteTemporary } from '../../services/media';
import { CHALK, QUIET_CHALK } from '../../theme/lamp';
import { SETTLE_MS, SOFT, SWAP_MS } from '../../theme/motion';
import { CameraBody } from './components/CameraBody';
import { DevelopingPhoto, type DevelopingHandle } from './components/DevelopingPhoto';
import { FilmStrip } from './components/FilmStrip';
import { BLANK } from './darkroom/Darkroom';
import { FILMS, PLAIN } from './darkroom/films';
import { trimPhoto, type Picture } from './darkroom/trim';
import { HEAD, MARGIN, cameraLayout, printSize } from './layout';

const EJECT_MS = 1100;
const TABLE = '#2C231A';

interface InstantCameraProps {
  /** Receives the finished photo, a temporary file. */
  onKeep: (uri: string) => void;
  onClose: () => void;
}

export function InstantCamera({ onKeep, onClose }: InstantCameraProps) {
  const { width, height } = useScreenSize();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const layout = useMemo(
    () => cameraLayout({ width, height, top: insets.top, bottom: Math.max(insets.bottom, 12) }),
    [width, height, insets.top, insets.bottom],
  );

  const camera = useRef<CameraView>(null);
  const developing = useRef<DevelopingHandle>(null);
  const [permission, requestPermission, checkPermission] = useCameraPermissions();
  const [broken, setBroken] = useState(false);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [flash, setFlash] = useState(false);

  /** aiming: the camera is up. printing: a blank print is coming out. print: it lies on the table. */
  const [stage, setStage] = useState<'aiming' | 'printing' | 'print'>('aiming');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [samples, setSamples] = useState<string | null>(null);
  const [canDevelop, setCanDevelop] = useState(true);
  const [film, setFilm] = useState(PLAIN);
  const [keeping, setKeeping] = useState(false);

  // Files this screen made and still owns.
  const mounted = useRef(true);
  const temporary = useRef(new Set<string>());
  const discard = useCallback(() => {
    temporary.current.forEach(deleteTemporary);
    temporary.current.clear();
  }, []);
  useEffect(() => {
    mounted.current = true;
    Keyboard.dismiss();
    return () => {
      mounted.current = false;
      discard();
    };
  }, [discard]);

  const asked = useRef(false);
  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain || asked.current) return;
    asked.current = true;
    void requestPermission();
  }, [permission, requestPermission]);
  // The user may be coming back from the phone's settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkPermission();
    });
    return () => subscription.remove();
  }, [checkPermission]);

  /** 0: inside the camera. 1: hanging out of its slot. */
  const eject = useSharedValue(0);
  /** 0: the camera is in front. 1: it is gone, and the print is in the middle. */
  const settle = useSharedValue(0);
  const lid = useSharedValue(0);
  const gone = useSharedValue(0);

  const develop = async (from: 'camera' | 'library', take: () => Promise<string>) => {
    setStage('printing');
    setSamples(null);
    setCanDevelop(true);
    setFilm(PLAIN);
    // The print starts to come out at once, so the time the phone needs is not spent waiting.
    eject.value = reducedMotion
      ? 1
      : withDelay(180, withTiming(1, { duration: EJECT_MS, easing: Easing.bezier(0.3, 0.1, 0.5, 1) }));
    const out = new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : EJECT_MS + 240));
    let taken: string | null = null;
    try {
      taken = await take();
      const trimmed = await trimPhoto(taken, from);
      temporary.current.add(trimmed.uri);
      await out;
      if (!mounted.current) {
        discard();
        return;
      }
      setPicture(trimmed);
      setStage('print');
      touch();
      settle.value = reducedMotion ? 1 : withSpring(1, { damping: 17, stiffness: 95 });
    } catch {
      await out;
      if (!mounted.current) return;
      eject.value = withTiming(0, { duration: 240 });
      setStage('aiming');
      showSlip('That photo did not come out', 'Please try once more.');
    } finally {
      deleteTemporary(taken);
    }
  };

  const shoot = () => {
    if (stage !== 'aiming' || !ready) return;
    touch(ExpoHaptics.ImpactFeedbackStyle.Medium);
    lid.value = withSequence(withTiming(1, { duration: 60 }), withDelay(130, withTiming(0, { duration: 150 })));
    void develop('camera', async () => {
      const shot = await camera.current!.takePictureAsync({ quality: 0.92, shutterSound: false });
      return shot.uri;
    });
  };

  const choose = async () => {
    if (stage !== 'aiming') return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !mounted.current) return;
      void develop('library', async () => result.assets[0].uri);
    } catch {
      showSlip('That photo could not be opened', 'Try another one.');
    }
  };

  const again = () => {
    if (keeping) return;
    const reset = () => {
      discard();
      setPicture(null);
      setStage('aiming');
      setReady(false);
      eject.value = 0;
      gone.value = 0;
      settle.value = reducedMotion ? 0 : withTiming(0, { duration: 420, easing: SOFT });
    };
    if (reducedMotion) reset();
    else gone.value = withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }, () => runOnJS(reset)());
  };

  const keep = async () => {
    if (keeping || !picture) return;
    setKeeping(true);
    try {
      let uri = picture.uri;
      if (film !== PLAIN && canDevelop) uri = await developing.current!.print(film);
      if (!mounted.current) {
        deleteTemporary(uri);
        return;
      }
      temporary.current.delete(uri);
      onKeep(uri);
    } catch {
      setKeeping(false);
      showSlip('That photo could not be kept', 'Your phone may be low on space. Please try once more.');
    }
  };

  const requestClose = useCallback(() => {
    if (keeping) return;
    if (stage === 'aiming') onClose();
    else if (stage === 'print') {
      showSlip('Leave without this photo?', 'It has not been added to your note yet.', [
        { label: 'Stay here', quiet: true },
        { label: 'Leave it', harm: true, onPress: onClose },
      ]);
    }
  }, [keeping, stage, onClose]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => subscription.remove();
  }, [requestClose]);

  const { camera: body, view, rim } = layout;
  const print = printSize(layout.print, picture ? picture.width / picture.height : 1);
  // Hidden behind the camera's lower half at first, then most of the way out of the slot.
  const inside = body.y + body.height - 30 - print.height;
  const outside = body.y + body.height - 30 - print.height * 0.62;
  const resting = layout.middle - print.height / 2;
  const printing = useAnimatedStyle(() => {
    const from = inside + (outside - inside) * eject.value;
    return {
      opacity: eject.value === 0 ? 0 : 1 - gone.value,
      transform: [
        { translateY: from + (resting - from) * settle.value + gone.value * 90 },
        { rotate: `${-1.6 * settle.value - gone.value * 5}deg` },
      ],
    };
  });
  const hanging = useAnimatedStyle(() => ({
    transform: [
      { translateY: -settle.value * (body.y + body.height + 60) },
      { rotate: `${Math.sin(settle.value * 5) * 1.4}deg` },
    ],
  }));
  const closing = useAnimatedStyle(() => ({ opacity: lid.value }));

  const seeing = Boolean(permission?.granted) && !broken;
  const refused = permission !== null && !permission.granted && (asked.current || !permission.canAskAgain);
  const blind = broken || refused;

  return (
    <Animated.View
      entering={FadeIn.duration(SETTLE_MS)}
      exiting={FadeOut.duration(SWAP_MS)}
      style={styles.table}
      accessibilityViewIsModal
    >
      <StatusBar style="light" />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="lamplight" cx="50%" cy="42%" rx="85%" ry="58%">
            <Stop offset="0" stopColor="#4A3A2A" />
            <Stop offset="1" stopColor="#231A13" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#lamplight)" />
      </Svg>

      <Animated.View
        style={[styles.print, { width: print.width, left: (width - print.width) / 2 }, printing]}
        pointerEvents={stage === 'print' ? 'auto' : 'none'}
      >
        <SketchBox fill="#FBF7EE" radius={4} seed={5} style={{ height: print.height }}>
          <View style={styles.photo}>
            {picture && canDevelop ? (
              <DevelopingPhoto
                ref={developing}
                picture={picture}
                {...print.photo}
                film={film}
                reducedMotion={reducedMotion}
                onFilm={(next) => {
                  if (keeping) return;
                  touch();
                  setFilm(next);
                }}
                onSamples={(uri) => {
                  temporary.current.add(uri);
                  setSamples(uri);
                }}
                onUnavailable={() => setCanDevelop(false)}
              />
            ) : (
              <View style={[print.photo, styles.blank]}>
                {picture && (
                  <Image source={{ uri: picture.uri }} style={StyleSheet.absoluteFill} accessibilityLabel="Your photo" />
                )}
              </View>
            )}
          </View>
        </SketchBox>
      </Animated.View>

      <Animated.View style={[styles.camera, { left: body.x, top: body.y }, hanging]} pointerEvents="box-none">
        <View style={[styles.window, { left: rim + 2, top: HEAD + 2, width: view - 4, height: view - 4 }]}>
          {seeing && stage !== 'print' && (
            // Phones take 3:4 pictures. This shows one whole, and the window its middle.
            <CameraView
              ref={camera}
              style={{ width: view, height: (view * 4) / 3, marginLeft: -2, marginTop: -view / 6 - 2 }}
              ratio="4:3"
              facing={facing}
              mirror={facing === 'front'}
              flash={flash && facing === 'back' ? 'on' : 'off'}
              animateShutter={false}
              onCameraReady={() => setReady(true)}
              onMountError={() => setBroken(true)}
            />
          )}
          {blind && (
            <Text variant="voice" color={CHALK} style={styles.blind}>
              {broken ? 'I can’t open\nmy eye just now.' : 'My eye is\nstill closed.'}
            </Text>
          )}
          <Animated.View style={[styles.lid, closing]} pointerEvents="none" />
        </View>
        <CameraBody
          {...body}
          rim={rim}
          view={view}
          flash={flash}
          hasFlash={facing === 'back'}
          canShoot={seeing && ready && stage === 'aiming'}
          onFlash={() => {
            touch();
            setFlash(!flash);
          }}
          onTurn={() => {
            if (stage !== 'aiming' || !seeing) return;
            touch();
            // It stays ready: iPhones announce that only once, when the camera first opens.
            setFacing(facing === 'back' ? 'front' : 'back');
          }}
          onLibrary={choose}
          onShoot={shoot}
        />
      </Animated.View>

      {stage === 'aiming' && blind && (
        <Animated.View entering={FadeIn.duration(SETTLE_MS)} style={[styles.help, { top: body.y + body.height + 10 }]}>
          <Text variant="caption" color={QUIET_CHALK} style={styles.centered}>
            {broken
              ? 'Another app may be using the camera.\nA photo you already have works too.'
              : 'Camera access is off.\nA photo you already have works too.'}
          </Text>
          {!broken && (
            <Button
              variant="ghost"
              label={permission?.canAskAgain ? 'Allow the camera' : 'Open settings'}
              textStyle={styles.chalk}
              onPress={() => void (permission?.canAskAgain ? requestPermission() : Linking.openSettings())}
            />
          )}
        </Animated.View>
      )}

      {stage === 'print' && (
        <Animated.View
          entering={FadeIn.delay(reducedMotion ? 0 : 420).duration(SETTLE_MS)}
          style={[styles.choices, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}
        >
          {canDevelop && (
            <>
              <Text variant="voice" color={CHALK} style={styles.film}>
                {FILMS[film].name}
              </Text>
              <FilmStrip samples={samples} film={film} onFilm={(next) => !keeping && setFilm(next)} />
            </>
          )}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button size="lg" variant="ghost" label="Take another" textStyle={styles.chalk} onPress={again} />
            </View>
            <View style={styles.action}>
              <Button size="lg" label="Keep it" onPress={keep} disabled={keeping} />
            </View>
          </View>
        </Animated.View>
      )}

      <IconButton
        icon="close"
        color={CHALK}
        onPress={requestClose}
        accessibilityRole="button"
        accessibilityLabel="Close the camera"
        style={{ ...styles.close, top: insets.top + 6 }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  table: { ...StyleSheet.absoluteFillObject, backgroundColor: TABLE, overflow: 'hidden' },
  print: { position: 'absolute', top: 0 },
  photo: { position: 'absolute', top: MARGIN, left: MARGIN },
  blank: { backgroundColor: BLANK },
  camera: { position: 'absolute', transformOrigin: 'top' },
  window: { position: 'absolute', overflow: 'hidden', backgroundColor: '#1B1510', borderRadius: 14 },
  lid: { ...StyleSheet.absoluteFillObject, backgroundColor: '#1B1510' },
  blind: { position: 'absolute', left: 0, right: 0, top: '32%', textAlign: 'center' },
  help: { position: 'absolute', left: 32, right: 32, gap: 2 },
  centered: { textAlign: 'center' },
  chalk: { color: CHALK },
  choices: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 8 },
  film: { textAlign: 'center', fontSize: 24, lineHeight: 36 },
  actions: { flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginTop: 14 },
  action: { flex: 1 },
  close: { position: 'absolute', right: 10 },
});
