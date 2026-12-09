import type { Profile } from '@/lib/domain';
import { defaultAvatarId } from '@/lib/default-avatar';
import { avatarOptions, useAvatar } from './avatar-store';
import { Avatar } from './screen-kit';

/**
 * Bir kişinin avatarı. Önce kişinin Ayarlar'da seçtiği avatar (bu tarayıcıda saklanır),
 * yoksa varsayılan avatar. Kişi bilinmiyorsa (atanmamış) boş "?" çemberi gösterilir.
 * Baş harfli Avatar yalnızca bu bileşenin içinde ve bilinmeyen kişi için kalır.
 */
export function UserAvatar({ user, size }: { user?: Pick<Profile, 'id' | 'name'> | null; size?: 'sm' | 'md' | 'lg' }) {
  if (!user) return <Avatar size={size} />;
  return <KnownUserAvatar user={user} size={size} />;
}

// Hook koşullu çağrılamadığı için bilinen kişi ayrı bileşende.
function KnownUserAvatar({ user, size }: { user: Pick<Profile, 'id' | 'name'>; size?: 'sm' | 'md' | 'lg' }) {
  const { avatarSrc } = useAvatar(user.id);
  const fallback = avatarOptions.find(a => a.id === defaultAvatarId(user))?.src ?? null;
  return <Avatar name={user.name} src={avatarSrc ?? fallback} size={size} />;
}
