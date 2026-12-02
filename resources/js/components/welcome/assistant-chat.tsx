import { useEffect, useState } from 'react';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useTranslation } from '@/lib/i18n';

const TYPING_DELAY = 28;
const PAUSE_AFTER_ANSWER = 3200;

/**
 * A looping conversation with an AI assistant that uses the MCP tools. Decorative: the section
 * heading and text describe the same thing for screen readers.
 */
export function AssistantChat() {
    const { t } = useTranslation();
    const conversations = [
        {
            question: t(
                'Add 3 hours on Acme web shop yesterday afternoon, debugging the checkout.',
            ),
            answer: t(
                'Done! Thursday 13:00–16:00 on Acme web shop, 3.0 h, billable.',
            ),
        },
        {
            question: t('How much is left of the estimate on Brand refresh?'),
            answer: t(
                '38.5 of 60 hours are used, so 21.5 hours are left. You are on pace.',
            ),
        },
        {
            question: t("I'm home with a sick child tomorrow."),
            answer: t(
                'Registered: care of a sick child (VAB) on Friday, a whole working day.',
            ),
        },
        {
            question: t('Make a report per client for November as a PDF.'),
            answer: t('Here is the link to the PDF: 4 clients, 412.5 hours.'),
        },
    ];

    const [index, setIndex] = useState(0);
    const [typed, setTyped] = useState(0);
    const [answered, setAnswered] = useState(false);
    const conversation = conversations[index % conversations.length];
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

    useEffect(() => {
        if (reduceMotion) {
            return;
        }

        if (typed < conversation.question.length) {
            const timeout = window.setTimeout(
                () => setTyped((current) => current + 1),
                TYPING_DELAY,
            );

            return () => window.clearTimeout(timeout);
        }

        if (!answered) {
            const timeout = window.setTimeout(() => setAnswered(true), 700);

            return () => window.clearTimeout(timeout);
        }

        const timeout = window.setTimeout(() => {
            setIndex((current) => current + 1);
            setTyped(0);
            setAnswered(false);
        }, PAUSE_AFTER_ANSWER);

        return () => window.clearTimeout(timeout);
    }, [typed, answered, conversation.question.length, reduceMotion]);

    const question = reduceMotion
        ? conversation.question
        : conversation.question.slice(0, typed);
    const showAnswer = reduceMotion || answered;
    const isTyping =
        !reduceMotion && typed >= conversation.question.length && !answered;

    return (
        <div
            aria-hidden="true"
            className="flex min-h-72 flex-col justify-end gap-3 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur sm:p-6"
        >
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-white px-4 py-3 text-sm text-zinc-900">
                {question}
                {!reduceMotion && typed < conversation.question.length && (
                    <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-zinc-900 motion-safe:animate-pulse" />
                )}
            </div>

            {isTyping && (
                <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-white/10 px-4 py-3">
                    {[0, 150, 300].map((delay) => (
                        <span
                            key={delay}
                            className="size-1.5 rounded-full bg-white/70 motion-safe:animate-bounce"
                            style={{ animationDelay: `${delay}ms` }}
                        />
                    ))}
                </div>
            )}

            {showAnswer && (
                <div className="max-w-[85%] animate-enter rounded-2xl rounded-bl-md bg-accent px-4 py-3 text-sm text-accent-foreground">
                    {conversation.answer}
                </div>
            )}
        </div>
    );
}
