import type { Transition, Variants } from 'motion/react';

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_DURATION = {
  fast: 0.14,
  base: 0.2,
  modal: 0.22,
  sheet: 0.26,
  success: 0.34,
} as const;

export const transitionBase: Transition = {
  duration: MOTION_DURATION.base,
  ease: MOTION_EASE,
};

export const transitionModal: Transition = {
  duration: MOTION_DURATION.modal,
  ease: MOTION_EASE,
};

export const transitionPopover: Transition = {
  duration: MOTION_DURATION.fast,
  ease: MOTION_EASE,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: transitionBase },
};

export const cardGridVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.04,
    },
  },
};

export const cardItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: transitionBase },
};

export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: MOTION_DURATION.fast } },
  exit: { opacity: 0, transition: { duration: MOTION_DURATION.fast } },
};

export const dialogPanelVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: transitionModal },
  exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: MOTION_DURATION.fast } },
};

export const popoverVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: transitionPopover },
  exit: { opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.1 } },
};
