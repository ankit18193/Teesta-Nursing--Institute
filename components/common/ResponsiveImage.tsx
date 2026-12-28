import Image, { type ImageProps } from "next/image";

type Props = Omit<ImageProps, "src"> & { src?: string | null };

export default function ResponsiveImage({src, alt, width=1280, height=800, sizes, ...props}:Props) {
  const image = src || "/images/logos/Teesta.png";
  // Browser previews and externally hosted news artwork must not use the server optimizer.
  const local = image.startsWith("/") && !image.startsWith("//");
  return <Image {...props} alt={alt} src={image} width={width} height={height}
    sizes={sizes ?? "(max-width: 767px) 100vw, (max-width: 1200px) 70vw, 920px"}
    unoptimized={!local && !image.startsWith("https://res.cloudinary.com/")} />;
}
