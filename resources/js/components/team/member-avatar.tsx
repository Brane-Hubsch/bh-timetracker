import { Avatar } from '@heroui/react';
import { PersonAvatarFallback } from '@/components/person-avatar-fallback';
import { cn } from '@/lib/utils';

export function MemberAvatar({
    name,
    avatar,
    large = false,
    className,
}: {
    name: string;
    avatar: string | null;
    large?: boolean;
    className?: string;
}) {
    return (
        <Avatar
            className={cn(
                large ? 'size-14' : 'size-9',
                'shrink-0 [--avatar-radius:9999px]',
                className,
            )}
        >
            {avatar && (
                <Avatar.Image src={avatar} alt="" className="object-cover" />
            )}
            <PersonAvatarFallback name={name} />
        </Avatar>
    );
}
