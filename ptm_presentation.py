from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.dml import MSO_THEME_COLOR

W, H = 13.333, 7.5
BG = RGBColor(248, 248, 252)
INK = RGBColor(31, 34, 51)
MUTED = RGBColor(102, 105, 123)
SOFT = RGBColor(235, 234, 255)
INDIGO = RGBColor(94, 92, 230)
INDIGO_DARK = RGBColor(44, 45, 71)
MINT = RGBColor(216, 246, 238)
PEACH = RGBColor(255, 235, 222)
LINE = RGBColor(223, 224, 236)
WHITE = RGBColor(255, 255, 255)

prs = Presentation()
prs.slide_width = Inches(W)
prs.slide_height = Inches(H)
blank = prs.slide_layouts[6]

def shape(slide, kind, x, y, w, h, fill=None, line=None, radius=False):
    typ = MSO_SHAPE.ROUNDED_RECTANGLE if radius else kind
    s = slide.shapes.add_shape(typ, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid(); s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
    return s

def text(slide, value, x, y, w, h, size=18, color=INK, bold=False, font='Aptos', align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame; tf.clear(); tf.word_wrap = True; tf.margin_left = 0; tf.margin_right = 0; tf.margin_top = 0; tf.margin_bottom = 0
    tf.vertical_anchor = valign
    p = tf.paragraphs[0]; p.alignment = align
    r = p.add_run(); r.text = value; r.font.name = font; r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = color
    return box

def bullet_list(slide, items, x, y, w, line_h=0.38, size=16, color=INK):
    for i, item in enumerate(items):
        shape(slide, MSO_SHAPE.OVAL, x, y + i*line_h + 0.09, 0.10, 0.10, INDIGO)
        text(slide, item, x+0.22, y+i*line_h, w-0.22, line_h+0.08, size, color)

def header(slide, kicker, title, num):
    text(slide, kicker.upper(), 0.62, 0.42, 3.8, 0.22, 10, INDIGO, True)
    text(slide, title, 0.62, 0.78, 11.7, 0.58, 28, INK, True)
    shape(slide, MSO_SHAPE.RECTANGLE, 0.62, 1.47, 12.1, 0.012, LINE)
    text(slide, f'{num:02d}', 12.1, 0.42, 0.6, 0.25, 10, MUTED, True, align=PP_ALIGN.RIGHT)

def footer(slide):
    text(slide, 'JomLuah  /  PTM system presentation', 0.62, 7.12, 5.2, 0.18, 8, MUTED)
    text(slide, 'Current codebase snapshot', 9.6, 7.12, 3.1, 0.18, 8, MUTED, align=PP_ALIGN.RIGHT)

def orb(slide, x, y, d=1.2):
    shape(slide, MSO_SHAPE.OVAL, x, y, d, d, INDIGO_DARK)
    shape(slide, MSO_SHAPE.ARC, x+0.12, y+0.43, d-0.24, d*0.28, INDIGO)
    shape(slide, MSO_SHAPE.OVAL, x+0.22, y+0.18, d*0.22, d*0.12, WHITE)

# 1 Cover
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG
shape(s, MSO_SHAPE.RECTANGLE, 0, 0, W, 0.12, INDIGO)
orb(s, 10.8, 0.92, 1.55)
shape(s, MSO_SHAPE.OVAL, 10.25, 0.48, 2.7, 2.7, SOFT)
text(s, 'PTM  •  SYSTEM PRESENTATION', 0.72, 0.75, 4.2, 0.24, 11, INDIGO, True)
text(s, 'JomLuah', 0.68, 1.65, 8.6, 0.78, 46, INK, True)
text(s, 'Proxima — an AI emotional companion\nfor UTHM students', 0.72, 2.62, 8.2, 1.15, 28, INK)
text(s, 'A private reflection space that connects everyday emotional support, journaling, memory and human follow-up.', 0.72, 4.18, 7.0, 0.72, 17, MUTED)
text(s, 'Muhammad Afiq Bin Rudy Azmir  ·  CI220139', 0.72, 5.68, 6.5, 0.25, 15, INK, True)
text(s, '9 December 2026', 0.72, 6.08, 3.5, 0.22, 12, MUTED)

# 2 purpose
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'01  /  Purpose','Why JomLuah exists',2); footer(s)
text(s,'University life can be difficult to explain before it becomes difficult to manage.',0.7,1.9,7.4,0.82,27,INK,True)
text(s,'JomLuah gives students a calm, private starting point — while keeping the door open to structured support from counselors.',0.7,2.95,6.7,0.72,18,MUTED)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 8.25, 1.98, 4.22, 3.68, INDIGO_DARK, radius=True)
text(s,'The core promise',8.62,2.35,3.4,0.25,13,WHITE,True)
text(s,'“You can start with\nwhat is hard to say.”',8.62,2.9,3.3,1.25,28,WHITE,True)
text(s,'Proxima listens, reflects and guides — without pretending to replace human care.',8.62,4.65,3.25,0.56,14,RGBColor(225,225,242))
bullet_list(s,['Accessible first step for emotional reflection','Private journal and memory controls','Consent-based counselor visibility'],0.82,4.55,6.5,0.45,16)

# 3 map
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'02  /  System map','One student experience, connected modules',3); footer(s)
text(s,'The current codebase is organized around a student-facing companion and two controlled support portals.',0.7,1.76,10.3,0.32,16,MUTED)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 0.72, 2.55, 2.55, 2.25, PEACH, radius=True); text(s,'STUDENT',1.02,2.88,1.7,0.22,11,INDIGO_DARK,True); text(s,'Private\nreflection space',1.02,3.38,1.9,0.75,24,INK,True)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 4.15, 2.05, 2.42, 1.0, WHITE, LINE, True); text(s,'Proxima chat',4.45,2.31,1.7,0.22,17,INK,True)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 4.15, 3.35, 2.42, 1.0, WHITE, LINE, True); text(s,'Private journal',4.45,3.61,1.7,0.22,17,INK,True)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 4.15, 4.65, 2.42, 1.0, WHITE, LINE, True); text(s,'Memory + mood',4.45,4.91,1.7,0.22,17,INK,True)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 8.0, 2.25, 3.8, 1.25, SOFT, radius=True); text(s,'RAG + memory layer',8.35,2.58,2.8,0.25,20,INDIGO_DARK,True); text(s,'Relevant recall, not every memory every time',8.35,2.98,3.1,0.22,12,MUTED)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 8.0, 4.25, 1.78, 1.15, MINT, radius=True); text(s,'Counselor',8.3,4.62,1.15,0.22,16,INK,True)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 10.02, 4.25, 1.78, 1.15, WHITE, LINE, True); text(s,'Admin',10.43,4.62,0.9,0.22,16,INK,True)
for x1,y1,x2,y2 in [(3.27,3.65,4.15,2.55),(6.57,2.55,8.0,2.85),(6.57,3.85,8.0,2.85),(6.57,5.15,8.0,2.85),(9.8,3.5,8.9,4.25),(9.8,3.5,10.9,4.25)]:
    ln=s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2)); ln.line.color.rgb=INDIGO; ln.line.width=Pt(1.5)

# 4 chat
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'03  /  Module','Proxima Companion AI',4); footer(s)
text(s,'The first thing a student sees: a full-screen conversation space designed for low-friction sharing.',0.7,1.76,10.6,0.32,16,MUTED)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.35,5.2,3.65,WHITE,LINE,True)
orb(s,1.12,2.75,0.72); text(s,'Hi, I’m Proxima.',2.05,2.85,2.7,0.26,19,INK,True); text(s,'Tell me what feels heavy today.',2.05,3.2,2.8,0.25,13,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,1.1,4.2,4.35,0.72,PEACH,radius=True); text(s,'“I need to vent a bit…”',1.38,4.42,3.6,0.24,16,INK)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,1.1,5.15,4.35,0.46,SOFT,radius=True); text(s,'Streaming reply  ·  Stop  ·  Retry',1.38,5.29,3.6,0.18,12,INDIGO_DARK,True)
text(s,'Current features',6.65,2.42,2.3,0.25,16,INDIGO_DARK,True)
bullet_list(s,['Malay / Manglish / English conversational tone','Malaysia time and day context (Asia/Kuala_Lumpur)','Streaming response with stop and retry state','Search, pin, rename and delete conversations','Safety guardrails and escalation guidance'],6.65,2.88,5.45,0.52,16)

# 5 journal
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'04  /  Module','Private Journal / Idea Board',5); footer(s)
text(s,'A place to write the full story — then carry the useful context into a chat when the student is ready.',0.7,1.76,10.6,0.32,16,MUTED)
shape(s, MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.4,7.0,3.6,WHITE,LINE,True)
text(s,'Today’s entry',1.12,2.78,2.2,0.24,13,INDIGO,True); text(s,'A softer evening',1.12,3.2,4.6,0.35,27,INK,True)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,1.12,3.85,1.45,0.45,SOFT,radius=True); text(s,'Mood  ·  okay',1.32,3.99,1.0,0.18,12,INDIGO_DARK,True)
text(s,'“I feel less overwhelmed after naming what happened.”',1.12,4.55,5.8,0.55,19,INK)
text(s,'Tags  reflection  ·  evening  ·  study',1.12,5.45,4.8,0.22,12,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,8.25,2.4,4.2,3.6,INDIGO_DARK,radius=True)
text(s,'Journal capabilities',8.65,2.8,2.7,0.25,15,WHITE,True)
bullet_list(s,['Mood, title, excerpt and tags','Favorites and throwback timeline','Encrypted journal photos','Move from journal entry to Proxima chat'],8.65,3.28,3.25,0.54,15,RGBColor(238,238,248))

# 6 memory/RAG
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'05  /  Module','Personalization, memory and RAG',6); footer(s)
text(s,'Memory is deliberate and reviewable — it is not silently pasted into every chat.',0.7,1.76,10.6,0.32,16,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.35,3.5,3.9,INDIGO_DARK,radius=True); text(s,'1  Save explicitly',1.08,2.8,2.3,0.25,17,WHITE,True); text(s,'“Remember this…”\n“Save this…”\n“Simpan ini…”',1.08,3.35,2.6,1.05,22,WHITE,True); text(s,'Proxima confirms the memory in the chat.',1.08,5.25,2.5,0.42,13,RGBColor(222,222,242))
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,4.7,2.35,3.5,3.9,WHITE,LINE,radius=True); text(s,'2  Store as a vector',5.06,2.8,2.3,0.25,17,INDIGO_DARK,True); text(s,'Saved memories and journal records receive embeddings and remain searchable.',5.06,3.35,2.62,1.0,21,INK,True); text(s,'Flat memory list — no forced categories.',5.06,5.25,2.6,0.42,13,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,8.68,2.35,3.5,3.9,MINT,radius=True); text(s,'3  Recall when relevant',9.04,2.8,2.75,0.25,17,INK,True); text(s,'Semantic + keyword retrieval finds relevant memories and journal entries.',9.04,3.35,2.65,1.0,21,INK,True); text(s,'Generic questions do not load the entire memory store.',9.04,5.25,2.65,0.42,13,MUTED)

# 7 mood
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'06  /  Module','Mood analysis and throwbacks',7); footer(s)
text(s,'The former dashboard is now a reflective mood view — useful when the student wants to notice patterns.',0.7,1.76,11.0,0.32,16,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.38,7.25,3.65,WHITE,LINE,True); text(s,'Mood over time',1.12,2.72,2.0,0.25,16,INK,True)
for x,h,c in [(1.28,0.72,SOFT),(2.28,1.25,INDIGO),(3.28,0.95,SOFT),(4.28,1.75,INDIGO),(5.28,1.1,SOFT),(6.28,1.48,INDIGO)]:
    shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,x,5.2-h,0.55,h,c,radius=True)
text(s,'Mon',1.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER); text(s,'Tue',2.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER); text(s,'Wed',3.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER); text(s,'Thu',4.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER); text(s,'Fri',5.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER); text(s,'Sat',6.28,5.42,0.55,0.18,10,MUTED,align=PP_ALIGN.CENTER)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,8.42,2.38,4.0,1.55,PEACH,radius=True); text(s,'Throwback',8.82,2.75,1.7,0.23,15,INK,True); text(s,'A small reminder of how far you have come.',8.82,3.15,3.0,0.4,16,INK)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,8.42,4.25,4.0,1.78,SOFT,radius=True); text(s,'Memory lane',8.82,4.62,1.7,0.23,15,INDIGO_DARK,True); text(s,'Saved memories stay reviewable from Personalization.',8.82,5.02,3.0,0.45,16,INK)

# 8 portals
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'07  /  Support portals','Counselor and admin modules',8); footer(s)
text(s,'Human support is intentionally separated from the student’s private space.',0.7,1.76,10.4,0.32,16,MUTED)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.35,5.6,3.85,MINT,radius=True); text(s,'COUNSELOR PORTAL',1.12,2.76,2.6,0.22,11,INDIGO_DARK,True); text(s,'Support with consent',1.12,3.2,3.6,0.36,25,INK,True); bullet_list(s,['Assigned-student dashboard','Mood sharing only after consent','Review relevant signals, not private chat text','Follow-up and support coordination'],1.12,4.08,4.45,0.55,16)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,6.98,2.35,5.45,3.85,WHITE,LINE,radius=True); text(s,'ADMIN PORTAL',7.38,2.76,2.4,0.22,11,INDIGO,True); text(s,'Operate the system safely',7.38,3.2,3.8,0.36,25,INK,True); bullet_list(s,['Role and assignment management','Audit and operational visibility','No casual access to private reflections','Bounded access through server-side checks'],7.38,4.08,4.35,0.55,16)

# 9 architecture
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'08  /  Architecture','Current technical foundation',9); footer(s)
text(s,'The product combines a responsive PWA interface with a controlled retrieval and privacy layer.',0.7,1.76,10.7,0.32,16,MUTED)
items=[('Next.js + React + TypeScript','App routes, responsive screens and role-based areas'),('Neon Auth + Postgres','Identity, records, embeddings and owner-scoped data'),('FiqStore GLM-5.3-Flash','Companion responses with tool-backed actions'),('RAG retrieval','Semantic + lexical ranking for memory and journal recall'),('Browser encryption','AES-256-GCM for chat bodies and selected journal media')]
for i,(a,b) in enumerate(items):
    y=2.32+i*0.76; shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,0.72,y,12.0,0.58,WHITE,LINE,radius=True); shape(s,MSO_SHAPE.OVAL,0.98,y+0.16,0.24,0.24,INDIGO); text(s,a,1.45,y+0.12,3.2,0.22,15,INK,True); text(s,b,4.85,y+0.12,7.25,0.22,14,MUTED)

# 10 status
s = prs.slides.add_slide(blank); s.background.fill.solid(); s.background.fill.fore_color.rgb = BG; header(s,'09  /  Status','What is implemented now',10); footer(s)
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,0.72,2.28,5.75,3.9,INDIGO_DARK,radius=True); text(s,'Implemented in the current codebase',1.12,2.7,4.3,0.25,16,WHITE,True); bullet_list(s,['Proxima-first chat experience','Conversation search and management','Explicit memory save / forget / review','Private journal and mood analysis','Counselor/admin role boundaries'],1.12,3.25,4.6,0.52,16,RGBColor(238,238,248))
shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,6.9,2.28,5.55,3.9,WHITE,LINE,radius=True); text(s,'Next validation points',7.3,2.7,3.6,0.25,16,INDIGO_DARK,True); bullet_list(s,['Test retrieval quality with real student journeys','Validate consent and escalation flows','Keep file/snapshot ingestion as future scope','Confirm production deployment credentials'],7.3,3.25,4.3,0.52,16)
text(s,'PTM discussion',0.72,6.52,1.4,0.22,13,INDIGO,True); text(s,'A calm interface, bounded memory and accountable human follow-up.',2.08,6.52,7.7,0.22,17,INK,True)

out = 'JomLuah_PTM_System_Presentation.pptx'
prs.save(out)
print(out)
