import { PlusBadge } from "./PlusBadge";
import { UserAvatar } from "@/components/UserAvatar";

type IdentityAvatarProps = {
  avatar?: string | null;
  name?: string | null;
  plusBadge?: boolean;
  className?: string;
};

export function IdentityAvatar({
  avatar,
  name,
  plusBadge = false,
  className = "",
}: IdentityAvatarProps) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <UserAvatar avatar={avatar} name={name} className="h-full w-full" />
      {plusBadge ? (
        <span className="absolute -right-1 -top-1">
          <PlusBadge />
        </span>
      ) : null}
    </span>
  );
}
