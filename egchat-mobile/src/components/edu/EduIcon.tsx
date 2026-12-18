/**
 * EduIcon — Iconos SVG profesionales para la mini-app de Educación.
 * Estilo Feather/Lucide: stroke, sin relleno, viewBox 24x24.
 */
import React from 'react';
import Svg, { Path, Circle, Line, Rect, Polyline } from 'react-native-svg';

export type EduIconName =
  | 'arrow-left' | 'chevronLeft'
  | 'book-open'  | 'bookOpen'
  | 'building'
  | 'camera'
  | 'check'
  | 'check-circle' | 'checkCircle'
  | 'clipboard'    | 'clipboardList'
  | 'clock'
  | 'edit'
  | 'file-plus'  | 'filePlus'
  | 'file-text'  | 'fileText'
  | 'image'
  | 'message-circle' | 'messageCircle'
  | 'palette'
  | 'phone'
  | 'plus-circle' | 'plusCircle'
  | 'refresh'     | 'refreshCw'
  | 'save'
  | 'search'
  | 'star'
  | 'trash'
  | 'user'
  | 'user-plus' | 'userPlus'
  | 'x'
  | 'alert-circle' | 'alertCircle'
  | 'map-pin'      | 'mapPin'
  | 'graduation'   | 'gradCap';

interface Props {
  name: EduIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function EduIcon({ name, size = 20, color = '#94A3B8', strokeWidth = 1.8 }: Props) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  switch (name) {
    case 'arrow-left':
    case 'chevronLeft':
      return <Svg {...p}><Path d="M19 12H5"/><Path d="M12 19l-7-7 7-7"/></Svg>;

    case 'book-open':
    case 'bookOpen':
      return <Svg {...p}><Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></Svg>;

    case 'building':
      return <Svg {...p}><Path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18z"/><Path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><Path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><Line x1="10" y1="6" x2="10" y2="6"/><Line x1="14" y1="6" x2="14" y2="6"/><Line x1="10" y1="10" x2="10" y2="10"/><Line x1="14" y1="10" x2="14" y2="10"/><Line x1="10" y1="14" x2="10" y2="14"/><Line x1="14" y1="14" x2="14" y2="14"/></Svg>;

    case 'camera':
      return <Svg {...p}><Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><Circle cx="12" cy="13" r="4"/></Svg>;

    case 'check':
      return <Svg {...p}><Polyline points="20 6 9 17 4 12"/></Svg>;

    case 'check-circle':
    case 'checkCircle':
      return <Svg {...p}><Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><Polyline points="22 4 12 14.01 9 11.01"/></Svg>;

    case 'clipboard':
    case 'clipboardList':
      return <Svg {...p}><Path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><Rect x="9" y="3" width="6" height="4" rx="1"/><Line x1="9" y1="12" x2="15" y2="12"/><Line x1="9" y1="16" x2="13" y2="16"/></Svg>;

    case 'edit':
      return <Svg {...p}><Path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></Svg>;

    case 'file-plus':
    case 'filePlus':
      return <Svg {...p}><Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><Polyline points="14 2 14 8 20 8"/><Line x1="12" y1="18" x2="12" y2="12"/><Line x1="9" y1="15" x2="15" y2="15"/></Svg>;

    case 'file-text':
    case 'fileText':
      return <Svg {...p}><Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><Polyline points="14 2 14 8 20 8"/><Line x1="16" y1="13" x2="8" y2="13"/><Line x1="16" y1="17" x2="8" y2="17"/><Polyline points="10 9 9 9 8 9"/></Svg>;

    case 'image':
      return <Svg {...p}><Rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><Circle cx="8.5" cy="8.5" r="1.5"/><Polyline points="21 15 16 10 5 21"/></Svg>;

    case 'message-circle':
    case 'messageCircle':
      return <Svg {...p}><Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></Svg>;

    case 'palette':
      return <Svg {...p}><Circle cx="12" cy="12" r="10"/><Circle cx="8" cy="12" r="1"/><Circle cx="12" cy="8" r="1"/><Circle cx="16" cy="12" r="1"/><Circle cx="12" cy="16" r="1"/></Svg>;

    case 'phone':
      return <Svg {...p}><Path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.62 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></Svg>;

    case 'plus-circle':
    case 'plusCircle':
      return <Svg {...p}><Circle cx="12" cy="12" r="10"/><Line x1="12" y1="8" x2="12" y2="16"/><Line x1="8" y1="12" x2="16" y2="12"/></Svg>;

    case 'refresh':
    case 'refreshCw':
      return <Svg {...p}><Polyline points="23 4 23 10 17 10"/><Polyline points="1 20 1 14 7 14"/><Path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></Svg>;

    case 'save':
      return <Svg {...p}><Path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><Polyline points="17 21 17 13 7 13 7 21"/><Polyline points="7 3 7 8 15 8"/></Svg>;

    case 'search':
      return <Svg {...p}><Circle cx="11" cy="11" r="8"/><Line x1="21" y1="21" x2="16.65" y2="16.65"/></Svg>;

    case 'trash':
      return <Svg {...p}><Polyline points="3 6 5 6 21 6"/><Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><Line x1="10" y1="11" x2="10" y2="17"/><Line x1="14" y1="11" x2="14" y2="17"/></Svg>;

    case 'user':
      return <Svg {...p}><Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><Circle cx="12" cy="7" r="4"/></Svg>;

    case 'user-plus':
    case 'userPlus':
      return <Svg {...p}><Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><Circle cx="9" cy="7" r="4"/><Line x1="19" y1="8" x2="19" y2="14"/><Line x1="22" y1="11" x2="16" y2="11"/></Svg>;

    case 'x':
      return <Svg {...p}><Line x1="18" y1="6" x2="6" y2="18"/><Line x1="6" y1="6" x2="18" y2="18"/></Svg>;

    case 'alert-circle':
    case 'alertCircle':
      return <Svg {...p}><Circle cx="12" cy="12" r="10"/><Line x1="12" y1="8" x2="12" y2="12"/><Line x1="12" y1="16" x2="12.01" y2="16"/></Svg>;

    case 'map-pin':
    case 'mapPin':
      return <Svg {...p}><Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><Circle cx="12" cy="10" r="3"/></Svg>;

    case 'graduation':
    case 'gradCap':
      return <Svg {...p}><Path d="M22 10v6M2 10l10-5 10 5-10 5z"/><Path d="M6 12v5c3 3 9 3 12 0v-5"/></Svg>;

    case 'clock':
      return <Svg {...p}><Circle cx="12" cy="12" r="10"/><Polyline points="12 6 12 12 16 14"/></Svg>;

    case 'star':
      return <Svg {...p}><Polyline points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></Svg>;

    default:
      return <Svg {...p}><Circle cx="12" cy="12" r="10"/></Svg>;
  }
}
