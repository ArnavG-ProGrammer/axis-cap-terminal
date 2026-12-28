import { CONTACT } from "@/lib/site";

/** Reads as "email <address>" or "use the Support button", whichever is set up. */
export default function ContactLink() {
  if (!CONTACT) return <>use the Support button on this page</>;
  return <>email <a className="underline hover:text-white" href={"mailto:" + CONTACT}>{CONTACT}</a></>;
}
