import faceSvg from '@/assets/install-icon-face.svg?raw';
import handUrl from '@/assets/install-icon-hand.svg';

const ICON_SIZE = 32;
const IDLE_COLOR = '#7C3AED';
const TIMER_REST_COLOR = '#A91D32';
const TIMER_PEAK_COLOR = '#DC3946';
const SAVE_FRAME_COUNT = 10;
// Chromium coalesces tab UI updates over 200 ms. Hold each angle long enough to be painted.
const SAVE_FRAME_INTERVAL_MS = 240;
const TIMER_FRAME_COUNT = 24;
const TIMER_FRAME_INTERVAL_MS = 60;
const TIMER_REVOLUTION_MS = 2400;

async function loadImage(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();

    return image;
}

function loadFace(color: string) {
    const svg = faceSvg.replace(`fill="${IDLE_COLOR}"`, `fill="${color}"`);

    return loadImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
}

async function loadFrameRenderer() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ICON_SIZE;
    const context = canvas.getContext('2d');

    if (!context) {
        return null;
    }

    const [idleFace, timerFace, peakFace, hand] = await Promise.all([
        loadFace(IDLE_COLOR),
        loadFace(TIMER_REST_COLOR),
        loadFace(TIMER_PEAK_COLOR),
        loadImage(handUrl),
    ]);
    const saveFrames = new Map<number, string>();
    const timerFrames = new Map<number, string>();
    const pulseEffect = new KeyframeEffect(null, [], {
        duration: 1,
        easing: 'ease-in-out',
        fill: 'both',
    });
    const pulse = new Animation(pulseEffect);
    // The pivot is the bottom of the T's stem in the 72 px artwork.
    const pivotX = ICON_SIZE / 2;
    const pivotY = (41.625 / 72) * ICON_SIZE;

    return (frame: number, timerRunning: boolean) => {
        const frames = timerRunning ? timerFrames : saveFrames;
        const cached = frames.get(frame);

        if (cached) {
            return cached;
        }

        const turn =
            frame / (timerRunning ? TIMER_FRAME_COUNT : SAVE_FRAME_COUNT);
        context.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
        context.drawImage(
            timerRunning ? timerFace : idleFace,
            0,
            0,
            ICON_SIZE,
            ICON_SIZE,
        );

        if (timerRunning && frame !== 0) {
            pulse.currentTime = 1 - Math.abs(2 * turn - 1);
            context.save();
            // Preserve the alpha of the antialiased corners while blending the two faces.
            context.globalCompositeOperation = 'source-atop';
            context.globalAlpha = pulseEffect.getComputedTiming().progress ?? 0;
            context.drawImage(peakFace, 0, 0, ICON_SIZE, ICON_SIZE);
            context.restore();
        }

        context.save();
        context.translate(pivotX, pivotY);
        context.rotate(turn * Math.PI * 2);
        context.drawImage(hand, -pivotX, -pivotY, ICON_SIZE, ICON_SIZE);
        context.restore();

        const url = canvas.toDataURL();
        frames.set(frame, url);

        return url;
    };
}

export function createFaviconAnimation() {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const staticIcons = document.head.querySelectorAll('link[rel="icon"]');
    const animatedIcon = document.createElement('link');
    animatedIcon.rel = 'icon';
    animatedIcon.type = 'image/png';
    animatedIcon.sizes.add(`${ICON_SIZE}x${ICON_SIZE}`);

    let renderer: ReturnType<typeof loadFrameRenderer> | undefined;
    let timerRunning = false;
    let pendingSaves = 0;
    let timeout: number | undefined;

    const shouldShow = () =>
        timerRunning || (!motion.matches && pendingSaves > 0);

    function stop() {
        window.clearTimeout(timeout);
        timeout = undefined;

        if (animatedIcon.isConnected) {
            document.head.append(...staticIcons);
            animatedIcon.remove();
        }
    }

    async function start() {
        if (animatedIcon.isConnected || !shouldShow()) {
            return;
        }

        const render = await (renderer ??= loadFrameRenderer().catch(
            () => null,
        ));

        if (!render || animatedIcon.isConnected || !shouldShow()) {
            return;
        }

        const startedAt = performance.now();
        let saveFrame = 0;

        const update = () => {
            if (!timerRunning && saveFrame === SAVE_FRAME_COUNT) {
                pendingSaves -= 1;

                if (pendingSaves === 0) {
                    stop();
                    return;
                }

                saveFrame = 0;
            }

            let frame = 0;

            if (!timerRunning) {
                frame = saveFrame++;
            } else if (!motion.matches) {
                frame =
                    Math.round(
                        ((performance.now() - startedAt) /
                            TIMER_REVOLUTION_MS) *
                            TIMER_FRAME_COUNT,
                    ) % TIMER_FRAME_COUNT;
            }

            const url = render(frame, timerRunning);

            if (animatedIcon.href !== url) {
                animatedIcon.href = url;
            }

            if (!animatedIcon.isConnected) {
                // Browsers can keep choosing the ICO while it is listed as a candidate.
                document.head.append(animatedIcon);
                staticIcons.forEach((icon) => icon.remove());
            }

            if (!motion.matches) {
                timeout = window.setTimeout(
                    update,
                    timerRunning
                        ? TIMER_FRAME_INTERVAL_MS
                        : SAVE_FRAME_INTERVAL_MS,
                );
            }
        };

        update();
    }

    motion.addEventListener('change', () => {
        pendingSaves = 0;
        stop();
        void start();
    });

    return {
        setTimerRunning(running: boolean) {
            if (timerRunning !== running) {
                timerRunning = running;
                pendingSaves = 0;
                stop();
                void start();
            }
        },
        playSave() {
            if (!timerRunning && !motion.matches) {
                pendingSaves += 1;
                void start();
            }
        },
    };
}
