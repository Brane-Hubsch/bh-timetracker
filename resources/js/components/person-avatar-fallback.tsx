import { Avatar } from '@heroui/react';
import { useInitials } from '@/hooks/use-initials';

const gradients = [
    '#8498EE, #9ED1F4 45%, #E4F4FC',
    '#C994E8, #F0BAE4 45%, #FFF0F8',
    '#7CB8F1, #9EE0ED 45%, #E2F9F7',
    '#9386E8, #A3C9F0 45%, #E7F3FC',
    '#EEA286, #F5C6A9 45%, #FFF1DD',
    '#79C6A6, #A4DED0 45%, #E6F7E9',
];

export function PersonAvatarFallback({
    name,
    className,
    singleInitial = false,
}: {
    name: string;
    className?: string;
    singleInitial?: boolean;
}) {
    const getInitials = useInitials();
    const initials = getInitials(name);
    const normalizedName = name.trim().normalize().toLowerCase();
    let hash = 0;

    for (let index = 0; index < normalizedName.length; index++) {
        hash = (Math.imul(hash, 31) + normalizedName.charCodeAt(index)) >>> 0;
    }

    return (
        <Avatar.Fallback
            className={className}
            style={{
                backgroundImage: `radial-gradient(ellipse 90% 92% at 69% 83%, ${gradients[hash % gradients.length]})`,
            }}
        >
            <span className="text-[0.9em] leading-none text-black/70">
                {singleInitial ? initials.slice(0, 1) : initials}
            </span>
        </Avatar.Fallback>
    );
}
