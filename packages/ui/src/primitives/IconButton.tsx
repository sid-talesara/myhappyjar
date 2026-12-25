import React from 'react';
import { View, type PressableProps, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Sketch, type DrawingName } from '../sketch';
import { Press } from './Press';

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: DrawingName;
  /** Icon size — default 24 */
  size?: number;
  /** Icon color — defaults to ink */
  color?: string;
  style?: ViewStyle;
}

/** One of the pen drawings in a 44pt tap target. */
export function IconButton({ icon, size = 24, color, style, disabled, onPress, ...props }: IconButtonProps) {
  const { colors } = useTheme();
  const iconColor = color ?? colors.ink;

  const containerStyle: ViewStyle = {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...style,
  };

  return (
    <Press
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      give={0.9}
      disabled={disabled}
      style={containerStyle}
      {...props}
      onPress={onPress}
    >
      <View style={disabled && { opacity: 0.4 }}>
        <Sketch name={icon} size={size} color={iconColor} />
      </View>
    </Press>
  );
}
