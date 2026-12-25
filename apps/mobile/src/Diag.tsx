import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GLView } from 'expo-gl';
import { JarCanvas } from './features/jar/components/JarCanvas';

const lines: string[] = [];
export const say = (line: string) => {
  lines.push(line);
};

function Plain({ msaa, color }: { msaa: number; color: [number, number, number] }) {
  return (
    <GLView
      style={{ width: 60, height: 60 }}
      msaaSamples={msaa}
      onContextCreate={(gl) => {
        say(`plain${msaa} ${gl.drawingBufferWidth} ${gl.getParameter(gl.VERSION)} ${gl.getParameter(gl.RENDERER)}`);
        gl.clearColor(...color, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const px = new Uint8Array(4);
        gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        say(`plain${msaa} err ${gl.getError()} px ${px.join()}`);
        gl.endFrameEXP();
      }}
    />
  );
}

export function Diag() {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={styles.box} pointerEvents="none">
      <View style={{ flexDirection: 'row' }}>
        <Plain msaa={0} color={[1, 0, 0]} />
        <Plain msaa={4} color={[0, 0, 1]} />
        <View style={{ width: 90, height: 130, backgroundColor: '#fff' }}>
          <JarCanvas
            onReady={(p) => {
              p.scene.setYear(2026);
              p.paint({ width: 90, height: 130, layout: { centerX: 45, bottom: 120, height: 95 }, spin: 0, tilt: 0 });
              say('corner jar painted');
            }}
            onUnavailable={() => say('corner jar unavailable')}
          />
        </View>
      </View>
      <Text style={{ fontSize: 9, color: '#000', backgroundColor: '#ffffffcc' }}>{lines.slice(-22).join('\n')}</Text>
    </View>
  );
}
const styles = StyleSheet.create({ box: { position: 'absolute', top: 60, left: 4, right: 4 } });
