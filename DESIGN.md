---
name: TutorBridge
description: A warm, legible workspace for tutoring in Vietnam
colors:
  surface: "#ffffff"
  info: "#1d4ed8"
  info-bg: "#ebf3ff"
  info-line: "#bfd7ff"
  error-bg: "#fff0ef"
  error-line: "#edc6c2"
  success-bg: "#e9f5ed"
  success-line: "#bbdecb"
  warning: "#805400"
  warning-bg: "#fff7dc"
  warning-line: "#e8c76e"
  ink: "#1d2943"
  muted: "#46526a"
  paper: "#fbf4e8"
  warm: "#f2dea0"
  hero-gold: "#f8df91"
  market: "#f6f8fc"
  orbit: "#ebcf80"
  gold-line: "#d5bf87"
  accent: "#214aa5"
  accent-hover: "#16387d"
  line: "#d4dbe8"
  soft: "#edf0f8"
  sage: "#e5edf8"
  error: "#8a242b"
  success: "#21573f"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "56px"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.48
  label:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.5
rounded:
  control: "10px"
  card: "18px"
  dialog: "24px"
  pill: "999px"
  xl: "12px"
  lg: "8px"
spacing:
  unit: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "7px 14px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "7px 14px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "7px 14px"
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "7px 14px"
  password-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "8px 48px 8px 14px"
  area-link:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
  badge-info:
    backgroundColor: "{colors.info-bg}"
    textColor: "{colors.info}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  badge-success:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: TutorBridge

## Overview

**Creative North Star: "The Tutoring Desk"**

Use the gold desk banner and raised search panel. Hide the desk below 16 rem. Below 12 rem, show a search label and wrap filter values. Keep privacy hints visible.

For guests and learners, use a 240 px rail when the viewport is at least 1024 px and the directory has at least 58 rem. Show up to six 3:4 portraits in two columns under a blue heading with n/6, separate from the matching total. Keep the rail 76 px from the top at heights of 620 px or more. On shorter screens let it scroll. In narrow layouts wrap portraits below search. Keep one Đặt lại bộ lọc button to the right of applied criteria.

For tutors, offer applications and profile links. Keep class cards 16 px below the raised panel. Use the same five live filters and reset as /classes. Reserve the Bảng tin lớp title for /classes.

**Key Characteristics:**
- Cream paper and white cards
- Clear Vietnamese labels
- Restrained motion

## Components

Use [shared controls](src/frontend/src/components/ui/), [CSS](src/frontend/src/app/globals.css) and [UI standards](docs/analysis-and-design/shared-ui-ux-guidelines.md) for tokens, states and motion.

## Do's and Don'ts

### Do:
- **Do** test 320, 390, 768, 1024, 1280, 1440 and 1920 px at 100% and 200% text.
- **Do** keep contrast at least 4.5:1, or 3:1 for large text.
- **Do** check keyboard, loading, empty, error and long content.

### Don't:
- **Don't** rely on color alone.
- **Don't** duplicate the shell or obscure focus.
- **Don't** delay input or exceed 300 ms for functional motion.
