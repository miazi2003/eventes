"use client";
import Image from "next/image";
import { useState } from "react";
import { getEventImage } from "./event-images";

export default function EventImage({
  imageUrl,
  category,
  sizes,
}: {
  imageUrl?: string;
  category: string;
  sizes: string;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const useEventImage = Boolean(imageUrl && imageUrl !== failedUrl);

  return (
    <>
      <Image
        src={useEventImage && imageUrl ? imageUrl : getEventImage(category)}
        alt=""
        fill
        sizes={sizes}
        // Organizer links load in the browser, without fetching arbitrary URLs on our server.
        unoptimized={useEventImage}
        referrerPolicy="no-referrer"
        onError={() => { if (imageUrl) setFailedUrl(imageUrl); }}
      />
      {!useEventImage && <span className="photo-note">Illustrative category photo</span>}
    </>
  );
}
