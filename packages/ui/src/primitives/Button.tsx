import React from 'react';
import {
  TouchableOpacity,
  ViewStyle,
  TextStyle,
  TouchableOpacityProps,
} from 'react-native';
import { useTheme } from '../theme';
import { SketchBox, seedFrom } from '../sketch';
import { Text } from './Text';
import { controlPressed } from '../pressed';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  label: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const heightBySize: Record<ButtonSize, number> = {
  sm: 36,
  md: 44,
  lg: 52,
};

const paddingHorizontalBySize: Record<ButtonSize, number> = {
  sm: 12,
  md: 16,
  lg: 20,
};

const fontSizeBySize: Record<ButtonSize, number> = {
  sm: 14,
  md: 16,
  lg: 17,
};

/** The primary outline is the same ink as its fill, only pressed harder. */
const line = { primary: '#93451F', secondary: '#2C231AB0', ghost: undefined } as const;
const fill = { primary: 'accentWarm', secondary: 'paper', ghost: undefined } as const;

/**
 * A button drawn with a pen: a filled shape, and an outline that does not quite match it.
 *
 * - primary    Terracotta, cream label
 * - secondary  Cream, ink label
 * - ghost      Label only
 *
 * At least 44pt tall at every size.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  label,
  style,
  textStyle,
  disabled,
  onPress,
  ...props
}: ButtonProps) {
  const { colors, fontFamilies } = useTheme();

  const containerStyle: ViewStyle = {
    minHeight: Math.max(heightBySize[size], 44),
    paddingHorizontal: paddingHorizontalBySize[size],
    alignItems: 'center',
    justifyContent: 'center',
    opacity: disabled ? 0.5 : 1,
  };

  const resolvedTextStyle: TextStyle = {
    fontSize: fontSizeBySize[size],
    lineHeight: fontSizeBySize[size] * 1.35,
    fontFamily: fontFamilies.sansMedium,
    ...getVariantTextStyle(variant, colors),
  };

  return (
    <TouchableOpacity
      hitSlop={size === 'sm' ? { top: 8, bottom: 8, left: 8, right: 8 } : undefined}
      disabled={disabled}
      activeOpacity={0.75}
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        controlPressed();
        onPress?.(event);
      }}
    >
      <SketchBox
        fill={fill[variant] && colors[fill[variant]]}
        line={line[variant]}
        radius={12}
        seed={seedFrom(label)}
        style={[containerStyle, style]}
      >
        <Text variant="body" style={textStyle ? [resolvedTextStyle, textStyle] : resolvedTextStyle}>
          {label}
        </Text>
      </SketchBox>
    </TouchableOpacity>
  );
}

function getVariantTextStyle(
  variant: ButtonVariant,
  colors: ReturnType<typeof useTheme>['colors'],
): TextStyle {
  switch (variant) {
    case 'primary':
      return { color: colors.paper }; // cream text on terracotta
    case 'secondary':
      return { color: colors.ink };
    case 'ghost':
      return { color: colors.ink };
  }
}
