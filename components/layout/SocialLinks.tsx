import { SiFacebook, SiInstagram, SiX, SiYoutube } from "@icons-pack/react-simple-icons";
import { SOCIAL_LINKS } from "@/lib/social";

const networks = [
  { name: "Facebook", href: SOCIAL_LINKS.facebook, Icon: SiFacebook, color: "bg-[#3b5998]" },
  { name: "Instagram", href: SOCIAL_LINKS.instagram, Icon: SiInstagram, color: "bg-gradient-to-tr from-[#f09433] via-[#e6683c] to-[#bc1888]" },
  { name: "X", href: SOCIAL_LINKS.x, Icon: SiX, color: "bg-[#00acee]" },
  { name: "YouTube", href: SOCIAL_LINKS.youtube, Icon: SiYoutube, color: "bg-[#c4302b]" },
];

export default function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "flex items-center gap-1" : "flex items-center gap-3"}>
      {networks.map(({ name, href, Icon, color }) => (
        <a
          key={name}
          href={href}
          aria-label={name}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${compact ? "hover:bg-white/15" : color}`}
        >
          <Icon size={compact ? 18 : 16} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
