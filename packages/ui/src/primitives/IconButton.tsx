import React from 'react';
import { TouchableOpacity, ViewStyle, TouchableOpacityProps } from 'react-native';
import { useTheme } from '../theme';
import { Sketch, type DrawingName } from '../sketch';
import { controlPressed } from '../pressed';

export interface IconButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  icon: DrawingName;
  /** Icon size — default 24 */
  size?: number;
  /** Icon color — defaults to ink */
  color?: string;
  style?: ViewStyle;
}

/** One of the pen drawings in a 44pt tap target. */
export function IconButton({
  icon,
  size = 24,
  color,
  style,
  disabled,
  onPress,
  ...props
}: IconButtonProps) {
  const { colors } = useTheme();
  const iconColor = color ?? colors.ink;

  const containerStyle: ViewStyle = {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: disabled ? 0.4 : 1,
    ...style,
  };

  return (
    <TouchableOpacity
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      activeOpacity={0.6}
      disabled={disabled}
      style={containerStyle}
      {...props}
      onPress={(event) => {
        controlPressed();
        onPress?.(event);
      }}
    >
      <Sketch name={icon} size={size} color={iconColor} />
    </TouchableOpacity>
  );
}
