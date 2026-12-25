import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { Press, Sketch, SketchBox, Text, colors } from '@myhappyjar/ui'
import { PhotoPrint } from '../../../components/PhotoPrint'
import { Settle } from '../../../components/Settle'
import { VoicePlayer, formatSeconds } from '../../../components/VoicePlayer'
import { CHALK, QUIET_CHALK } from '../../../theme/lamp'
import type { Attaching } from '../../add-note/hooks/useAttaching'
import { CameraBody } from '../../camera/components/CameraBody'
import { CHIN, HEAD } from '../../camera/layout'

const BODY = 300
const RIM = 24
const VIEW = BODY - RIM * 2
const BODY_HEIGHT = HEAD + VIEW + CHIN
const nothing = () => {}

interface MoreThanWordsProps {
  /** How tall the camera is drawn. */
  tall: number
  photo: string | null
  voice: string | null
  attaching: Attaching
  onCamera: () => void
  onRemovePhoto: () => void
  onRemoveVoice: () => void
}

/** A camera and a voice recorder, lying next to the note. Either can be picked up, or neither. */
export function MoreThanWords({
  tall,
  photo,
  voice,
  attaching,
  onCamera,
  onRemovePhoto,
  onRemoveVoice,
}: MoreThanWordsProps) {
  const { recording, seconds, startRecording, stopRecording } = attaching
  return (
    <View style={[styles.table, { minHeight: tall + 40 }]}>
      <View style={styles.place}>
        {photo ? (
          <PhotoPrint
            key={photo}
            source={photo}
            accessibilityLabel="Your photo"
            landing
            onRemove={onRemovePhoto}
            style={[styles.print, { width: tall * 0.86 }]}
          />
        ) : (
          <Settle delay={350}>
            <Press
              onPress={onCamera}
              disabled={recording}
              style={styles.thing}
              accessibilityRole="button"
              accessibilityLabel="Take a picture"
            >
              <LittleCamera tall={tall} />
              <Text variant="handwritten" color={CHALK}>
                Take a picture
              </Text>
            </Press>
          </Settle>
        )}
      </View>
      <View style={styles.place}>
        {voice ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.kept}>
            <SketchBox fill={colors.bg} radius={8} seed={2} style={styles.voice}>
              <VoicePlayer key={voice} source={voice} />
            </SketchBox>
            <Press onPress={onRemoveVoice} style={styles.remove} accessibilityRole="button">
              <Text variant="caption" color={QUIET_CHALK} style={styles.underlined}>
                Remove recording
              </Text>
            </Press>
          </Animated.View>
        ) : (
          <Settle delay={350} order={1}>
            <Press
              onPress={() => void (recording ? stopRecording() : startRecording())}
              style={styles.thing}
              accessibilityRole="button"
              accessibilityLabel={recording ? 'Stop recording' : 'Say it'}
            >
              <Recorder tall={tall * 0.9} recording={recording} />
              <Text variant="handwritten" color={CHALK}>
                {recording ? `${formatSeconds(seconds)}, tap to stop` : 'Say it'}
              </Text>
            </Press>
          </Settle>
        )}
      </View>
    </View>
  )
}

/** The instant camera as it looks from further away. Its strap is cut off at the edge. */
function LittleCamera({ tall }: { tall: number }) {
  const scale = tall / BODY_HEIGHT
  return (
    <View
      style={[styles.camera, { width: BODY * scale, height: tall }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.cameraFull, { transform: [{ scale }] }]}>
        <View style={styles.lens} />
        <CameraBody
          width={BODY}
          height={BODY_HEIGHT}
          rim={RIM}
          view={VIEW}
          flash={false}
          hasFlash
          canShoot
          onFlash={nothing}
          onTurn={nothing}
          onLibrary={nothing}
          onShoot={nothing}
        />
      </View>
    </View>
  )
}

function Recorder({ tall, recording }: { tall: number; recording: boolean }) {
  const reducedMotion = useReducedMotion()
  const light = useSharedValue(1)
  useEffect(() => {
    light.value = recording && !reducedMotion ? withRepeat(withTiming(0.35, { duration: 600 }), -1, true) : 1
  }, [light, recording, reducedMotion])
  const blinking = useAnimatedStyle(() => ({ opacity: light.value }))
  const button = tall * 0.25
  return (
    <SketchBox
      fill={colors.noteColors.dusk}
      line={colors.ink}
      radius={18}
      seed={5}
      style={[styles.recorder, { width: tall * 0.72, height: tall }]}
    >
      <Sketch name="microphone" size={tall * 0.44} wash={colors.bg} />
      <Animated.View style={blinking}>
        <SketchBox
          fill={colors.accentWarm}
          line={colors.ink}
          radius={recording ? 6 : button / 2}
          seed={3}
          style={{ width: button, height: button }}
        />
      </Animated.View>
    </SketchBox>
  )
}

const styles = StyleSheet.create({
  table: { flexDirection: 'row', gap: 16 },
  place: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thing: { alignItems: 'center', gap: 8 },
  print: { marginVertical: 0 },
  kept: { alignSelf: 'stretch', alignItems: 'center' },
  voice: { alignSelf: 'stretch', paddingHorizontal: 12 },
  remove: { minHeight: 44, justifyContent: 'center' },
  underlined: { textDecorationLine: 'underline' },
  camera: { transform: [{ rotate: '-5deg' }] },
  cameraFull: {
    width: BODY,
    height: BODY_HEIGHT,
    overflow: 'hidden',
    transformOrigin: 'top left',
  },
  lens: {
    position: 'absolute',
    left: RIM,
    top: HEAD,
    width: VIEW,
    height: VIEW,
    backgroundColor: '#55665F',
  },
  recorder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    transform: [{ rotate: '4deg' }],
  },
})
