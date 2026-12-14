import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from 'remotion';

// JomLuah theme (from app/components/LandingPage.tsx and DESIGN.md)
const C = {
  primary: '#563bfa',
  indigo: '#4f46e5',
  indigoLight: '#6366f1',
  blue: '#3b82f6',
  ink: '#1e1b4b',
  body: '#4b5563',
  muted: '#6b7280',
  soft: '#eef2ff',
  soft2: '#e0e7ff',
  soft3: '#dbeafe',
  surface: '#f8faff',
};
const GRADIENT = 'linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #3b82f6 100%)';
const FONT = 'Plus Jakarta Sans';

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all(
      [400, 500, 600, 700, 800].map((w) => {
        const f = new FontFace(FONT, `url(${staticFile(`fonts/pjs-${w}.woff2`)}) format('woff2')`, {weight: String(w)});
        return f.load().then((l) => document.fonts.add(l));
      }),
    ).then(() => continueRender(handle));
  }, [handle]);
};

const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Fade+rise entrance used everywhere
const Rise: React.FC<{delay?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties; dur?: number}> = ({
  delay = 0,
  y = 28,
  children,
  style,
  dur = 22,
}) => {
  const f = useCurrentFrame();
  const p = interpolate(f - delay, [0, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
  return (
    <div style={{opacity: p, transform: `translateY(${(1 - p) * y}px)`, filter: `blur(${(1 - p) * 8}px)`, ...style}}>
      {children}
    </div>
  );
};

// Scene wrapper with soft in/out
const Scene: React.FC<{dur: number; children: React.ReactNode; out?: boolean}> = ({dur, children, out = true}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 12, dur - 14, dur], [0, 1, 1, out ? 0 : 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const s = interpolate(f, [dur - 14, dur], [1, out ? 0.985 : 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{opacity: o, transform: `scale(${s})`}}>{children}</AbsoluteFill>;
};

const Background: React.FC = () => {
  const f = useCurrentFrame();
  const a = f / 300;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #f8faff 0%, #ffffff 60%, #f6f8ff 100%)'}}>
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          borderRadius: '50%',
          left: -300 + Math.sin(a) * 60,
          top: -500 + Math.cos(a) * 40,
          background: 'radial-gradient(circle, rgba(224,231,255,0.9) 0%, rgba(224,231,255,0) 65%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1200,
          height: 1200,
          borderRadius: '50%',
          right: -400 + Math.cos(a * 0.8) * 60,
          bottom: -600 + Math.sin(a * 0.8) * 40,
          background: 'radial-gradient(circle, rgba(219,234,254,0.85) 0%, rgba(219,234,254,0) 65%)',
        }}
      />
    </AbsoluteFill>
  );
};

const Eyebrow: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = C.primary}) => (
  <div style={{fontSize: 26, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color}}>{children}</div>
);

const Headline: React.FC<{children: React.ReactNode; size?: number; style?: React.CSSProperties}> = ({children, size = 96, style}) => (
  <div style={{fontSize: size, fontWeight: 800, color: C.ink, letterSpacing: '-0.035em', lineHeight: 1.05, ...style}}>{children}</div>
);

const Grad: React.FC<{children: React.ReactNode}> = ({children}) => (
  <span style={{background: GRADIENT, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', paddingBottom: '0.08em'}}>{children}</span>
);

const Sub: React.FC<{children: React.ReactNode; size?: number; style?: React.CSSProperties}> = ({children, size = 34, style}) => (
  <div style={{fontSize: size, fontWeight: 500, color: C.muted, lineHeight: 1.45, letterSpacing: '-0.01em', ...style}}>{children}</div>
);

// Browser-like window holding a real screenshot, with a slow push-in
const Device: React.FC<{src: string; width: number; crop?: number; zoomFrom?: number; zoomTo?: number; dur?: number; origin?: string}> = ({
  src,
  width,
  crop = 1,
  zoomFrom = 1,
  zoomTo = 1.06,
  dur = 210,
  origin = '50% 30%',
}) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, dur], [zoomFrom, zoomTo], {extrapolateRight: 'clamp'});
  const imgH = (width * 749) / 1350;
  return (
    <div
      style={{
        width,
        borderRadius: 28,
        background: '#fff',
        boxShadow: '0 50px 120px -20px rgba(30,27,75,0.22), 0 0 0 1px rgba(30,27,75,0.06)',
        overflow: 'hidden',
      }}
    >
      <div style={{height: 46, display: 'flex', alignItems: 'center', gap: 10, padding: '0 22px', borderBottom: '1px solid #eef0f7', background: '#fbfcff'}}>
        {['#e5e7eb', '#e5e7eb', '#e5e7eb'].map((c, i) => (
          <div key={i} style={{width: 13, height: 13, borderRadius: 7, background: c}} />
        ))}
      </div>
      <div style={{height: imgH * crop, overflow: 'hidden'}}>
        <Img src={staticFile(src)} style={{width, display: 'block', transform: `scale(${z})`, transformOrigin: origin}} />
      </div>
    </div>
  );
};

const Float: React.FC<{src: string; size: number; style?: React.CSSProperties; delay?: number; amp?: number}> = ({src, size, style, delay = 0, amp = 12}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sp = spring({frame: f - delay, fps, config: {damping: 14, mass: 0.8}});
  return (
    <Img
      src={staticFile(src)}
      style={{
        position: 'absolute',
        width: size,
        opacity: Math.min(1, sp),
        transform: `translateY(${Math.sin((f + delay) / 22) * amp}px) scale(${0.6 + 0.4 * sp})`,
        ...style,
      }}
    />
  );
};

/* ---------------- Scenes ---------------- */

// 1. Hook (0–5s)
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const words = ['Assignments.', 'Exams.', 'Far from home.'];
  const swap = interpolate(f, [88, 104], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Scene dur={150}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div style={{opacity: swap, display: 'flex', gap: 34, position: 'absolute'}}>
          {words.map((w, i) => (
            <Rise key={w} delay={8 + i * 20}>
              <Headline size={92} style={{color: i === 2 ? C.ink : '#9ca3af'}}>
                {w}
              </Headline>
            </Rise>
          ))}
        </div>
        <Sequence from={100} layout="none">
          <div style={{position: 'absolute', textAlign: 'center'}}>
            <Rise>
              <Headline size={120}>Some days, it all adds up.</Headline>
            </Rise>
          </div>
        </Sequence>
        <Sequence from={96} layout="none">
          <Float src="doodle-anxious.png" size={300} style={{left: 810, top: 640}} />
        </Sequence>
      </AbsoluteFill>
    </Scene>
  );
};

// 2. Problem (5–11s)
const Problem: React.FC = () => (
  <Scene dur={180}>
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
      <Rise delay={6}>
        <Headline size={84} style={{color: '#9ca3af'}}>
          Not every feeling needs an appointment.
        </Headline>
      </Rise>
      <div style={{height: 26}} />
      <Rise delay={60}>
        <Headline size={84}>
          But every feeling deserves <Grad>a place.</Grad>
        </Headline>
      </Rise>
    </AbsoluteFill>
  </Scene>
);

// 3. Meet JomLuah (11–17s)
const Meet: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 4, fps, config: {damping: 12, mass: 0.9}});
  return (
    <Scene dur={180}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
        <div style={{transform: `scale(${s}) translateY(${Math.sin(f / 20) * 6}px)`, marginBottom: 30}}>
          <Img src={staticFile('ai-companion-avatar.png')} style={{width: 230, filter: 'drop-shadow(0 30px 40px rgba(86,59,250,0.25))'}} />
        </div>
        <Rise delay={18}>
          <div style={{fontSize: 150, fontWeight: 800, color: C.ink, letterSpacing: '-0.045em', lineHeight: 1}}>
            Jom<Grad>Luah!</Grad>
          </div>
        </Rise>
        <Rise delay={36}>
          <Sub size={40} style={{marginTop: 26}}>
            An AI companion for student emotional well-being.
          </Sub>
        </Rise>
        <Rise delay={56}>
          <div
            style={{
              marginTop: 36,
              display: 'inline-flex',
              padding: '12px 26px',
              borderRadius: 999,
              background: C.soft,
              color: C.primary,
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            Made for UTHM students
          </div>
        </Rise>
      </AbsoluteFill>
    </Scene>
  );
};

// Chat bubble animation
const Bubble: React.FC<{from: number; me?: boolean; text: string}> = ({from, me, text}) => {
  const f = useCurrentFrame();
  const typing = !me && f >= from && f < from + 30;
  const p = interpolate(f - from, [0, 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
  const shown = me ? text : text.slice(0, Math.max(0, Math.floor((f - from - 30) * 2.4)));
  if (f < from) return null;
  return (
    <div style={{display: 'flex', justifyContent: me ? 'flex-end' : 'flex-start', gap: 14, alignItems: 'flex-end', opacity: p, transform: `translateY(${(1 - p) * 20}px)`}}>
      {!me && <Img src={staticFile('ai-companion-avatar.png')} style={{width: 52, height: 52}} />}
      <div
        style={{
          maxWidth: 540,
          padding: '20px 26px',
          borderRadius: 26,
          borderBottomRightRadius: me ? 8 : 26,
          borderBottomLeftRadius: me ? 26 : 8,
          background: me ? C.primary : '#f1f4f8',
          color: me ? '#fff' : C.ink,
          fontSize: 28,
          fontWeight: 500,
          lineHeight: 1.4,
        }}
      >
        {typing ? (
          <span style={{display: 'inline-flex', gap: 8, padding: '6px 0'}}>
            {[0, 1, 2].map((i) => (
              <i key={i} style={{width: 11, height: 11, borderRadius: 6, background: '#9ca3af', opacity: 0.4 + 0.6 * Math.abs(Math.sin((f + i * 6) / 6))}} />
            ))}
          </span>
        ) : (
          shown
        )}
      </div>
    </div>
  );
};

// 4. Companion AI (17–27s)
const Companion: React.FC = () => {
  const f = useCurrentFrame();
  const swap = interpolate(f, [150, 170], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
  return (
    <Scene dur={300}>
      <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 140px', gap: 90}}>
        <div style={{width: 640}}>
          <Rise delay={4}>
            <Eyebrow>Companion AI</Eyebrow>
          </Rise>
          <Rise delay={12}>
            <Headline style={{marginTop: 18}}>
              Talk it out.
              <br />
              <Grad>Anytime.</Grad>
            </Headline>
          </Rise>
          <Rise delay={24}>
            <Sub style={{marginTop: 30}}>A gentle AI that listens without judging, day or night.</Sub>
          </Rise>
          <Sequence from={160} layout="none">
            <Rise>
              <div style={{marginTop: 36, display: 'flex', alignItems: 'center', gap: 16, fontSize: 28, fontWeight: 600, color: C.ink}}>
                <div style={{width: 44, height: 44, borderRadius: 22, background: C.soft, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.primary, fontWeight: 800}}>✓</div>
                Remembers what matters, if you allow it.
              </div>
            </Rise>
          </Sequence>
        </div>
        <div style={{flex: 1, position: 'relative', height: 700}}>
          {/* animated chat */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 1 - swap,
              transform: `scale(${1 - swap * 0.04})`,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                background: '#fff',
                borderRadius: 34,
                padding: 40,
                boxShadow: '0 50px 120px -20px rgba(30,27,75,0.18), 0 0 0 1px rgba(30,27,75,0.05)',
                display: 'flex',
                flexDirection: 'column',
                gap: 22,
                minHeight: 520,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 18, borderBottom: '1px solid #eef0f7', fontSize: 26, fontWeight: 700, color: C.ink}}>
                <div style={{width: 14, height: 14, borderRadius: 7, background: '#22c55e'}} />
                JomLuah Companion AI
              </div>
              <Bubble from={20} me text="I can't focus. My exam is tomorrow and I feel so stressed." />
              <Bubble from={44} text="That sounds really heavy. Want to try a 1-minute breathing reset together?" />
              <Bubble from={128} me text="Okay, let's try." />
            </div>
          </div>
          {/* real screenshot */}
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', opacity: swap, transform: `translateY(${(1 - swap) * 40}px)`}}>
            <Device src="chat.png" width={1000} dur={150} zoomFrom={1.0} zoomTo={1.05} origin="70% 30%" />
          </div>
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

// Generic feature layout: screenshot + text
const Feature: React.FC<{
  dur: number;
  eyebrow: string;
  title: React.ReactNode;
  sub: string;
  src: string;
  reverse?: boolean;
  doodle?: string;
  crop?: number;
}> = ({dur, eyebrow, title, sub, src, reverse, doodle, crop}) => (
  <Scene dur={dur}>
    <AbsoluteFill style={{flexDirection: reverse ? 'row-reverse' : 'row', alignItems: 'center', padding: '0 130px', gap: 100}}>
      <div style={{width: 600, position: 'relative'}}>
        <Rise delay={4}>
          <Eyebrow>{eyebrow}</Eyebrow>
        </Rise>
        <Rise delay={12}>
          <Headline style={{marginTop: 18}}>{title}</Headline>
        </Rise>
        <Rise delay={24}>
          <Sub style={{marginTop: 30}}>{sub}</Sub>
        </Rise>
      </div>
      <div style={{flex: 1, position: 'relative'}}>
        <Rise delay={10} y={60} dur={30}>
          <Device src={src} width={1000} dur={dur} crop={crop} />
        </Rise>
        {doodle && <Float src={doodle} size={230} delay={36} style={{right: -70, bottom: -110}} />}
      </div>
    </AbsoluteFill>
  </Scene>
);

// 6. Mood analysis (designed chart, 34–41s)
const Mood: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const vals = [2, 2.6, 2.2, 3.1, 3.6, 4.2, 4.6];
  const icon = (v: number) => (v < 2.5 ? 'mood-sad.png' : v < 3.3 ? 'mood-neutral.png' : v < 4.2 ? 'mood-good.png' : 'mood-happy.png');
  return (
    <Scene dur={210}>
      <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 130px', gap: 100}}>
        <div style={{width: 600}}>
          <Rise delay={4}>
            <Eyebrow>Mood analysis</Eyebrow>
          </Rise>
          <Rise delay={12}>
            <Headline style={{marginTop: 18}}>
              See how you&apos;ve <Grad>been feeling.</Grad>
            </Headline>
          </Rise>
          <Rise delay={24}>
            <Sub style={{marginTop: 30}}>Quick morning and evening check-ins turn into gentle weekly insights.</Sub>
          </Rise>
        </div>
        <div style={{flex: 1}}>
          <Rise delay={8} y={60} dur={30}>
            <div
              style={{
                background: '#fff',
                borderRadius: 34,
                padding: '48px 56px 40px',
                boxShadow: '0 50px 120px -20px rgba(30,27,75,0.18), 0 0 0 1px rgba(30,27,75,0.05)',
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
                <div style={{fontSize: 34, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em'}}>Your week</div>
                <div style={{fontSize: 22, fontWeight: 700, color: C.primary, background: C.soft, padding: '8px 18px', borderRadius: 999}}>Feeling lighter ↑</div>
              </div>
              <div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 440, marginTop: 30, gap: 26}}>
                {vals.map((v, i) => {
                  const sp = spring({frame: f - 30 - i * 7, fps, config: {damping: 16}});
                  const h = (v / 5) * 330 * sp;
                  return (
                    <div key={i} style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%'}}>
                      <Img src={staticFile(icon(v))} style={{width: 68, opacity: sp, transform: `scale(${0.5 + 0.5 * sp})`, marginBottom: 12}} />
                      <div
                        style={{
                          width: '100%',
                          height: h,
                          borderRadius: 18,
                          background: i === 6 ? GRADIENT : `linear-gradient(180deg, ${C.soft2}, ${C.soft})`,
                        }}
                      />
                      <div style={{marginTop: 16, fontSize: 22, fontWeight: 600, color: C.muted}}>{days[i]}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Rise>
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

// 7. Idea board + memories (41–47s)
const IdeasMemories: React.FC = () => (
  <Scene dur={180}>
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 120}}>
      <Rise delay={4}>
        <Eyebrow>Idea board · Memories</Eyebrow>
      </Rise>
      <Rise delay={12}>
        <Headline size={84} style={{marginTop: 16, textAlign: 'center'}}>
          Plans, notes and moments. <Grad>Kept together.</Grad>
        </Headline>
      </Rise>
      <div style={{display: 'flex', gap: 60, marginTop: 70}}>
        <Rise delay={24} y={60} dur={30}>
          <Device src="ideas.png" width={800} crop={0.78} dur={180} origin="30% 10%" />
        </Rise>
        <Rise delay={36} y={60} dur={30}>
          <Device src="memories.png" width={800} crop={0.78} dur={180} origin="30% 10%" />
        </Rise>
      </div>
    </AbsoluteFill>
  </Scene>
);

// icons for privacy cards
const Icon: React.FC<{kind: 'lock' | 'chart' | 'shield'}> = ({kind}) => (
  <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={C.primary} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'lock' && (
      <>
        <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      </>
    )}
    {kind === 'chart' && <path d="M3 17l5-5 4 3 8-8M15 7h5v5" />}
    {kind === 'shield' && (
      <>
        <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.3-7.5 9.5-4.3-1.2-7.5-5-7.5-9.5V6L12 3z" />
        <path d="M12 9.5v6M9 12.5h6" />
      </>
    )}
  </svg>
);

// 8. Safety & privacy (47–54s)
const Privacy: React.FC = () => {
  const cards: {k: 'lock' | 'chart' | 'shield'; t: string; d: string}[] = [
    {k: 'lock', t: 'Encrypted in your browser', d: 'Your chats are encrypted on your device before they are saved.'},
    {k: 'chart', t: 'Trends, not transcripts', d: 'Counsellors see mood trends only. Chats and journals stay yours.'},
    {k: 'shield', t: 'Help when it matters', d: 'Safety alerts let a UTHM PCU counsellor reach out early.'},
  ];
  return (
    <Scene dur={210}>
      <AbsoluteFill style={{alignItems: 'center', paddingTop: 150}}>
        <Rise delay={4}>
          <Eyebrow>Safety and privacy</Eyebrow>
        </Rise>
        <Rise delay={12}>
          <Headline size={110} style={{marginTop: 16, textAlign: 'center'}}>
            Private <Grad>by design.</Grad>
          </Headline>
        </Rise>
        <div style={{display: 'flex', gap: 40, marginTop: 90}}>
          {cards.map((c, i) => (
            <Rise key={c.t} delay={34 + i * 14} y={50} dur={26}>
              <div
                style={{
                  width: 500,
                  height: 400,
                  background: '#fff',
                  borderRadius: 32,
                  padding: 44,
                  boxShadow: '0 40px 100px -30px rgba(30,27,75,0.2), 0 0 0 1px rgba(30,27,75,0.05)',
                }}
              >
                <div style={{width: 84, height: 84, borderRadius: 24, background: C.soft, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                  <Icon kind={c.k} />
                </div>
                <div style={{fontSize: 34, fontWeight: 800, color: C.ink, marginTop: 30, letterSpacing: '-0.02em'}}>{c.t}</div>
                <div style={{fontSize: 26, fontWeight: 500, color: C.muted, marginTop: 14, lineHeight: 1.45}}>{c.d}</div>
              </div>
            </Rise>
          ))}
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

// 9. CTA (54–60s)
const CTA: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const first = interpolate(f, [60, 76], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const s = spring({frame: f - 74, fps, config: {damping: 13}});
  const end = interpolate(f, [168, 180], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Scene dur={180} out={false}>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', opacity: end}}>
        <div style={{position: 'absolute', opacity: first}}>
          <Rise delay={4}>
            <Headline size={110}>Take a breath.</Headline>
          </Rise>
          <Rise delay={22}>
            <Headline size={72} style={{marginTop: 20, color: C.body, fontWeight: 700}}>
              You&apos;re <Grad>doing better</Grad> than you think.
            </Headline>
          </Rise>
        </div>
        <Sequence from={70} layout="none">
          <div style={{position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 30, transform: `scale(${0.8 + 0.2 * s})`, opacity: s}}>
              <Img src={staticFile('ai-companion-avatar.png')} style={{width: 150}} />
              <div style={{fontSize: 130, fontWeight: 800, color: C.ink, letterSpacing: '-0.045em'}}>
                Jom<Grad>Luah!</Grad>
              </div>
            </div>
            <Rise delay={14}>
              <Sub size={36} style={{marginTop: 18}}>Your companion for the little moments.</Sub>
            </Rise>
            <Rise delay={26}>
              <div style={{display: 'flex', gap: 24, marginTop: 50, alignItems: 'center'}}>
                <div
                  style={{
                    background: GRADIENT,
                    color: '#fff',
                    fontSize: 30,
                    fontWeight: 700,
                    padding: '24px 48px',
                    borderRadius: 999,
                    boxShadow: '0 20px 50px -10px rgba(79,70,229,0.5)',
                  }}
                >
                  Create your free account →
                </div>
              </div>
            </Rise>
            <Rise delay={36}>
              <div style={{fontSize: 30, fontWeight: 600, color: C.primary, marginTop: 34, letterSpacing: '-0.01em'}}>jomluahv2.vercel.app</div>
            </Rise>
          </div>
          <Float src="doodle-waving.png" size={260} delay={20} style={{left: 160, top: 560}} />
          <Float src="doodle-celebrating.png" size={260} delay={30} style={{right: 160, top: 520}} />
        </Sequence>
      </AbsoluteFill>
    </Scene>
  );
};

export const Promo: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const vol = interpolate(f, [0, 30, 1700, 1800], [0, 0.85, 0.85, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{fontFamily: `'${FONT}', sans-serif`, background: '#fff'}}>
      <Background />
      <Audio src={staticFile('music.wav')} volume={vol} />
      <Sequence from={0} durationInFrames={150}>
        <Hook />
      </Sequence>
      <Sequence from={150} durationInFrames={180}>
        <Problem />
      </Sequence>
      <Sequence from={330} durationInFrames={180}>
        <Meet />
      </Sequence>
      <Sequence from={510} durationInFrames={300}>
        <Companion />
      </Sequence>
      <Sequence from={810} durationInFrames={210}>
        <Feature
          dur={210}
          eyebrow="Journal"
          title={
            <>
              Write it <Grad>down.</Grad>
            </>
          }
          sub="A private, paper-like space for how today feels. One honest line is enough."
          src="journal.png"
          reverse
          doodle="journal-notepad.png"
        />
      </Sequence>
      <Sequence from={1020} durationInFrames={210}>
        <Mood />
      </Sequence>
      <Sequence from={1230} durationInFrames={180}>
        <IdeasMemories />
      </Sequence>
      <Sequence from={1410} durationInFrames={210}>
        <Privacy />
      </Sequence>
      <Sequence from={1620} durationInFrames={180}>
        <CTA />
      </Sequence>
    </AbsoluteFill>
  );
};
