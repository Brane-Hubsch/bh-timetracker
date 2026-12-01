/**
 * Snow that settles along the bottom of the screen and can be shovelled away. The drift is a row of
 * narrow columns with a depth each; landing flakes add to them, neighbouring columns even out like
 * loose snow, and shovelled snow is thrown in the direction of the movement and lands again.
 *
 * Like real snow it never fills up into a flat slab: wind shapes it into drifts. Each spot holds as
 * much snow as a slowly wandering drift pattern allows (`capacity`); less sticks the fuller it is, the
 * wind blows any excess on downwind, and old snow slowly packs together.
 */
const COLUMN_WIDTH = 4;
const MAX_DEPTH = 52;
/** Share of the depth that packs away per frame, about 3 % a minute. */
const COMPACTION = 0.000008;
/** Largest height difference between neighbouring columns before snow slides down. */
const MAX_SLOPE = 2.4;
const MAX_THROWN = 400;
const SHOVEL_REACH = 26;

type ThrownSnow = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    amount: number;
};

export class SnowDrift {
    private depths = new Float32Array(0);
    private thrown: ThrownSnow[] = [];
    /** Phases of the drift pattern, random so each page load gets its own landscape. */
    private readonly phases = [0, 0, 0].map(() => Math.random() * Math.PI * 2);
    /** How far the wind has moved the drift pattern, in CSS pixels. */
    private shift = 0;

    resize(width: number): void {
        const count = Math.ceil(width / COLUMN_WIDTH) + 1;
        if (count === this.depths.length) {
            return;
        }
        const previous = this.depths;
        this.depths = new Float32Array(count);
        for (let column = 0; column < count; column++) {
            const source = Math.floor((column / count) * previous.length);
            this.depths[column] = previous[source] ?? 0;
        }
    }

    /** Depth of the snow at an x position, in CSS pixels. */
    depthAt(x: number): number {
        return this.depths[this.column(x)] ?? 0;
    }

    /** A falling flake settles here; bigger flakes add more snow. */
    land(x: number, radius: number): void {
        const column = this.column(x);
        const amount = 2.4 * radius;
        for (let offset = -4; offset <= 4; offset++) {
            const target = column + offset;
            if (target < 0 || target >= this.depths.length) {
                continue;
            }
            // Less sticks the closer the spot is to what the drift pattern lets it hold.
            const room = Math.max(
                0,
                1 - this.depths[target] / this.capacity(target),
            );
            this.add(target, amount * (1 - Math.abs(offset) / 5) * 0.5 * room);
        }
    }

    /**
     * Push snow away where the shovel moves through the drift. `dx` is the horizontal movement since the
     * last event; the snow flies that way.
     */
    shovel(x: number, y: number, dx: number, height: number): void {
        if (y < height - this.depthAt(x) - 14) {
            return;
        }
        const direction =
            dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx);
        const force = Math.min(Math.abs(dx), 40);
        const first = this.column(x - SHOVEL_REACH);
        const last = this.column(x + SHOVEL_REACH);

        for (let column = first; column <= last; column++) {
            const depth = this.depths[column];
            if (!depth) {
                continue;
            }
            const distance = Math.abs(column * COLUMN_WIDTH - x) / SHOVEL_REACH;
            const taken = Math.min(
                depth,
                (4 + force * 0.25) * (1 - distance * 0.7),
            );
            if (taken <= 0) {
                continue;
            }
            this.depths[column] = depth - taken;

            if (this.thrown.length < MAX_THROWN) {
                this.thrown.push({
                    x: column * COLUMN_WIDTH,
                    y: height - (depth - taken) - 2,
                    vx: direction * (4 + force * 0.35 + Math.random() * 4),
                    vy: -(3 + Math.random() * 4 + force * 0.06),
                    amount: taken,
                });
            }
        }
    }

    /**
     * The snowblower eats the snow in front of it (`frontX` is its front edge, `direction` 1 for right,
     * -1 for left) and sprays it high out of the chute at (`chuteX`, `chuteY`), backwards.
     */
    blow(
        frontX: number,
        direction: 1 | -1,
        chuteX: number,
        chuteY: number,
    ): void {
        const first = this.column(Math.min(frontX, frontX + direction * 14));
        const last = this.column(Math.max(frontX, frontX + direction * 14));
        let eaten = 0;

        // The auger clears down to the ground.
        for (let column = first; column <= last; column++) {
            eaten += this.depths[column];
            this.depths[column] = 0;
        }

        // A stream of small clumps carrying the eaten snow.
        const clumps = Math.min(
            Math.ceil(eaten / 3),
            MAX_THROWN - this.thrown.length,
        );
        for (let index = 0; index < clumps; index++) {
            this.thrown.push({
                x: chuteX + (Math.random() - 0.5) * 4,
                y: chuteY,
                vx: -direction * (2.5 + Math.random() * 4),
                vy: -(7 + Math.random() * 4),
                amount: eaten / clumps,
            });
        }
    }

    /**
     * Let thrown snow fly and land, the wind reshape the drifts (`wind` is the breeze, positive to the
     * right) and loose snow slide down slopes.
     */
    update(step: number, width: number, height: number, wind: number): void {
        for (let index = this.thrown.length - 1; index >= 0; index--) {
            const snow = this.thrown[index];
            snow.vy += 0.25 * step;
            snow.vx *= 0.99 ** step;
            snow.x += snow.vx * step;
            snow.y += snow.vy * step;

            if (snow.x < -10 || snow.x > width + 10) {
                this.thrown.splice(index, 1);
            } else if (snow.vy > 0 && snow.y >= height - this.depthAt(snow.x)) {
                // Shovelled snow packs together, so only part of it adds to the drift where it lands.
                const column = this.column(snow.x);
                this.add(column, snow.amount * 0.2);
                this.add(column - 1, snow.amount * 0.1);
                this.add(column + 1, snow.amount * 0.1);
                this.thrown.splice(index, 1);
            }
        }

        // The drift pattern wanders slowly with the wind; snow above what a spot holds blows on downwind.
        this.shift += wind * 0.05 * step;
        const downwind = wind >= 0 ? 1 : -1;
        const strength = Math.min(1, Math.abs(wind));
        for (let column = 0; column < this.depths.length; column++) {
            const depth = this.depths[column];
            const excess = depth - this.capacity(column);
            let next = depth * (1 - COMPACTION * step);
            if (excess > 0) {
                const blown = excess * 0.02 * strength * step;
                next -= blown;
                this.add(column + downwind, blown);
            }
            this.depths[column] = next;
        }

        // Snow only slides where it is steeper than about 30°, so shovelled paths stay open.
        for (let pass = 0; pass < 2; pass++) {
            const forward = pass % 2 === 0;
            for (let index = 0; index < this.depths.length - 1; index++) {
                const column = forward ? index : this.depths.length - 2 - index;
                const difference =
                    this.depths[column] - this.depths[column + 1];
                if (Math.abs(difference) > MAX_SLOPE) {
                    const moved = (Math.abs(difference) - MAX_SLOPE) / 2;
                    const from = difference > 0 ? column : column + 1;
                    const to = difference > 0 ? column + 1 : column;
                    this.depths[from] -= moved;
                    this.depths[to] += moved;
                }
            }
        }
    }

    draw(
        context: CanvasRenderingContext2D,
        width: number,
        height: number,
        isDark: boolean,
    ): void {
        if (this.depths.length === 0) {
            return;
        }
        const fill = isDark ? 'rgba(241, 245, 249, 0.96)' : '#ffffff';

        context.beginPath();
        context.moveTo(0, height);
        this.traceSurface(context, height);
        context.lineTo(width, height);
        context.closePath();

        const shade = context.createLinearGradient(
            0,
            height - MAX_DEPTH,
            0,
            height,
        );
        shade.addColorStop(0, fill);
        shade.addColorStop(1, isDark ? 'rgba(203, 213, 225, 0.96)' : '#d5dee8');
        context.fillStyle = shade;
        context.fill();

        if (!isDark) {
            // A faint edge, so white snow shows against a light page.
            context.strokeStyle = 'rgba(100, 116, 139, 0.55)';
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(0, height - this.depths[0]);
            this.traceSurface(context, height);
            context.stroke();
        }

        context.fillStyle = fill;
        context.beginPath();
        for (const snow of this.thrown) {
            const radius = 1 + Math.min(snow.amount, 3) / 2;
            context.moveTo(snow.x + radius, snow.y);
            context.arc(snow.x, snow.y, radius, 0, Math.PI * 2);
        }
        context.fill();
    }

    /** The drift's surface as a smooth curve through the column tops. */
    private traceSurface(
        context: CanvasRenderingContext2D,
        height: number,
    ): void {
        const y = (column: number) => height - this.depths[column];
        context.lineTo(0, y(0));
        for (let column = 1; column < this.depths.length; column++) {
            const midX = (column - 0.5) * COLUMN_WIDTH;
            const midY = (y(column - 1) + y(column)) / 2;
            context.quadraticCurveTo(
                (column - 1) * COLUMN_WIDTH,
                y(column - 1),
                midX,
                midY,
            );
        }
        context.lineTo(
            (this.depths.length - 1) * COLUMN_WIDTH,
            y(this.depths.length - 1),
        );
    }

    /** How much snow a column holds at most right now: rolling drifts of a few sizes, 25–100 %. */
    private capacity(column: number): number {
        const x = column * COLUMN_WIDTH - this.shift;
        const [first, second, third] = this.phases;
        const shape =
            0.62 +
            0.22 * Math.sin(x / 96 + first) +
            0.11 * Math.sin(x / 37 + second) +
            0.05 * Math.sin(x / 15 + third);

        return MAX_DEPTH * Math.min(1, Math.max(0.25, shape));
    }

    private column(x: number): number {
        return Math.max(
            0,
            Math.min(this.depths.length - 1, Math.round(x / COLUMN_WIDTH)),
        );
    }

    private add(column: number, amount: number): void {
        if (column < 0 || column >= this.depths.length) {
            return;
        }
        this.depths[column] = Math.min(MAX_DEPTH, this.depths[column] + amount);
    }
}
