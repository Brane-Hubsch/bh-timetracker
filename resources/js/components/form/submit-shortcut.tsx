import { isMac } from '@/lib/shortcuts';

function labelShortcut(hint: HTMLSpanElement | null) {
    const button = hint?.closest('button');
    if (!button) return;

    // React Aria does not forward aria-keyshortcuts from Button props.
    button.setAttribute(
        'aria-keyshortcuts',
        isMac() ? 'Meta+Enter' : 'Control+Enter',
    );
    return () => button.removeAttribute('aria-keyshortcuts');
}

/**
 * A small "⌘↵" (or "Ctrl ↵") hint inside a dialog's save button, on desktop only, so the
 * shortcut can be discovered. Screen readers get it from `aria-keyshortcuts` on the button.
 */
export function SubmitShortcutHint() {
    return (
        <span
            aria-hidden="true"
            className="hidden rounded-[5px] bg-current/15 px-1.5 text-[11px]/4 font-medium md:inline-block"
            ref={labelShortcut}
        >
            {isMac() ? '⌘↵' : 'Ctrl ↵'}
        </span>
    );
}
