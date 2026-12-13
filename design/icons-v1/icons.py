# Textline icon set v1: source of truth for the canvas and the standalone SVGs.
BLUE, BLUE_D = "#29ABE2", "#1A6E94"
GREEN, GREEN_D = "#8BC53E", "#4E7A1E"
WINE, WINE_D = "#912F56", "#5E1B36"
INK, STONE = "#2A3728", "#9AA29B"

def bubble(x, y, w, h, r=5):
    """Speech bubble, tail bottom-left, Cue's silhouette at icon size."""
    x2, y2 = x + w, y + h
    tx = x + w * 0.28
    return (f"M{x+r} {y} H{x2-r} Q{x2} {y} {x2} {y+r} V{y2-r} Q{x2} {y2} {x2-r} {y2} "
            f"H{tx+4} L{tx-2} {y2+5} L{tx-0.5} {y2} H{x+r} Q{x} {y2} {x} {y2-r} V{y+r} Q{x} {y} {x+r} {y} Z")

def fill(d, f, s, sw=2):
    return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{sw}" stroke-linejoin="round"/>'

def white(d, sw=2.6):
    return f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>'

# ---- stat marks: 32x32, filled two-tone, darker stroke of the same hue (like Cue)
TICKET = "M4 8 H28 A2 2 0 0 1 30 10 V13 A3 3 0 0 0 30 19 V22 A2 2 0 0 1 28 24 H4 A2 2 0 0 1 2 22 V19 A3 3 0 0 0 2 13 V10 A2 2 0 0 1 4 8 Z"
STATS = {
  "streak": ("Day streak", fill(TICKET, WINE, WINE_D) +
             '<path d="M22 11 V21" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 2" opacity=".75"/>' +
             '<path d="M12 11.5 L13.4 14.6 L16.6 15 L14.2 17.2 L14.9 20.4 L12 18.8 L9.1 20.4 L9.8 17.2 L7.4 15 L10.6 14.6 Z" fill="#fff"/>'),
  "dailies": ("Dailies", fill(bubble(4, 7, 24, 17), BLUE, BLUE_D) +
             '<rect x="9" y="3.5" width="3" height="6" rx="1.5" fill="' + BLUE_D + '"/>'
             '<rect x="20" y="3.5" width="3" height="6" rx="1.5" fill="' + BLUE_D + '"/>' +
             white("M10.5 15.5 L14.5 19 L21.5 12")),
  "sharp": ("mini-As", fill(bubble(4, 4, 24, 20), WINE, WINE_D) + white("M11 19.5 L16 8.5 L21 19.5 M13 15.5 H19")),
  "minis": ("Minis", fill(bubble(10, 3, 19, 14, 4), "#fff", STONE) + fill(bubble(3, 10, 20, 15, 4), GREEN, GREEN_D) +
             '<path d="M11 13.5 L17.5 17.5 L11 21.5 Z" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>'),
  "perfect": ("Perfects", fill("M10 19 L7 30 L11 28 L13 31 L15 21 Z", WINE, WINE_D, 1.6) +
             fill("M22 19 L25 30 L21 28 L19 31 L17 21 Z", WINE, WINE_D, 1.6) +
             '<circle cx="16" cy="13" r="10" fill="' + GREEN + '" stroke="' + GREEN_D + '" stroke-width="2"/>' +
             white("M11.5 13.5 L14.8 16.6 L20.5 10")),
  "dms": ("DMs", fill(bubble(3, 4, 26, 20), BLUE, BLUE_D) +
             '<rect x="9" y="9" width="14" height="10" rx="1.5" fill="#fff"/>' +
             f'<path d="M9.8 9.8 L16 14.6 L22.2 9.8" fill="none" stroke="{BLUE_D}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>'),
}

# ---- line icons: 24x24, 2px round stroke, currentColor
LINE = {
  "home": ("Home", '<path d="M3.5 11 L12 4 L20.5 11"/><path d="M5.5 9.5 V19 A1 1 0 0 0 6.5 20 H17.5 A1 1 0 0 0 18.5 19 V9.5"/><path d="M10 20 V15.5 A2 2 0 0 1 14 15.5 V20"/>'),
  "search": ("Search", '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 L20.5 20.5"/><circle cx="8" cy="10.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="10.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="13" cy="10.5" r="1.1" fill="currentColor" stroke="none"/>'),
  "library": ("Library", '<rect x="3.5" y="5" width="4.5" height="15" rx="1"/><rect x="9.5" y="5" width="4.5" height="15" rx="1"/><path d="M15.3 6.6 L19.4 5.5 L22.6 18.6 L18.5 19.7 Z"/><path d="M5.75 9 V10 M11.75 9 V10"/>'),
  "catalog": ("Catalog", '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5 H16 M8 12 H16 M8 15.5 H12.5"/>'),
  "chats": ("Chats", '<path d="M4 5.5 A2 2 0 0 1 6 3.5 H15 A2 2 0 0 1 17 5.5 V11 A2 2 0 0 1 15 13 H9 L5.5 16 V13 A2 2 0 0 1 4 11 Z"/><path d="M19.5 8.5 A1.5 1.5 0 0 1 20.5 10 V15 A2 2 0 0 1 19 17 V20 L15.5 17 H11.5 A2 2 0 0 1 9.5 15.5"/>'),
  "back": ("Back", '<path d="M14.5 5.5 L8 12 L14.5 18.5"/>'),
  "profile": ("Profile", '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20 C5.5 15.8 8.5 14 12 14 S18.5 15.8 19.5 20"/>'),
  "skip": ("Skip", '<path d="M3.5 17 C5.5 9 15.5 6.5 20 13"/><path d="M20.5 8.5 L20 13 L15.6 12.4"/><circle cx="12" cy="18.5" r="1.4" fill="currentColor"/>'),
  "reveal": ("Show answer", '<path d="M2.5 12 C4.5 8 8 5.5 12 5.5 S19.5 8 21.5 12 C19.5 16 16 18.5 12 18.5 S4.5 16 2.5 12 Z"/><circle cx="12" cy="12" r="3"/>'),
  "share": ("Share", '<path d="M8.5 9.5 H6.5 A2 2 0 0 0 4.5 11.5 V18.5 A2 2 0 0 0 6.5 20.5 H17.5 A2 2 0 0 0 19.5 18.5 V11.5 A2 2 0 0 0 17.5 9.5 H15.5"/><path d="M12 14.5 V3.5 M8 7.5 L12 3.5 L16 7.5"/>'),
  "previous": ("Previous", '<path d="M9 5 L4 10 L9 15"/><path d="M4 10 H14 A5.5 5.5 0 0 1 14 21 H11"/>'),
  "transcript": ("Transcript", '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 8 H15.5 M8.5 11.5 H15.5 M8.5 15 H13"/>'),
  "star": ("Star", '<path d="M12 3.8 L14.4 8.8 L19.8 9.5 L15.8 13.2 L16.9 18.6 L12 16 L7.1 18.6 L8.2 13.2 L4.2 9.5 L9.6 8.8 Z"/>'),
  "love": ("Love", '<path d="M12 19.5 C6 15.5 3.5 12.5 3.5 9.3 A4.3 4.3 0 0 1 12 7.6 A4.3 4.3 0 0 1 20.5 9.3 C20.5 12.5 18 15.5 12 19.5 Z"/>'),
  "quote": ("Quote", '<path fill="currentColor" stroke="none" d="M10 7 C7 8 5.5 10.5 5.5 13.5 V17 H10 V12.5 H7.6 C7.8 10.8 8.8 9.6 10.4 9 Z M18.5 7 C15.5 8 14 10.5 14 13.5 V17 H18.5 V12.5 H16.1 C16.3 10.8 17.3 9.6 18.9 9 Z"/>'),
  "right": ("Right", '<path d="M5 12.5 L10 17.5 L19.5 7"/>'),
  "wrong": ("Wrong", '<path d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"/>'),
}
GROUPS = {
  "nav": ["home", "search", "library", "catalog", "chats", "back", "profile"],
  "play": ["skip", "reveal", "share", "previous", "transcript", "star", "love", "quote", "right", "wrong"],
}

def line_svg(key, size=24, color=None, sw=2):
    body = LINE[key][1]
    style = f' style="color:{color}"' if color else ""
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"{style}>{body}</svg>')

def stat_svg(key, size=32):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{STATS[key][1]}</svg>'

# ---- answer choice badge: 32x32 bubble with letter, 4 states
def choice_svg(letter, state, size=32):
    fills = {"idle": ("#fff", STONE, INK), "picked": ("#E3F4FB", BLUE_D, BLUE_D),
             "correct": (GREEN, GREEN_D, "#fff"), "missed": (WINE, WINE_D, "#fff")}
    f, s, t = fills[state]
    inner = (white("M10.5 14.5 L14.5 18 L21.5 10.5", 2.8) if state == "correct" else
             white("M11.5 9.5 L20.5 18.5 M20.5 9.5 L11.5 18.5", 2.8) if state == "missed" else
             f'<text x="16" y="19.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="12" fill="{t}">{letter}</text>')
    return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{fill(bubble(3, 4, 26, 19), f, s)}{inner}</svg>'
