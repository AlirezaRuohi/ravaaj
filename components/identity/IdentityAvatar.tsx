import { PlusBadge } from "./PlusBadge";
import { UserAvatar } from "@/components/UserAvatar";

type IdentityAvatarProps = {
  avatar?: string | null;
  name?: string | null;
  plusBadge?: boolean;
  className?: string;
  avatarClassName?: string;
  imgClassName?: string;
};

export function IdentityAvatar({
  avatar,
  name,
  plusBadge = false,
  className = "",
  avatarClassName = "",
  imgClassName,
}: IdentityAvatarProps) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} data-identity-avatar="true">
      <UserAvatar
        avatar={avatar}
        name={name}
        className={`h-full w-full ${avatarClassName}`}
        imgClassName={imgClassName}
      />
      {plusBadge ? (
        <PlusBadge avatar className="absolute -bottom-[6%] -end-[6%] z-10 shadow-[0_4px_12px_rgba(180,83,9,0.22)]" />
      ) : null}
    </span>
  );
}
