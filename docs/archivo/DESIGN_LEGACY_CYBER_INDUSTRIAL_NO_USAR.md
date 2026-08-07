> ⚠️ ARCHIVADO — este NO es el sistema de diseño vigente. Ver CLAUDE.md §1 y src/lib/design-system.ts. Se abandonó esta dirección visual; este archivo se dejó sin borrar por error y probablemente causó que un agente de IA reintrodujera esta estética oscura en la landing pública sin que nadie lo pidiera.

---
name: Anti-Gravity Engineering Terminal
colors:
  background: '#050507'
  surface: '#0c0c0e'
  primary: '#00fff2'
  secondary: '#ff4d00'
  on-surface: '#d4d4d8'
  outline: 'rgba(255, 255, 255, 0.05)'
  accent-cyan: '#00fff2'
  accent-orange: '#ff4d00'
typography:
  display-industrial:
    fontFamily: Outfit
    fontSize: 32px
    fontWeight: '900'
    lineHeight: '1.1'
    letterSpacing: '-0.05em'
  data-mono:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '700'
    lineHeight: '1.4'
    letterSpacing: '0.05em'
  label-caps:
    fontFamily: Inter
    fontSize: 10px
    fontWeight: '900'
    lineHeight: '1'
    letterSpacing: '0.3em'
rounded:
  lg: 24px
  xl: 32px
---

## Brand & Aesthetic: "The Audit Bunker"

This design system is engineered for the **Chilean Industrial Audit Sector**. It targets high-seniority engineers who operate in "Control Room" environments. The aesthetic is **Cyber-Industrial Minimalism**, prioritizing extreme legibility of technical data over consumer-grade whitespace.

### Visual Pillars:
1. **Deep Obsidian Foundation**: A near-black (#050507) background that reduces eye strain in low-light professional environments.
2. **Instrumental Glass**: Surfaces use `backdrop-blur-3xl` and 1px hairlines to simulate hardware control panels.
3. **High-Contrast Telemetry**: Numerical data uses bold weights and wide letter-spacing to ensure no single digit is misread during audits.
4. **SEC Semantic Mapping**: 
   - **Electrical Cyan**: Represents nominal state, power flow, and RIC compliance.
   - **Safety Orange**: Specifically mapped to SEC non-compliance and critical hazards.

## Layout & Components

### The "HUD" Card
Every content container is treated as a "Head-Up Display" unit. 
- **Border**: 1px solid rgba(255,255,255, 0.05).
- **Texture**: Subtle carbon-fiber overlay at 3% opacity.
- **Acento**: A 4px vertical "Indicator Light" on the left edge denoting system status.

### Technical Inputs
Inputs are "Flush-Mount" style—no heavy borders, just a subtle background change and an active cyan underline. 

### Monospaced Data Grid
Inspired by physical load schedule sheets. 
- Row Height: Compact (36px).
- Typography: Bold Inter for labels, wide-tracking for values.
- Header: Sticky with #0c0c0e background and 90% opacity.
