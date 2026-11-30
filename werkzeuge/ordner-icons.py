#!/usr/bin/env python3
"""Zeichnet die Piktogramme für die Bewährte Methode (icons/ordner/<teil-id>.svg).

Vorhandene Bilder aus icons/arten werden übernommen, fehlende hier gezeichnet.
Kleine Abzeichen unten rechts unterscheiden Varianten (Sonne = dünn/Sommer,
Schneeflocke = dick/Winter, Uhr = Vintage …). Vintage-Teile sind sepiafarben.
Am Ende prüft das Skript, dass kein Bild doppelt vorkommt.

Aufruf im Repo:  python3 werkzeuge/ordner-icons.py
"""
import hashlib
import json
import re
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
ZIEL = WURZEL / 'icons' / 'ordner'


def vorhanden(pfad):
    """Inhalt eines vorhandenen Bildes ohne <svg>- und <title>-Hülle."""
    t = (WURZEL / 'icons' / pfad).read_text()
    t = re.sub(r'<\?xml[^>]*>', '', t)
    t = re.sub(r'<svg[^>]*>', '', t, count=1).replace('</svg>', '')
    t = re.sub(r'<title>.*?</title>', '', t, flags=re.S)
    return t.strip()


# ---------- Zeichnungen (64 × 64) ----------

def tshirt(c, dunkel, druck=False, lang=False):
    aermel = 'L58 46L51 48L46 24' if lang else 'L56 18L51 28L46 24'
    links = 'L13 48L6 46' if lang else 'L13 28L8 18'
    s = f'<path d="M22 8H42{aermel}V56H18V24{links}Z" fill="{c}"/>'
    s += f'<path d="M26 8Q32 15 38 8" fill="none" stroke="{dunkel}" stroke-width="2.5"/>'
    if druck:
        s += ('<path d="M32 26l3 6.5 7 .8-5.2 4.8 1.4 7L32 41.6l-6.2 3.5 1.4-7L22 33.3l7-.8z" fill="#ffd54a"/>'
              '<circle cx="23" cy="48" r="1.6" fill="#fff"/><circle cx="41" cy="49" r="1.6" fill="#fff"/><circle cx="39" cy="22" r="1.3" fill="#fff"/>')
    return s


def bluse(c, dunkel, lang):
    aermel = 'L58 46L51 48L46 24' if lang else 'L55 20L50 29L46 25'
    links = 'L13 48L6 46' if lang else 'L14 29L9 20'
    s = f'<path d="M22 8H42{aermel}V54Q32 57 18 54V25{links}Z" fill="{c}"/>'
    s += f'<path d="M24 8Q26 16 32 13Q38 16 40 8Q36 11 32 9Q28 11 24 8Z" fill="#fff" stroke="{dunkel}" stroke-width=".8"/>'
    s += ''.join(f'<circle cx="32" cy="{y}" r="1.1" fill="{dunkel}"/>' for y in (20, 28, 36, 44))
    if lang:
        s += f'<path d="M51 44l7-2M6 44l7 2" stroke="{dunkel}" stroke-width="1.5"/>'
    return s


def hemd_kurz():
    return ('<path d="M22 8H42L55 16L51 28L46 25V54H18V25L13 28L9 16Z" fill="#d8ecf7"/>'
            '<path d="M25 7L32 14L27 19L23 10Z M39 7L32 14L37 19L41 10Z" fill="#fff" stroke="#8fb3c9" stroke-width=".8"/>'
            '<path d="M32 14V52" stroke="#8fb3c9"/>'
            + ''.join(f'<circle cx="33.5" cy="{y}" r="1" fill="#5c7a8c"/>' for y in (21, 29, 37, 45))
            + '<rect x="21" y="24" width="7" height="7" rx="1" fill="none" stroke="#8fb3c9"/>'
            '<path d="M12 18l9 4M52 18l-9 4" stroke="#8fb3c9" stroke-width=".8"/>')


def hose(c, laenge, art=''):
    oben = round(32 - (laenge + 6) / 2)
    bund = oben + 5
    unten = bund + laenge
    s = ''
    if art == 'bauch':
        s += f'<path d="M18 {oben - 4}Q32 {oben - 12} 46 {oben - 4}V{bund}H18Z" fill="#cdb9d8"/>'
    if art == 'ski':
        s += (f'<path d="M20 {bund}V{oben - 8}H44V{bund}Z" fill="{c}"/>'
              f'<path d="M22 {oben - 8}L20 2M42 {oben - 8}L44 2" stroke="#222" stroke-width="2.5" stroke-linecap="round"/>')
    s += f'<rect x="18" y="{oben}" width="28" height="5" rx="1" fill="{c}"/><rect x="18" y="{oben}" width="28" height="5" rx="1" fill="#000" opacity=".18"/>'
    s += f'<path d="M18 {bund}H46L47 {unten}H34.5L32 {bund + 9}L29.5 {unten}H17Z" fill="{c}"/>'
    if art == 'jeans':
        s += (f'<path d="M20 {bund + 2}Q25 {bund + 3} 26 {bund + 8}M44 {bund + 2}Q39 {bund + 3} 38 {bund + 8}M32 {bund}V{bund + 9}" fill="none" stroke="#e8a44a" stroke-width="1" stroke-dasharray="2 1.5"/>'
              f'<path d="M17.5 {unten - 3}H29.6M34.4 {unten - 3}H46.6" stroke="#e8a44a" stroke-dasharray="2 1.5"/>')
    if art == 'cargo':
        mitte = bund + laenge // 2
        s += (f'<rect x="18.5" y="{mitte - 4}" width="8" height="9" rx="1" fill="#000" opacity=".22"/>'
              f'<rect x="37.5" y="{mitte - 4}" width="8" height="9" rx="1" fill="#000" opacity=".22"/>')
    if art == 'sport':
        s += f'<path d="M18.6 {bund}L17.6 {unten}M45.4 {bund}L46.4 {unten}" stroke="#fff" stroke-width="2.2"/>'
    if art == 'leder':
        s += f'<path d="M22 {bund + 4}L21 {unten - 4}M42 {bund + 4}L43 {unten - 4}" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>'
    if art == 'ski':
        s += f'<path d="M26 {bund + 14}H30M34 {bund + 14}H38" stroke="#fff" stroke-width="1.5"/>'
    return s


def jacke(c, dunkel, kragen=None):
    s = f'<path d="M22 6H42L52 12L58 46L51 48L46 24V54H18V24L13 48L6 46L12 12Z" fill="{c}"/>'
    s += f'<path d="M32 8V54" stroke="{dunkel}" stroke-width="1.6"/>'
    k = kragen or dunkel
    s += f'<path d="M22 6Q32 12 42 6L40 2H24Z" fill="{k}"/>'
    s += f'<path d="M20 40h7M37 40h7" stroke="{dunkel}" stroke-width="1.4"/>'
    if kragen:
        s += f'<path d="M51 44l7-1M6 43l7 1" stroke="{kragen}" stroke-width="3"/>'
    return s


def mantel(c, dunkel, glanz=False):
    s = f'<path d="M22 4H42L52 10L58 44L51 46L47 24L50 61H14L17 24L13 46L6 44L12 10Z" fill="{c}"/>'
    s += f'<path d="M22 4L30 22L32 61M42 4L34 22" fill="none" stroke="{dunkel}" stroke-width="1.6"/>'
    s += f'<path d="M15.5 34H48.5" stroke="{dunkel}" stroke-width="3"/>'
    s += ''.join(f'<circle cx="{x}" cy="{y}" r="1.3" fill="{dunkel}"/>' for x in (28, 36) for y in (28, 42))
    if glanz:
        s += '<path d="M20 14L18 30M45 40L46 56" stroke="#fff" stroke-width="1.6" opacity=".3" stroke-linecap="round"/>'
    return s


def weste(c, dunkel, art=''):
    if art == 'daune':
        s = f'<path d="M20 8H27L32 20L37 8H44Q50 12 49 20V54Q32 58 15 54V20Q14 12 20 8Z" fill="{c}"/>'
        s += ''.join(f'<path d="M15.5 {y}Q24 {y + 2.5} 32 {y}Q40 {y + 2.5} 48.5 {y}" fill="none" stroke="{dunkel}" stroke-width="1.4"/>' for y in (26, 34, 42, 50))
        s += f'<path d="M32 20V56" stroke="{dunkel}" stroke-width="1.6"/>'
        return s
    s = f'<path d="M20 8H27L32 26L37 8H44L47 16V54Q40 57 32 52Q24 57 17 54V16Z" fill="{c}"/>'
    s += ''.join(f'<circle cx="34" cy="{y}" r="1.3" fill="{dunkel}"/>' for y in (31, 38, 45))
    s += f'<path d="M32 26V53" stroke="{dunkel}"/><path d="M21 38h6M37 38h6" stroke="{dunkel}" stroke-width="1.4"/>'
    if art == 'leder':
        s += '<path d="M22 14L21 30" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>'
    return s


def kleid(c, dunkel, futter=None, rueschen=False):
    s = ''
    if futter:
        s += f'<path d="M13 54H51L53 60H11Z" fill="{futter}"/>'
    s += f'<path d="M24 6H28Q32 10 36 6H40L41 21Q41 25 43 28L52 56H12L21 28Q23 25 23 21Z" fill="{c}"/>'
    s += f'<path d="M22.5 23H41.5" stroke="{dunkel}" stroke-width="2"/>'
    if rueschen:
        s += f'<path d="M12 56q3 3 6 0t6 0 6 0 6 0 6 0 6 0 6 0" fill="none" stroke="{dunkel}" stroke-width="1.5"/>'
    return s


def kostuem(jacke_farbe, dunkel, unten_farbe, kleid_drunter=False):
    s = ''
    if kleid_drunter:
        s += f'<path d="M21 30H43L46 60H18Z" fill="{unten_farbe}"/><path d="M27 8L32 22L37 8Z" fill="{unten_farbe}"/>'
    else:
        s += f'<path d="M20 34H44L47 58H17Z" fill="{unten_farbe}"/><path d="M27 8L32 20L37 8Z" fill="#fff"/>'
    s += f'<path d="M22 6H42L50 11L55 38L49 39L45 21V38H34L32 22L30 38H19V21L15 39L9 38L14 11Z" fill="{jacke_farbe}"/>'
    s += f'<path d="M22 6L28 18L32 22M42 6L36 18L32 22" fill="none" stroke="{dunkel}" stroke-width="1.4"/>'
    s += f'<circle cx="28" cy="30" r="1.2" fill="{dunkel}"/><circle cx="36" cy="30" r="1.2" fill="{dunkel}"/>'
    return s


def badeanzug(c, dunkel):
    return (f'<path d="M23 4H27Q32 16 37 4H41L42 24Q43 34 47 40Q40 44 36 52H28Q24 44 17 40Q21 34 22 24Z" fill="{c}"/>'
            f'<path d="M22 30Q32 36 42 30" fill="none" stroke="{dunkel}" stroke-width="2.4"/>'
            f'<path d="M24 38Q32 41 40 38" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>')


def badehose(c, dunkel):
    return (f'<path d="M14 16H50L52 46Q43 49 36 46L32 34L28 46Q21 49 12 46Z" fill="{c}"/>'
            f'<rect x="14" y="16" width="36" height="5" fill="{dunkel}"/>'
            '<path d="M30 21q-3 6 -5 7M34 21q3 6 5 7" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
            f'<path d="M14 40Q22 42 29 40M35 40Q42 42 51 40" stroke="#fff" stroke-width="1.5" opacity=".6"/>')


def bademantel(c, dunkel, lang):
    unten = 60 if lang else 46
    return (f'<path d="M22 4H42L53 10L59 40L51 42L47 24L49 {unten}H15L17 24L13 42L5 40L11 10Z" fill="{c}"/>'
            f'<path d="M22 4Q24 22 34 34M42 4Q40 18 32 28" fill="none" stroke="#fff" stroke-width="3.5"/>'
            f'<path d="M16 32H48" stroke="{dunkel}" stroke-width="3"/><path d="M34 32l-3 9M36 32l3 8" stroke="{dunkel}" stroke-width="2.4" stroke-linecap="round"/>'
            f'<path d="M51 38l8-1M5 37l8 2" stroke="#fff" stroke-width="2.5" opacity=".8"/>')


def bh(c, dunkel, spitze=False):
    s = (f'<path d="M20 12L18 26M44 12L46 26" stroke="{dunkel}" stroke-width="2"/>'
         f'<path d="M8 40Q10 26 20 25Q29 25 31 38Z M56 40Q54 26 44 25Q35 25 33 38Z" fill="{c}"/>'
         f'<path d="M6 40H58V46H6Z" fill="{dunkel}"/><path d="M31 37L33 37" stroke="{dunkel}" stroke-width="3"/>')
    if spitze:
        s += ''.join(f'<circle cx="{x}" cy="{y}" r="2" fill="none" stroke="#fff" stroke-width="1"/>' for x, y in ((14, 33), (20, 30), (26, 33), (38, 33), (44, 30), (50, 33)))
        s += '<path d="M7 46q2.5 3 5 0t5 0 5 0 5 0 5 0 5 0 5 0 5 0 5 0 5 0 5 0" fill="none" stroke="' + dunkel + '" stroke-width="1.4"/>'
    return s


def bikini(c, dunkel, einzeln=False):
    if einzeln:
        return (f'<path d="M8 8L28 8" stroke="{dunkel}" stroke-width="1.5"/><path d="M10 9L14 22L20 9Z M20 9L24 22L28 9Z" fill="{c}"/>'
                f'<path d="M30 38H58L52 50Q44 56 36 50Z" fill="{c}"/><path d="M30 38H58" stroke="{dunkel}" stroke-width="2"/>'
                '<path d="M14 54L52 12" stroke="#8e2a69" stroke-width="1.6" stroke-dasharray="3 3"/>')
    return (f'<path d="M12 10L32 10L52 10" stroke="{dunkel}" stroke-width="1.5" fill="none"/>'
            f'<path d="M14 11L20 26L28 11Z M36 11L44 26L50 11Z" fill="{c}"/><path d="M20 26L44 26" stroke="{dunkel}" stroke-width="1.5"/>'
            f'<path d="M16 36H48L42 50Q32 58 22 50Z" fill="{c}"/><path d="M16 36H48" stroke="{dunkel}" stroke-width="2"/>'
            '<circle cx="21" cy="17" r="1.3" fill="#fff"/><circle cx="43" cy="17" r="1.3" fill="#fff"/><circle cx="32" cy="45" r="1.5" fill="#fff"/>')


def corsage():
    return ('<path d="M18 8Q32 16 46 8L44 30Q42 34 44 40L46 58H18L20 40Q22 34 20 30Z" fill="#3b2a4a"/>'
            '<path d="M18 8Q32 16 46 8" fill="none" stroke="#e2c4e0" stroke-width="2"/>'
            '<path d="M28 16L36 22M36 16L28 22M28 24L36 30M36 24L28 30M28 32L36 38M36 32L28 38M28 40L36 46M36 40L28 46" stroke="#e2c4e0" stroke-width="1.3"/>'
            '<path d="M24 14V56M40 14V56" stroke="#6e5680" stroke-width="1"/>')


def dirndl(c, schuerze, bluse_drin):
    s = ''
    if bluse_drin:
        s += '<path d="M18 8Q10 10 9 20L18 22Z M46 8Q54 10 55 20L46 22Z" fill="#fff" stroke="#c9c2b8" stroke-width=".8"/>'
    s += '<path d="M24 8Q32 14 40 8" fill="#fff"/>' if bluse_drin else ''
    s += f'<path d="M22 6L24 26L12 58H52L40 26L42 6L38 6Q32 14 26 6Z" fill="{c}"/>'
    s += f'<path d="M26 28H38L42 56H22Z" fill="{schuerze}"/><path d="M22 28H42" stroke="{schuerze}" stroke-width="2"/>'
    s += '<path d="M29 12L35 16M35 12L29 16M29 18L35 22M35 18L29 22" stroke="#fff" stroke-width="1.2"/>'
    s += '<path d="M36 28l5 6M36 28l-1 8" stroke="' + schuerze + '" stroke-width="2"/>'
    return s


def guertel(art):
    if art == 'schmal':
        return ('<circle cx="32" cy="32" r="18" fill="none" stroke="#2f2f35" stroke-width="4"/>'
                '<circle cx="32" cy="32" r="12" fill="none" stroke="#2f2f35" stroke-width="4"/>'
                '<rect x="44" y="27" width="8" height="10" rx="1.5" fill="none" stroke="#c0c4cc" stroke-width="2"/>')
    return ('<rect x="2" y="24" width="60" height="16" rx="2" fill="#a0522d"/>'
            '<rect x="20" y="20" width="18" height="24" rx="3" fill="none" stroke="#e1b84b" stroke-width="4"/>'
            '<path d="M29 32H44" stroke="#e1b84b" stroke-width="3"/>'
            '<circle cx="48" cy="32" r="1.6" fill="#5a2e17"/><circle cx="54" cy="32" r="1.6" fill="#5a2e17"/>'
            '<path d="M4 27H18M4 37H18M40 27H60M40 37H60" stroke="#e6b98f" stroke-width=".8" stroke-dasharray="1.5 1.5"/>')


def handschuhe(art):
    if art == 'wolle':
        return ('<path d="M10 30Q10 12 20 12Q30 12 30 30V44H10Z" fill="#e05b4f"/><path d="M8 26Q4 20 9 16L13 26Z" fill="#e05b4f"/>'
                '<rect x="9" y="44" width="22" height="10" rx="2" fill="#f2efe8"/><path d="M13 44V54M17 44V54M21 44V54M25 44V54" stroke="#cfc8bd"/>'
                '<path d="M34 30Q34 12 44 12Q54 12 54 30V44H34Z" fill="#e05b4f"/><path d="M56 26Q60 20 55 16L51 26Z" fill="#e05b4f"/>'
                '<rect x="33" y="44" width="22" height="10" rx="2" fill="#f2efe8"/><path d="M37 44V54M41 44V54M45 44V54M49 44V54" stroke="#cfc8bd"/>'
                '<path d="M15 22h10M15 28h10M39 22h10M39 28h10" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 2"/>')
    finger = ''.join(f'<rect x="{x}" y="{y}" width="5" height="{h}" rx="2.5" fill="#6b3f22"/>' for x, y, h in ((19, 6, 20), (25, 4, 22), (31, 6, 20), (37, 10, 16)))
    return (finger + '<path d="M18 22H43V44Q43 50 36 50H24Q18 50 18 44Z" fill="#6b3f22"/>'
            '<path d="M18 30Q10 26 10 20Q13 17 18 22Z" fill="#6b3f22"/>'
            '<path d="M20 50H41V58H20Z" fill="#4a2a16"/><path d="M24 26V40M30 26V40M36 26V40" stroke="#8a5a39" stroke-width="1"/>')


def struempfe(c, dunkel, lang):
    oben = 4 if lang else 22
    def socke(x, farbe):
        return (f'<path d="M{x} {oben}H{x + 12}V46Q{x + 12} 56 {x + 2} 56H{x - 8}Q{x - 12} 56 {x - 12} 51Q{x - 12} 47 {x - 6} 46L{x} 44Z" fill="{farbe}"/>'
                f'<rect x="{x}" y="{oben}" width="12" height="6" fill="{dunkel}"/>'
                f'<path d="M{x - 12} 51Q{x - 6} 49 {x - 4} 56" fill="{dunkel}"/>')
    s = socke(24, c) + socke(44, c)
    if lang:
        s += ''.join(f'<path d="M{x} {y}h12" stroke="#fff" stroke-width="2" opacity=".6"/>' for x in (24, 44) for y in (18, 28))
    return s


def nachthemd(c, lang):
    unten = 60 if lang else 46
    return (f'<path d="M24 6H27Q32 12 37 6H40L42 20L50 {unten}H14L22 20Z" fill="{c}"/>'
            '<path d="M24 14Q32 22 40 14" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="2 1.5"/>'
            f'<path d="M14 {unten}q3 -3 6 0t6 0 6 0 6 0 6 0 6 0" fill="none" stroke="#fff" stroke-width="1.4"/>'
            '<path d="M36 30a6 6 0 1 0 6 8a5 5 0 0 1 -6 -8z" fill="#ffe08a"/>')


def neglige():
    return ('<path d="M25 4L23 22L14 60H50L41 22L39 4" fill="none" stroke="#c46a8f" stroke-width="1"/>'
            '<path d="M23 22L14 60H50L41 22Q32 28 23 22Z" fill="#f4b6cf" opacity=".75"/>'
            '<path d="M25 4L23 22Q32 28 41 22L39 4" fill="none" stroke="#c46a8f" stroke-width="1.4"/>'
            '<path d="M23 22Q28 14 32 20Q36 14 41 22" fill="#e58db2"/>'
            '<path d="M14 60q2-3 4 0t4 0 4 0 4 0 4 0 4 0 4 0 4 0 4 0" fill="none" stroke="#c46a8f" stroke-width="1.2"/>'
            '<circle cx="32" cy="22" r="1.8" fill="#fff"/>')


def schlafanzug(c, streifen, lang):
    unten = 62 if lang else 46
    s = (f'<path d="M16 {30}H48L49 {unten}H34L32 38L30 {unten}H15Z" fill="{c}"/>'
         f'<path d="M22 2H42L53 8L56 26L50 28L46 16V34H18V16L14 28L8 26L11 8Z" fill="{c}"/>'
         f'<path d="M27 2L32 10L37 2" fill="none" stroke="{streifen}" stroke-width="1.6"/><path d="M32 10V34" stroke="{streifen}"/>')
    s += ''.join(f'<path d="M{x} 4V{unten}" stroke="{streifen}" stroke-width="1.2" opacity=".55"/>' for x in (21, 26, 38, 43))
    s += ''.join(f'<circle cx="34" cy="{y}" r="1" fill="{streifen}"/>' for y in (16, 23, 30))
    return s


def pullunder():
    return ('<path d="M20 8H27L32 22L37 8H44Q47 14 47 20V52H17V20Q17 14 20 8Z" fill="#7b8f5a"/>'
            '<path d="M27 8L32 22L37 8" fill="none" stroke="#5a6b3f" stroke-width="2.5"/>'
            '<path d="M17 48H47" stroke="#5a6b3f" stroke-width="4"/><path d="M20 49v3M24 49v3M28 49v3M32 49v3M36 49v3M40 49v3M44 49v3" stroke="#93a874"/>'
            '<path d="M22 28l5 5 5-5 5 5 5-5" fill="none" stroke="#e8e0c8" stroke-width="1.5"/>'
            '<path d="M22 36l5 5 5-5 5 5 5-5" fill="none" stroke="#e8e0c8" stroke-width="1.5"/>')


def strick_lang():
    return ('<path d="M22 4H42L52 10L57 42L50 44L46 22L48 61H16L18 22L14 44L7 42L12 10Z" fill="#c9a27e"/>'
            '<path d="M24 4L30 30L28 61M40 4L34 30L36 61" fill="none" stroke="#a7825f" stroke-width="2.5"/>'
            '<path d="M16 57H28M36 57H48" stroke="#a7825f" stroke-width="3"/>'
            + ''.join(f'<path d="M{x} 12V54" stroke="#b8916c" stroke-width="1" stroke-dasharray="2 2"/>' for x in (20, 24, 40, 44)))


def strumpfhose(opak):
    farbe = '#2b2b30' if opak else '#d9a98a'
    deck = '1' if opak else '.55'
    return (f'<g opacity="{deck}"><path d="M20 4H44L43 30L40 56Q40 61 35 61H31L34 30L32 22L30 30L33 61H29Q24 61 24 56L21 30Z" fill="{farbe}"/></g>'
            f'<path d="M20 4H44L43 30L40 56Q40 61 35 61H31L34 30L32 22L30 30L33 61H29Q24 61 24 56L21 30Z" fill="none" stroke="{"#111" if opak else "#a06e52"}" stroke-width="1"/>'
            f'<rect x="20" y="4" width="24" height="4" fill="{"#111" if opak else "#a06e52"}" opacity=".7"/>')


def top_bunt():
    return ('<path d="M24 4H28Q32 12 36 4H40L42 16Q48 22 48 30V58H16V30Q16 22 22 16Z" fill="#2ab3a6"/>'
            + ''.join(f'<circle cx="{x}" cy="{y}" r="2" fill="{f}"/>' for x, y, f in ((22, 30, '#ffd54a'), (32, 26, '#ff7aa8'), (42, 32, '#ffd54a'), (26, 40, '#fff'), (38, 42, '#ff7aa8'), (22, 50, '#ff7aa8'), (32, 48, '#ffd54a'), (42, 52, '#fff'))))


def schal(art):
    if art == 'duenn':
        return ('<path d="M18 6Q32 14 46 6L44 14Q32 22 20 14Z" fill="#6fa8dc"/>'
                '<path d="M22 14L16 58H26L30 18Z" fill="#6fa8dc"/><path d="M34 18L40 54H48L42 15Z" fill="#6fa8dc"/>'
                '<path d="M18 26H28M17 38H27M16 50H26M36 28H44M38 40H46" stroke="#fff" stroke-width="2"/>')
    if art == 'dick':
        return ('<path d="M14 8Q32 20 50 8L50 20Q32 32 14 20Z" fill="#b8423a"/>'
                '<path d="M18 22L14 52H28L30 26Z" fill="#b8423a"/>'
                '<path d="M15 12q4 5 8 0t8 0 8 0 8 0" fill="none" stroke="#8e2e28" stroke-width="2"/>'
                '<path d="M17 30h11M16 38h12M15 46h13" stroke="#8e2e28" stroke-width="2.5"/>'
                '<path d="M15 52v8M18 52v8M21 52v8M24 52v8M27 52v8" stroke="#b8423a" stroke-width="1.8" stroke-linecap="round"/>')
    return ('<path d="M8 12H56L32 58Z" fill="#e7b33c"/>'
            '<path d="M14 16H50L32 50Z" fill="none" stroke="#9b2d5c" stroke-width="2"/>'
            '<circle cx="32" cy="26" r="5" fill="#9b2d5c"/><circle cx="22" cy="18" r="2" fill="#1f6e8c"/><circle cx="42" cy="18" r="2" fill="#1f6e8c"/>'
            '<path d="M14 14L20 20M50 14L44 20" stroke="#fff" stroke-width="1.2" opacity=".7"/>')


def unterhemd(c, spitze):
    s = (f'<path d="M23 4H28Q32 14 36 4H41L42 16Q47 20 47 28V58H17V28Q17 20 22 16Z" fill="{c}" stroke="#a9a49b" stroke-width="1.2"/>')
    if spitze:
        s += '<path d="M21 17q2.75 4 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" stroke="#b78f6a" stroke-width="1.4"/>'
        s += '<path d="M17 58q3 -3 6 0t6 0 6 0 6 0 6 0" fill="none" stroke="#b78f6a" stroke-width="1.4"/>'
        s += '<path d="M23 4L22 16M41 4L42 16" stroke="#b78f6a" stroke-width=".8"/>'
    else:
        s += ''.join(f'<path d="M{x} 24V56" stroke="#d7d3cc" stroke-width="1"/>' for x in range(21, 45, 4))
    return s


def slip():
    return ('<path d="M10 18H54L50 30Q40 34 36 48H28Q24 34 14 30Z" fill="#7aa6d9"/>'
            '<path d="M10 18H54V23H10Z" fill="#3f6ea8"/><path d="M28 48H36" stroke="#3f6ea8" stroke-width="2"/>')


def bettwaesche():
    return ('<rect x="4" y="22" width="56" height="36" rx="3" fill="#8fc1e3"/>'
            '<rect x="12" y="8" width="40" height="18" rx="5" fill="#f2f7fb" stroke="#8fc1e3" stroke-width="1.4"/>'
            + ''.join(f'<path d="M{x} 30l3 3 3-3 3 3" fill="none" stroke="#fff" stroke-width="1.5"/>' for x in (10, 24, 38))
            + ''.join(f'<path d="M{x} 44l3 3 3-3 3 3" fill="none" stroke="#fff" stroke-width="1.5"/>' for x in (17, 31, 45))
            + '<path d="M4 54H60" stroke="#5e9bc6" stroke-width="2"/>')


def kissen():
    return ('<path d="M10 26Q8 16 12 14Q32 18 52 14Q56 16 54 26Q52 36 54 46Q56 50 52 52Q32 48 12 52Q8 50 10 46Q12 36 10 26Z" fill="#e9a8c2" transform="translate(-4 4)"/>'
            '<path d="M10 26Q8 16 12 14Q32 18 52 14Q56 16 54 26Q52 36 54 46Q56 50 52 52Q32 48 12 52Q8 50 10 46Q12 36 10 26Z" fill="#f6d5e2" stroke="#c96e95" stroke-width="1.2" transform="translate(4 -6)"/>'
            '<circle cx="36" cy="27" r="5" fill="none" stroke="#c96e95" stroke-width="1.5"/><circle cx="36" cy="27" r="1.6" fill="#c96e95"/>')


def tischdecke():
    return ('<path d="M6 22H58L54 46H10Z" fill="#fff" stroke="#c94f4f" stroke-width="1.4"/>'
            '<path d="M14 22L12 46M24 22L23 46M34 22V46M44 22L45 46M54 22L56 46" stroke="#c94f4f" stroke-width="1.6"/>'
            '<path d="M7 28H57M8 34H56M9 40H55" stroke="#c94f4f" stroke-width="1.6"/>'
            '<path d="M14 46V60M50 46V60" stroke="#8a5a39" stroke-width="3.5"/>'
            '<path d="M10 46q3 3 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0" fill="none" stroke="#c94f4f" stroke-width="1.4"/>')


def tischset():
    return ('<rect x="4" y="12" width="56" height="40" rx="4" fill="#e9c46a"/>'
            '<rect x="7" y="15" width="50" height="34" rx="3" fill="none" stroke="#c99a2e" stroke-width="1.2" stroke-dasharray="3 2"/>'
            '<circle cx="32" cy="32" r="12" fill="#fff" stroke="#d9d4c7" stroke-width="1.4"/><circle cx="32" cy="32" r="7" fill="none" stroke="#e7e2d6"/>'
            '<path d="M14 22V42M12 22V27Q14 30 16 27V22" stroke="#7c7d82" stroke-width="1.6" fill="none"/>'
            '<path d="M50 22V42" stroke="#7c7d82" stroke-width="2"/><path d="M50 22Q53 26 50 32" fill="#7c7d82"/>')


def handtuch(gross):
    if gross:
        return ('<path d="M10 6H54V58H10Z" fill="#3fa99a"/><path d="M10 44H54" stroke="#fff" stroke-width="3"/><path d="M10 50H54" stroke="#fff" stroke-width="1.5"/>'
                '<path d="M10 6Q8 16 10 20H54Q56 16 54 6Z" fill="#2f8a7e"/>'
                + ''.join(f'<path d="M{x} 58v4" stroke="#3fa99a" stroke-width="1.6"/>' for x in range(12, 54, 4)))
    return ('<rect x="8" y="34" width="48" height="12" rx="3" fill="#f0a35e"/><rect x="8" y="22" width="48" height="12" rx="3" fill="#f7c591"/>'
            '<rect x="8" y="46" width="48" height="12" rx="3" fill="#e5884a"/>'
            '<path d="M8 28H56M8 40H56M8 52H56" stroke="#fff" stroke-width="1.4" opacity=".7"/>')


def lederrock():
    return ('<rect x="18" y="8" width="28" height="6" rx="1" fill="#1f1f24"/>'
            '<path d="M18 14H46L48 52H16Z" fill="#2b2b31"/><path d="M32 40V52" stroke="#111" stroke-width="1.4"/>'
            '<path d="M22 20L21 46" stroke="#fff" stroke-width="1.8" opacity=".3" stroke-linecap="round"/>'
            '<rect x="28" y="9" width="8" height="4" rx="1" fill="none" stroke="#c0c4cc" stroke-width="1.2"/>')


# ---------- Abzeichen unten rechts ----------

def abzeichen(art):
    ring = '<circle cx="52" cy="52" r="11" fill="#fff" stroke="#8e2a69" stroke-width="1.5"/>'
    zeichen = {
        'sonne': '<circle cx="52" cy="52" r="3.6" fill="#f2b705"/><path d="M52 44.5v2.5M52 57v2.5M44.5 52h2.5M57 52h2.5M46.7 46.7l1.8 1.8M55.5 55.5l1.8 1.8M46.7 57.3l1.8-1.8M55.5 48.5l1.8-1.8" stroke="#f2b705" stroke-width="1.6" stroke-linecap="round"/>',
        'schnee': '<path d="M52 44.5v15M45.5 48.25l13 7.5M45.5 55.75l13-7.5" stroke="#3d8fd1" stroke-width="1.8" stroke-linecap="round"/>',
        'blatt': '<path d="M46 58Q46 46 58 46Q58 58 46 58Z" fill="#d9822b"/><path d="M46 58L54 50" stroke="#fff" stroke-width="1"/>',
        'zwei': '<text x="52" y="56.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="13" fill="#8e2a69">2</text>',
        'drei': '<text x="52" y="56.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="13" fill="#8e2a69">3</text>',
        'stern': '<path d="M52 44.5l2.2 4.9 5.3.6-4 3.6 1.1 5.2L52 56.2l-4.6 2.6 1.1-5.2-4-3.6 5.3-.6z" fill="#e1a90d"/>',
        'echt': '<path d="M46 47Q48 44 52 46Q56 44 58 47Q56 52 58 57Q55 60 52 58Q49 60 46 57Q48 52 46 47Z" fill="#8a5a39"/>',
        'kunst': '<path d="M49.5 44.5h5M50.5 44.5v4.5L46 57.5q-.6 1.5 1 1.5h10q1.6 0 1-1.5L53.5 49v-4.5" fill="none" stroke="#5b6b7c" stroke-width="1.4"/><path d="M47.5 55h9l1.2 3H46.3z" fill="#6bb7d6"/>',
        'wolle': '<circle cx="52" cy="52" r="6" fill="#c96e95"/><path d="M47 49q5 2 9 7M46.5 53q5 0 8 5M49 46.5q4 3 7.5 3" stroke="#fff" stroke-width="1" fill="none"/>',
        'uhr': '<circle cx="52" cy="52" r="6.5" fill="none" stroke="#8a5a39" stroke-width="1.6"/><path d="M52 48v4l3 2" stroke="#8a5a39" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
        'tropfen': '<path d="M52 44.5Q57 51 57 54a5 5 0 0 1-10 0Q47 51 52 44.5Z" fill="#3d8fd1"/>',
        'berg': '<path d="M44 58L50 47L53 52L55 49L60 58Z" fill="#5a7a4a"/><path d="M50 47l1.6 3h-3.2z" fill="#fff"/>',
        'baumwolle': '<circle cx="49.5" cy="50" r="3" fill="#f3f0ea" stroke="#b9b2a6"/><circle cx="54.5" cy="50" r="3" fill="#f3f0ea" stroke="#b9b2a6"/><circle cx="52" cy="54" r="3" fill="#f3f0ea" stroke="#b9b2a6"/><path d="M52 57v3" stroke="#6a8a4a" stroke-width="1.4"/>',
        'pfeil': '<path d="M46 56l5-5 3 3 5-5M55 49h4v4" fill="none" stroke="#2a9d8f" stroke-width="1.8" stroke-linecap="round"/>',
        'fleece': '<path d="M45.5 52q1.6-3 3.2 0t3.2 0 3.2 0 3.2 0M45.5 56q1.6-3 3.2 0t3.2 0 3.2 0 3.2 0M45.5 48q1.6-3 3.2 0t3.2 0 3.2 0 3.2 0" fill="none" stroke="#8b8f96" stroke-width="1.3"/>',
    }[art]
    return ring + zeichen


SEPIA = ('<filter id="alt" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" '
         'values=".393 .769 .189 0 0 .349 .686 .168 0 0 .272 .534 .131 0 0 0 0 0 1 0"/></filter>')


def svg(titel, inhalt, zeichen=None, vintage=False):
    if vintage:
        inhalt = f'<defs>{SEPIA}</defs><g filter="url(#alt)">{inhalt}</g>'
        zeichen = zeichen or 'uhr'
    if zeichen:
        inhalt += abzeichen(zeichen)
    titel = titel.replace('&', '&amp;').replace('<', '&lt;')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>{titel}</title>{inhalt}</svg>\n'


V = vorhanden
JEANS = '#4a74a8'

# Teil-ID → (Inhalt, Abzeichen)
BILDER = {
    'anzug-hosenanzug-2-teile': (V('arten/anzug.svg'), None),
    'anzug-hosenanzug-3-teile': (V('arten/anzug.svg') + '<path d="M27 14L32 26L37 14L40 20V36H24V20Z" fill="#8a8f99"/><circle cx="32" cy="29" r="1" fill="#333"/><circle cx="32" cy="33" r="1" fill="#333"/>', 'drei'),
    'damenkostum-jackenkleid-2-teile': (kostuem('#2f6e8f', '#1f4c63', '#2f6e8f', kleid_drunter=True), None),
    'kostum-zweiteilig': (kostuem('#c46a8f', '#8e3f60', '#b35a80'), None),
    'badeanzug-tankini': (badeanzug('#1f8fb3', '#156a85'), None),
    'badehose': (badehose('#f28c28', '#c2620c'), None),
    'bademantel-lang': (bademantel('#9fc7e8', '#6a9cc7', True), None),
    'bademantel-kurz': (bademantel('#f3c3d3', '#d98aa6', False), None),
    'bh-einfach': (bh('#e9c9b4', '#b98f77'), None),
    'bh-spitze': (bh('#2d2d3a', '#1a1a22', spitze=True), None),
    'bikini': (bikini('#ff6f61', '#c94a3d'), None),
    'bikinihose-oberteil-einzeln': (bikini('#7a5cc9', '#53389c', einzeln=True), None),
    'blazer-jackett': (V('arten/blazer.svg'), None),
    'blazer-jersey-strick': (V('arten/sakko.svg'), 'wolle'),
    'bluse-kurzarm': (bluse('#f7d6e0', '#c98aa0', False), None),
    'bluse-langarm': (bluse('#fff4d6', '#c9a86a', True), None),
    'bluse-tunika-langform': (V('arten/tunika.svg'), None),
    'corsage': (corsage(), None),
    'dirndl-zweiteilig': (dirndl('#2e7d4f', '#f0a5c0', False), None),
    'dirndl-dreiteilig': (dirndl('#8e2a49', '#6fa8dc', True), None),
    'gurtel-marke-leder': (V('arten/guertel.svg'), None),
    'gurtel-schmal': (guertel('schmal'), None),
    'gurtel-breit': (guertel('breit'), None),
    'handschuhe-wolle-etc': (handschuhe('wolle'), None),
    'handschuhe-leder': (handschuhe('leder'), None),
    'hemd-kurzarm': (hemd_kurz(), None),
    'hemd-langarm': (V('arten/hemd.svg'), None),
    'hose-shorts': (hose('#e0a458', 18), None),
    'hose-bermuda': (hose('#8fae6b', 28), None),
    'hose-3-4': (hose('#c27a5a', 38), None),
    'hose-jeans-lang-und-7-8': (hose(JEANS, 48, 'jeans'), None),
    'hose-ski': (hose('#d64545', 40, 'ski'), 'schnee'),
    'hose-outdoor': (hose('#6b7a4a', 46, 'cargo'), 'berg'),
    'jacke-dunn-sommer': (jacke('#e8d9b5', '#b8a06e'), 'sonne'),
    'jacke-fruhjahr-herbst-ubergang': (V('arten/uebergangsjacke.svg'), None),
    'jacke-winter-dick': (V('arten/winterjacke.svg'), None),
    'jacke-fleece': (V('arten/fleecejacke.svg'), None),
    'jacke-softshell-dunn': (V('arten/laufjacke.svg'), None),
    'jacke-softshell-mit-fleece': (jacke('#4b5563', '#2f3640', kragen='#b9bec6'), 'fleece'),
    'jumpsuit-overall': (V('arten/jumpsuit.svg'), None),
    'jeansjacke': (V('arten/jeansjacke.svg'), None),
    'regenjacke-dunn': (V('arten/regenjacke.svg'), None),
    'jacke-outdoor-funktion': (V('arten/parka.svg'), 'berg'),
    'kleid-schlicht-einfach': (V('arten/etuikleid.svg'), None),
    'kleid-ungefuttert': (kleid('#f4a259', '#c97a33'), None),
    'kleid-gefuttert': (kleid('#5b7db1', '#3d5a87', futter='#cfd9ea'), None),
    'kleid-festlich': (V('arten/abendkleid.svg'), 'stern'),
    'kleid-strick-jersey': (V('arten/strickkleid.svg'), None),
    'kniestrumpfe-paar': (struempfe('#3a5f8f', '#26426a', True), None),
    'krawatte': (V('arten/krawatte.svg'), None),
    'kostum-zweiteilig_': None,
    'leggins-unterzieh': (V('arten/leggings.svg'), None),
    'leggins-sport': (V('arten/tights.svg'), None),
    'lederhose-echt': (hose('#5a3420', 48, 'leder'), 'echt'),
    'lederhose-kunst': (hose('#232328', 48, 'leder'), 'kunst'),
    'lederjacke-echt': (V('arten/lederjacke.svg'), 'echt'),
    'lederjacke-kunst': (jacke('#3a2f2a', '#1c1613'), 'kunst'),
    'ledermantel-jacke-lang-echt': (mantel('#4a2c1a', '#2b180c', glanz=True), 'echt'),
    'ledermantel-jacke-kunst': (mantel('#26262b', '#111114', glanz=True), 'kunst'),
    'lederrock': (lederrock(), None),
    'mantel-dunn-fruhjahr-sommer': (V('arten/trenchcoat.svg'), None),
    'mantel-dick-winter-ubergang': (V('mantel.svg'), None),
    'mutze-woll-u-a': (V('arten/muetze.svg'), None),
    'nachthemd-kurz': (nachthemd('#b9a7e0', False), None),
    'nachthemd-lang': (nachthemd('#8fb8de', True), None),
    'neglige': (neglige(), None),
    'rock-kurz': (V('arten/minirock.svg'), None),
    'rock-mittel-oder-lang': (V('rock.svg'), None),
    'schlafanzug-kurz': (schlafanzug('#9ed2c6', '#3f8f7f', False), None),
    'schlafanzug-lang': (schlafanzug('#f3d27a', '#b8902a', True), None),
    'socken-strumpfe-paar': (struempfe('#d94f70', '#a3304f', False), None),
    'sporthose-kurz': (V('arten/sporthose.svg'), None),
    'sporthose-3-4-oder-7-8': (hose('#2a9d8f', 36, 'sport'), None),
    'sporthose-lang': (hose('#264653', 48, 'sport'), None),
    'sportjacke-trainingsjacke': (V('arten/trainingsjacke.svg'), None),
    'sportshirt-baumwolle': (V('arten/trikot.svg'), 'baumwolle'),
    'sportshirt-funktion': (V('arten/sportshirt.svg'), 'pfeil'),
    'strickjacke-pullover-dunn': (V('arten/strickjacke.svg'), None),
    'strickjacke-pullover-dick': (V('arten/pullover.svg'), None),
    'strickweste-pullunder': (pullunder(), None),
    'strick-langform': (strick_lang(), None),
    'strumpfhose-dunn-neuwertig': (strumpfhose(False), None),
    'strumpfhose-dick-neuwertig': (strumpfhose(True), None),
    'sweatshirt-jacke': (V('arten/sweatshirt.svg'), None),
    'sweatshirt-jacke-m-kapuze': (V('arten/hoodie.svg'), None),
    'top-basic': (V('arten/top.svg'), None),
    'top-bunt-print-pailletten': (top_bunt(), None),
    't-shirt-basic': (tshirt('#9aa5b1', '#6e7884'), None),
    't-shirt-bunt-print-pailletten': (tshirt('#7b4fc9', '#5a3399', druck=True), None),
    't-shirt-langarm-polohemd': (V('arten/poloshirt.svg'), None),
    'tuch-schal-dunn': (schal('duenn'), None),
    'tuch-schal-dick': (schal('dick'), None),
    'tuch-schal-seide-cashmere': (schal('seide'), None),
    'unterhemd-einfach': (unterhemd('#f6f4f0', False), None),
    'unterhemd-seide-spitze': (unterhemd('#f1dcc3', True), None),
    'unterhose-slip': (slip(), None),
    'umstandshose': (hose('#6d5a8c', 44, 'bauch'), None),
    'weste-dunn': (weste('#59606b', '#2f343b'), None),
    'weste-dick-daune': (weste('#d0633f', '#9b4126', 'daune'), None),
    'weste-leder': (weste('#7a4a2a', '#4a2a16', 'leder'), None),
    # Heimtextil
    'bettwasche-eine-garnitur': (bettwaesche(), None),
    'kissenbezuge': (kissen(), None),
    'tischdecken-je-nach-grosse': (tischdecke(), None),
    'tischsets-und-kleine-deckchen': (tischset(), None),
    'handtuch-normale-grosse': (handtuch(False), None),
    'handtuch-gross': (handtuch(True), None),
}
BILDER.pop('kostum-zweiteilig_')

# Vintage: eigenes Motiv, sepiafarben, mit Uhr-Abzeichen
VINTAGE = {
    'vintage-top': top_bunt(),
    'vintage-t-shirt-polo': V('arten/poloshirt.svg'),
    'vintage-bluse-kurz': bluse('#f7d6e0', '#c98aa0', False),
    'vintage-bluse-lang': bluse('#d6e6f7', '#7a9cc9', True),
    'vintage-pullover-dunn': V('arten/rollkragen.svg'),
    'vintage-pullover-dick': V('arten/pullover.svg'),
    'vintage-trainingsjacke': V('arten/trainingsanzug.svg'),
    'vintage-jeansjacke': V('arten/jeansjacke.svg'),
    'vintage-blazer': V('arten/blazer.svg'),
    'vintage-mantel-dunn': V('arten/trenchcoat.svg'),
    'vintage-mantel-dick': V('arten/daunenmantel.svg'),
    'vintage-jacke-dunn': V('arten/uebergangsjacke.svg'),
    'vintage-jacke-dick': V('arten/winterjacke.svg'),
    'vintage-rock': V('arten/maxirock.svg'),
    'vintage-hose-stoff': V('arten/stoffhose.svg'),
    'vintage-hose-jeans': hose(JEANS, 48, 'jeans'),
    'vintage-kleid': kleid('#c94f4f', '#8e2e2e', rueschen=True),
    'vintage-abendkleid': V('arten/abendkleid.svg'),
}


# Oberkategorien: zwei typische Kleidungsstücke versetzt übereinander, damit sich kein Bild wiederholt.
OBER = {
    'jacken': ('mantel-dunn-fruhjahr-sommer', 'jacke-winter-dick'),
    'oberteile': ('bluse-langarm', 't-shirt-basic'),
    'strick': ('sweatshirt-jacke-m-kapuze', 'strickjacke-pullover-dick'),
    'hosen': ('hose-jeans-lang-und-7-8', 'hose-shorts'),
    'kleider': ('kleid-festlich', 'rock-kurz'),
    'anzuege': ('blazer-jackett', 'anzug-hosenanzug-2-teile'),
    'leder': ('handschuhe-leder', 'lederjacke-echt'),
    'sport': ('sporthose-kurz', 'sportshirt-funktion'),
    'waesche': ('schlafanzug-lang', 'bh-spitze'),
    'bademode': ('badeanzug-tankini', 'dirndl-zweiteilig'),
    'accessoires': ('gurtel-breit', 'mutze-woll-u-a'),
    'struempfe': ('strumpfhose-dick-neuwertig', 'socken-strumpfe-paar'),
}


# Carsten 29.11.2026: Bluse und Kleid in Zweimalschön-Lila, bei Leder ein dunkelbrauner Handschuh,
# Strumpfhose hautfarben, BH hellblau. Je Oberkategorie: (Farben hinten, Farben vorne).
OBER_FARBEN = {
    'oberteile': ({'#fff4d6': '#852767', '#c9a86a': '#5e1a49'}, {}),
    'kleider': ({'#9b2226': '#852767', '#6f181b': '#5e1a49'}, {}),
    'leder': ({'#6b3f22': '#4a2814', '#4a2a16': '#2e170a', '#8a5a39': '#6b4128'}, {}),
    'struempfe': ({'#2b2b30': '#e8b896', '#111': '#c4916c'}, {}),
    'waesche': ({}, {'#2d2d3a': '#8ec5ea', '#1a1a22': '#4f8fbf'}),
}


# Carsten 29.11.2026: Farben der Oberkategorien als „Markenfamilie“ (Vorschlag B):
# jedes Bild zweifarbig aus Beere, Gold und Navy, Helligkeit wie im Original.
BEERE = ['#360125', '#852767', '#c76aa6', '#f3d7e8']
GOLD = ['#5a3d06', '#b8860b', '#e3bf5e', '#fbf0d0']
NAVY = ['#141b36', '#222e59', '#6f7fb8', '#dde3f3']
FAMILIE = {i: (BEERE, GOLD) for i in ['oberteile', 'strick', 'kleider', 'bademode', 'struempfe']}
FAMILIE.update({i: (NAVY, BEERE) for i in ['anzuege', 'hosen', 'sport', 'textil', 'waesche']})
FAMILIE.update({i: (GOLD, BEERE) for i in ['accessoires', 'jacken', 'leder', 'vintage']})


def _hell(farbe):
    f = farbe.lstrip('#')
    f = ''.join(c * 2 for c in f) if len(f) == 3 else f
    r, g, b = (int(f[k:k + 2], 16) / 255 for k in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _rampe(stopps, x):
    x = min(max(x, 0), 1)
    n = len(stopps) - 1
    k = min(int(x * n), n - 1)
    f = x * n - k
    a = [int(stopps[k][j:j + 2], 16) for j in (1, 3, 5)]
    b = [int(stopps[k + 1][j:j + 2], 16) for j in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(a[j] + (b[j] - a[j]) * f) for j in range(3))


def familie(text, stopps):
    """Färbt ein Bild in eine Farbrampe um; Weiß bleibt weiß."""
    return re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b',
                  lambda m: '#fff' if m.group(0).lower() in ('#fff', '#ffffff') else _rampe(stopps, _hell(m.group(0)) * 1.05),
                  text)


def ober_svg(name, hinten, vorne, farben=None, oid=None):
    a = BILDER[hinten][0]
    b = BILDER[vorne][0]
    fa, fb = farben or ({}, {})
    for alt, neu in fa.items():
        a = a.replace(alt, neu)
    for alt, neu in fb.items():
        b = b.replace(alt, neu)
    if oid in FAMILIE:
        a, b = familie(a, FAMILIE[oid][0]), familie(b, FAMILIE[oid][1])
    inhalt = (f'<svg x="0" y="0" width="42" height="42" viewBox="0 0 64 64">{a}</svg>'
              f'<svg x="22" y="22" width="42" height="42" viewBox="0 0 64 64">{b}</svg>')
    return svg(name, inhalt)


def main():
    daten = json.loads((WURZEL / 'data' / 'preisliste.json').read_text())
    ZIEL.mkdir(parents=True, exist_ok=True)
    gesehen = {}
    fehlend = []
    for teil in daten['teile']:
        tid = teil['id']
        if tid in VINTAGE:
            text = svg(teil['name'], VINTAGE[tid], vintage=True)
        elif tid in BILDER:
            inhalt, zeichen = BILDER[tid]
            text = svg(teil['name'], inhalt, zeichen)
        else:
            fehlend.append(tid)
            continue
        # Doppelte Bilder erkennen (ohne Titel verglichen)
        schluessel = hashlib.sha1(re.sub(r'<title>.*?</title>', '', text).encode()).hexdigest()
        if schluessel in gesehen:
            raise SystemExit(f'Doppeltes Bild: {tid} und {gesehen[schluessel]}')
        gesehen[schluessel] = tid
        (ZIEL / f'{tid}.svg').write_text(text)
    if fehlend:
        raise SystemExit(f'Ohne Bild: {fehlend}')
    for o in daten.get('oberkategorien', []):
        if o['id'] not in OBER:
            raise SystemExit(f'Oberkategorie ohne Bild: {o["id"]}')
        text = ober_svg(o['name'], *OBER[o['id']], OBER_FARBEN.get(o['id']), o['id'])
        schluessel = hashlib.sha1(re.sub(r'<title>.*?</title>', '', text).encode()).hexdigest()
        if schluessel in gesehen:
            raise SystemExit(f'Doppeltes Bild: ober-{o["id"]} und {gesehen[schluessel]}')
        gesehen[schluessel] = 'ober-' + o['id']
        (ZIEL / f'ober-{o["id"]}.svg').write_text(text)
    print(f'{len(gesehen)} Bilder geschrieben, keins doppelt.')


if __name__ == '__main__':
    main()
