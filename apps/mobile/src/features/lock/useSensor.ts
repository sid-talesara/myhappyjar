import { useEffect, useState } from 'react';
import { readSensor, type Sensor } from './phoneLock';

export function useSensor(): Sensor | null {
  const [sensor, setSensor] = useState<Sensor | null>(null);
  useEffect(() => {
    void readSensor().then(setSensor);
  }, []);
  return sensor;
}
